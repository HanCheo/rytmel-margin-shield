import type { FxRates } from './types.js';

const CACHE_TTL_MS = 5 * 60_000;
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
};

function rebaseFallbackRates(normalizedBase: string): Record<string, number> {
  const basePerUsd = FALLBACK_FX_RATES[normalizedBase];
  if (normalizedBase === 'USD' || !basePerUsd || basePerUsd <= 0) {
    return { ...FALLBACK_FX_RATES, [normalizedBase]: 1 };
  }
  const rebased: Record<string, number> = {};
  for (const [code, ratePerUsd] of Object.entries(FALLBACK_FX_RATES)) {
    rebased[code] = Math.round((ratePerUsd / basePerUsd) * 1_000_000) / 1_000_000;
  }
  rebased[normalizedBase] = 1;
  return rebased;
}

const fxCache = new Map<string, { data: FxRates; expiresAt: number }>();

export async function getFxRates(base = 'USD'): Promise<FxRates> {
  const normalizedBase = base.toUpperCase();
  const cached = fxCache.get(normalizedBase);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const fallbackRates = rebaseFallbackRates(normalizedBase);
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
      rates: { ...fallbackRates, ...body.rates, [normalizedBase]: 1 },
      source: 'frankfurter',
      fetchedAt: new Date().toISOString(),
    };
    fxCache.set(normalizedBase, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
    return result;
  } catch {
    return {
      base: normalizedBase,
      date: new Date().toISOString().slice(0, 10),
      rates: fallbackRates,
      source: 'fallback',
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}
