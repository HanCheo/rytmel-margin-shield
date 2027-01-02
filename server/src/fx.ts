import type { FxRates } from './types.js';

const CACHE_TTL_MS = 5 * 60_000;
const NEGATIVE_CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 4_000;

export const FALLBACK_FX_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
  CNY: 7.24,
  JPY: 154.5,
  CAD: 1.39,
  AUD: 1.54,
  KRW: 1395.0,
  MXN: 20.1,
  CHF: 0.88,
  SEK: 10.75,
  NOK: 11.05,
  DKK: 6.86,
  SGD: 1.34,
  HKD: 7.78,
  NZD: 1.69,
  TWD: 32.5,
  PLN: 4.05,
  BRL: 5.85,
  INR: 84.5,
  ZAR: 18.2,
  THB: 34.4,
  PHP: 58.6,
  MYR: 4.44,
  IDR: 15900.0,
  CZK: 23.8,
  HUF: 388.0,
  ILS: 3.72,
  TRY: 34.8,
};

function rebaseFallbackRates(normalizedBase: string): {
  rates: Record<string, number>;
  supported: boolean;
} {
  const basePerUsd = FALLBACK_FX_RATES[normalizedBase];
  if (!basePerUsd || basePerUsd <= 0) {
    return { rates: { [normalizedBase]: 1 }, supported: false };
  }
  if (normalizedBase === 'USD') {
    return { rates: { ...FALLBACK_FX_RATES, USD: 1 }, supported: true };
  }
  const rebased: Record<string, number> = {};
  for (const [code, ratePerUsd] of Object.entries(FALLBACK_FX_RATES)) {
    rebased[code] = Math.round((ratePerUsd / basePerUsd) * 1_000_000) / 1_000_000;
  }
  rebased[normalizedBase] = 1;
  return { rates: rebased, supported: true };
}

const fxCache = new Map<string, { data: FxRates; expiresAt: number }>();

export async function getFxRates(base = 'USD'): Promise<FxRates> {
  const normalizedBase = base.toUpperCase();
  const cached = fxCache.get(normalizedBase);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const fallback = rebaseFallbackRates(normalizedBase);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(normalizedBase)}`,
      { signal: controller.signal },
    );
    if (!res.ok) throw new Error(`Frankfurter HTTP ${res.status}`);
    const body = (await res.json()) as {
      base?: string;
      date?: string;
      rates?: Record<string, number>;
    };
    if (!body.rates || typeof body.rates !== 'object') {
      throw new Error('Malformed Frankfurter response');
    }
    const result: FxRates = {
      base: normalizedBase,
      date: body.date ?? new Date().toISOString().slice(0, 10),
      rates: { ...(fallback.supported ? fallback.rates : {}), ...body.rates, [normalizedBase]: 1 },
      source: 'frankfurter',
      fetchedAt: new Date().toISOString(),
    };
    fxCache.set(normalizedBase, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
    return result;
  } catch {
    const result: FxRates = {
      base: normalizedBase,
      date: new Date().toISOString().slice(0, 10),
      rates: fallback.rates,
      source: 'fallback',
      fetchedAt: new Date().toISOString(),
      ...(fallback.supported ? {} : { unreliable: true }),
    };
    fxCache.set(normalizedBase, { data: result, expiresAt: Date.now() + NEGATIVE_CACHE_TTL_MS });
    return result;
  } finally {
    clearTimeout(timer);
  }
}
