import type {
  AuditResponse,
  BillingInterval,
  BillingTier,
  CatalogVariant,
  CostRule,
  FxRates,
  PlanKey,
  PlanLimits,
  RepriceJob,
  RepriceProposalItem,
  ShockParams,
  SupplierDiffItem,
  SupplierDiffResponse,
} from '../types';
import {
  buildDemoThumbnail,
  createDemoCatalog,
  createDemoRules,
  createInitialDemoJobs,
  DEMO_SHOP,
  FALLBACK_FX,
  PLAN_LIMITS,
} from './demoData';
import {
  currencyDecimals,
  defaultPaymentFeeFixed,
  evaluateVariantMargin,
  matchCostRule,
  parseSupplierCsv,
  roundCurrency,
  roundMoney,
} from './landedCost';

export const IS_STATIC_DEMO = import.meta.env.VITE_DEMO_ONLY === 'true';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const DEMO_STATE_STORAGE_KEY = 'inkbevel_demo_state_v1';

interface PersistedDemoState {
  version: 1;
  catalog: CatalogVariant[];
  rules: CostRule[];
  jobs: RepriceJob[];
  plan: PlanKey;
}

function loadPersistedDemoState(): PersistedDemoState | null {
  if (!IS_STATIC_DEMO || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
    if (
      parsed.version !== 1 ||
      !Array.isArray(parsed.catalog) ||
      !Array.isArray(parsed.rules) ||
      !Array.isArray(parsed.jobs) ||
      typeof parsed.plan !== 'string' ||
      !(parsed.plan in PLAN_LIMITS)
    ) {
      return null;
    }
    const defaultCollectionsBySku = new Map(
      createDemoCatalog().map((v) => [v.sku, v.collections]),
    );
    const hydratedCatalog = (parsed.catalog as CatalogVariant[]).map((item) => ({
      ...item,
      collections:
        Array.isArray(item.collections) && item.collections.length > 0
          ? item.collections
          : (defaultCollectionsBySku.get(item.sku) ?? []),
      imageUrl: item.imageUrl || buildDemoThumbnail(item.sku || 'SKU', item.productType || ''),
    }));
    return {
      version: 1,
      catalog: hydratedCatalog,
      rules: parsed.rules as CostRule[],
      jobs: parsed.jobs as RepriceJob[],
      plan: parsed.plan as PlanKey,
    };
  } catch {
    return null;
  }
}

function persistDemoState(): void {
  if (!IS_STATIC_DEMO || typeof window === 'undefined') return;
  try {
    const payload: PersistedDemoState = {
      version: 1,
      catalog: demoCatalog,
      rules: demoRules,
      jobs: demoJobs,
      plan: demoPlan,
    };
    window.localStorage.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private-browsing failures
  }
}

const initialPersistedDemo = loadPersistedDemoState();

// Local interactive state when running in static /demo/ mode
let demoCatalog: CatalogVariant[] = initialPersistedDemo?.catalog ?? createDemoCatalog();
let demoRules: CostRule[] = initialPersistedDemo?.rules ?? createDemoRules();
let demoJobs: RepriceJob[] = initialPersistedDemo?.jobs ?? createInitialDemoJobs();
let demoPlan: PlanKey = initialPersistedDemo?.plan ?? 'automation';
let demoFxCache: FxRates | null = null;

async function fetchLiveFxForDemo(): Promise<FxRates> {
  if (demoFxCache) return demoFxCache;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };
    demoFxCache = {
      base: data.base || 'USD',
      date: data.date || FALLBACK_FX.date,
      rates: { USD: 1, ...(data.rates || {}) },
      source: 'frankfurter',
      fetchedAt: new Date().toISOString(),
    };
    return demoFxCache;
  } catch {
    demoFxCache = { ...FALLBACK_FX, fetchedAt: new Date().toISOString() };
    return demoFxCache;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (typeof window !== 'undefined' && window.shopify?.idToken) {
    try {
      const token = await window.shopify.idToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    } catch {
      // Allow fallback when opened outside embedded Shopify iframe
    }
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const text = await res.text();
  const payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new Error(String(payload.error || `Request failed (${res.status})`));
  }
  return payload as T;
}

function buildDemoAuditResponse(fx: FxRates, shock: ShockParams): AuditResponse {
  const evaluations = demoCatalog.map((v) => evaluateVariantMargin(v, demoRules, fx, shock));
  let lossSkus = 0;
  let belowFloorSkus = 0;
  let healthySkus = 0;
  let mathImpossibleSkus = 0;
  let omnibusViolations = 0;
  let monthlyBleed = 0;
  let protectedMonthlyProfit = 0;
  let marginSum = 0;

  for (const e of evaluations) {
    if (e.status === 'loss') lossSkus++;
    else if (e.status === 'below_floor') belowFloorSkus++;
    else healthySkus++;
    if (e.mathImpossible) mathImpossibleSkus++;
    if (e.omnibusViolation) omnibusViolations++;
    monthlyBleed += e.monthlyBleed;
    protectedMonthlyProfit += e.projectedMonthlyProfitGain;
    marginSum += e.netMarginPct;
  }

  return {
    shop: DEMO_SHOP,
    mode: 'demo',
    plan: demoPlan,
    limits: PLAN_LIMITS[demoPlan],
    fx,
    rules: demoRules.slice(),
    evaluations,
    summary: {
      totalSkus: evaluations.length,
      lossSkus,
      belowFloorSkus,
      healthySkus,
      mathImpossibleSkus,
      omnibusViolations,
      monthlyBleed: roundMoney(monthlyBleed),
      protectedMonthlyProfit: roundMoney(protectedMonthlyProfit),
      avgMarginPct: evaluations.length > 0 ? roundMoney(marginSum / evaluations.length) : 0,
    },
  };
}

export function getInitialStaticDemoBootstrap(shock: ShockParams): {
  audit: AuditResponse;
  jobs: RepriceJob[];
  plans: PlanLimits[];
} | null {
  if (!IS_STATIC_DEMO) return null;
  return {
    audit: buildDemoAuditResponse(demoFxCache ?? FALLBACK_FX, shock),
    jobs: demoJobs.slice(),
    plans: Object.values(PLAN_LIMITS),
  };
}

export async function fetchAudit(shock: ShockParams): Promise<AuditResponse> {
  if (!IS_STATIC_DEMO) {
    const qs = new URLSearchParams({
      costChangePct: String(shock.costChangePct),
      extraDutyPct: String(shock.extraDutyPct),
      fxShockPct: String(shock.fxShockPct),
      extraFreightFixed: String(shock.extraFreightFixed),
      fxBufferPct: String(shock.fxBufferPct),
    });
    return requestJson<AuditResponse>(`/api/catalog/audit?${qs.toString()}`);
  }

  const fx = await fetchLiveFxForDemo();
  return buildDemoAuditResponse(fx, shock);
}


export async function saveRule(
  rule: Omit<CostRule, 'id' | 'shop' | 'updatedAt'> & { id?: string },
): Promise<CostRule[]> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ rules: CostRule[] }>('/api/rules', {
      method: 'POST',
      body: JSON.stringify(rule),
    });
    return res.rules;
  }

  const now = new Date().toISOString();
  const id = rule.id || `rule-${Date.now()}`;
  const next: CostRule = {
    ...rule,
    id,
    shop: DEMO_SHOP,
    updatedAt: now,
  };
  const existingIdx = demoRules.findIndex((r) => r.id === id);
  if (existingIdx >= 0) {
    demoRules[existingIdx] = next;
  } else {
    const limit = PLAN_LIMITS[demoPlan].maxRules;
    if (demoRules.length >= limit) {
      throw new Error(`Rule limit (${limit}) reached on the ${PLAN_LIMITS[demoPlan].name} plan.`);
    }
    demoRules = [next, ...demoRules];
  }
  persistDemoState();
  return demoRules.slice();
}

export async function deleteRule(ruleId: string): Promise<CostRule[]> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ rules: CostRule[] }>(`/api/rules/${encodeURIComponent(ruleId)}`, {
      method: 'DELETE',
    });
    return res.rules;
  }
  demoRules = demoRules.filter((r) => r.id !== ruleId);
  persistDemoState();
  return demoRules.slice();
}

export async function previewSupplierCsv(csvText: string): Promise<SupplierDiffResponse> {
  if (!IS_STATIC_DEMO) {
    return requestJson<SupplierDiffResponse>('/api/supplier-csv/preview', {
      method: 'POST',
      body: JSON.stringify({ csvText }),
    });
  }

  const fx = await fetchLiveFxForDemo();
  const parsed = parseSupplierCsv(csvText);
  const bySku = new Map(demoCatalog.map((v) => [v.sku.toLowerCase(), v]));
  const items: SupplierDiffItem[] = [];
  let matchedCount = 0;
  let unmatchedCount = 0;

  for (const row of parsed.rows) {
    const variant = bySku.get(row.sku.toLowerCase());
    if (!variant) {
      unmatchedCount++;
      items.push({
        sku: row.sku,
        matched: false,
        variantId: null,
        productId: null,
        inventoryItemId: null,
        productTitle: '',
        variantTitle: '',
        supplierCurrency: (row.currency ?? fx.base).toUpperCase(),
        ruleCurrency: null,
        currencyMismatch: false,
        currentPrice: null,
        compareAtPrice: null,
        priorUnitCost: null,
        priorUnitCostCurrency: null,
        nextUnitCost: row.nextUnitCost,
        priorLandedCost: null,
        nextLandedCost: null,
        priorMarginPct: null,
        nextMarginPct: null,
        postRepriceMarginPct: null,
        recommendedPrice: null,
        status: 'unmatched',
      });
      continue;
    }

    matchedCount++;
    const shopCurrency = (fx.base || 'USD').toUpperCase();
    const matchedRule = matchCostRule(variant, demoRules);
    const ruleCurrency = matchedRule?.supplierCurrency
      ? matchedRule.supplierCurrency.toUpperCase()
      : null;
    const rowCurrency = row.currency ? row.currency.toUpperCase() : '';
    const currencyMismatch = Boolean(rowCurrency && ruleCurrency && rowCurrency !== ruleCurrency);
    const before = evaluateVariantMargin(variant, demoRules, fx);
    const defaultFeeFixed = defaultPaymentFeeFixed(shopCurrency);
    let effectiveRules = demoRules;
    if (rowCurrency && rowCurrency !== before.supplierCurrency) {
      if (before.appliedRuleId) {
        effectiveRules = demoRules.map((r) =>
          r.id === before.appliedRuleId
            ? { ...r, supplierCurrency: rowCurrency, fxRateOverride: null }
            : r,
        );
      } else {
        effectiveRules = [
          {
            id: '__csv_currency_override__',
            shop: DEMO_SHOP,
            name: `CSV (${rowCurrency})`,
            scopeType: 'all',
            scopeValue: '*',
            supplierCurrency: rowCurrency,
            fxRateOverride: null,
            fxBufferPct: 0,
            dutyPct: 0,
            freightFixed: 0,
            freightPct: 0,
            paymentFeePct: 2.9,
            paymentFeeFixed: defaultFeeFixed,
            targetMarginFloorPct: 35,
            rounding: '.99',
            autoApply: false,
            enabled: true,
            updatedAt: '',
          },
          ...demoRules,
        ];
      }
    }
    const effectiveCostCurrency = rowCurrency || before.supplierCurrency;
    const normalizedRowCost = roundCurrency(row.nextUnitCost, currencyDecimals(effectiveCostCurrency));
    const after = evaluateVariantMargin(
      { ...variant, unitCost: normalizedRowCost, unitCostCurrency: effectiveCostCurrency },
      effectiveRules,
      fx,
    );
    const feePct = matchedRule?.paymentFeePct ?? 2.9;
    const feeFixed = matchedRule?.paymentFeeFixed ?? defaultFeeFixed;
    const postRepriceMarginPct =
      after.recommendedPrice !== null && after.recommendedPrice > 0
        ? roundMoney(
            ((after.recommendedPrice * (1 - feePct / 100) - feeFixed - after.landedCost) /
              after.recommendedPrice) *
              100,
          )
        : after.netMarginPct;
    const priorUnitCostCurrency =
      variant.unitCostCurrency?.trim().toUpperCase() || ruleCurrency || shopCurrency;
    items.push({
      sku: variant.sku,
      matched: true,
      variantId: variant.variantId,
      productId: variant.productId,
      inventoryItemId: variant.inventoryItemId,
      productTitle: variant.productTitle,
      variantTitle: variant.variantTitle,
      supplierCurrency: after.supplierCurrency,
      ruleCurrency,
      currencyMismatch,
      currentPrice: variant.price,
      compareAtPrice: variant.compareAtPrice,
      priorUnitCost: variant.unitCost,
      priorUnitCostCurrency,
      nextUnitCost: normalizedRowCost,
      priorLandedCost: before.landedCost,
      nextLandedCost: after.landedCost,
      priorMarginPct: before.netMarginPct,
      nextMarginPct: after.netMarginPct,
      postRepriceMarginPct,
      recommendedPrice: after.recommendedPrice,
      status: after.status,
    });
  }

  return { items, matchedCount, unmatchedCount, errors: parsed.errors };
}

export async function applyReprice(params: {
  label: string;
  source: 'manual' | 'supplier_csv';
  updateUnitCost: boolean;
  proposals: RepriceProposalItem[];
}): Promise<RepriceJob> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ job: RepriceJob }>('/api/reprice/apply', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return res.job;
  }

  const limit = PLAN_LIMITS[demoPlan].maxVariantsPerJob;
  if (limit <= 0) {
    throw new Error(
      'Free Audit is preview-only with zero catalog storage. Upgrade to Shield ($49/mo) to apply live Shopify price updates with 1-click rollback.',
    );
  }
  if (params.proposals.length > limit) {
    throw new Error(`Batch exceeds ${limit} variants limit for ${PLAN_LIMITS[demoPlan].name}.`);
  }

  const decimals = currencyDecimals(demoFxCache?.base ?? 'USD');
  const tol = decimals === 0 ? 0.5 : 0.005;
  const byVariant = new Map(demoCatalog.map((v) => [v.variantId, v]));
  const snapshots = params.proposals.map((p) => {
    const v = byVariant.get(p.variantId);
    const priorPrice = v ? v.price : p.priorPrice;
    const priorCompareAtPrice = v ? v.compareAtPrice : p.priorCompareAtPrice;
    const priorUnitCost = v ? v.unitCost : p.priorUnitCost;
    const priorUnitCostCurrency = v ? (v.unitCostCurrency ?? null) : null;
    const nextUnitCostCurrency =
      params.updateUnitCost && p.unitCostCurrency
        ? p.unitCostCurrency.trim().toUpperCase()
        : priorUnitCostCurrency;
    const normalizedCompareAt =
      p.nextCompareAtPrice !== null && p.nextCompareAtPrice <= p.nextPrice + tol
        ? null
        : p.nextCompareAtPrice;

    if (v) {
      v.price = p.nextPrice;
      v.compareAtPrice = normalizedCompareAt;
      if (v.lowestPrice30d === undefined || v.lowestPrice30d === null) {
        v.lowestPrice30d = p.nextPrice;
      } else if (p.nextPrice < priorPrice - tol) {
        v.lowestPrice30d = Math.min(v.lowestPrice30d, p.nextPrice);
      }
      if (params.updateUnitCost) {
        v.unitCost = p.nextUnitCost;
        if (p.unitCostCurrency) {
          v.unitCostCurrency = p.unitCostCurrency.trim().toUpperCase();
        }
      }
    }

    return {
      productId: p.productId,
      variantId: p.variantId,
      inventoryItemId: p.inventoryItemId,
      sku: p.sku,
      productTitle: p.productTitle,
      priorPrice,
      nextPrice: p.nextPrice,
      priorCompareAtPrice,
      nextCompareAtPrice: normalizedCompareAt,
      priorUnitCost,
      nextUnitCost: params.updateUnitCost ? p.nextUnitCost : priorUnitCost,
      priorUnitCostCurrency,
      ...(params.updateUnitCost && nextUnitCostCurrency !== null
        ? { nextUnitCostCurrency }
        : {}),
    };
  });

  const now = new Date();
  const expires = new Date(now.getTime() + PLAN_LIMITS[demoPlan].snapshotRetentionDays * 86400_000);
  const job: RepriceJob = {
    id: `job-${Date.now()}`,
    shop: DEMO_SHOP,
    label: params.label,
    status: 'applied',
    source: params.source,
    createdAt: now.toISOString(),
    revertedAt: null,
    expiresAt: expires.toISOString(),
    snapshots,
  };
  demoJobs = [job, ...demoJobs];
  persistDemoState();
  return job;
}

export async function fetchJobs(): Promise<RepriceJob[]> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ jobs: RepriceJob[] }>('/api/jobs');
    return res.jobs;
  }
  return demoJobs.slice();
}

export async function revertJob(jobId: string): Promise<RepriceJob> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ job: RepriceJob }>(
      `/api/jobs/${encodeURIComponent(jobId)}/revert`,
      { method: 'POST' },
    );
    return res.job;
  }

  const job = demoJobs.find((j) => j.id === jobId);
  if (!job) throw new Error('Job snapshot not found.');
  if (job.status === 'reverted') return job;

  const byVariant = new Map(demoCatalog.map((v) => [v.variantId, v]));
  for (const snap of job.snapshots) {
    const v = byVariant.get(snap.variantId);
    if (v) {
      v.price = snap.priorPrice;
      v.compareAtPrice = snap.priorCompareAtPrice;
      v.unitCost = snap.priorUnitCost;
      if (snap.priorUnitCostCurrency !== undefined) {
        v.unitCostCurrency = snap.priorUnitCostCurrency;
      }
    }
  }
  job.status = 'reverted';
  job.revertedAt = new Date().toISOString();
  persistDemoState();
  return { ...job };
}

export async function fetchPlans(): Promise<PlanLimits[]> {
  if (!IS_STATIC_DEMO) {
    const res = await requestJson<{ plans: PlanLimits[] }>('/api/billing/plans');
    return res.plans;
  }
  return Object.values(PLAN_LIMITS);
}

export async function subscribePlan(
  tier: BillingTier,
  interval: BillingInterval,
): Promise<{
  confirmationUrl: string | null;
  plan?: PlanKey;
  interval?: BillingInterval;
  message?: string;
}> {
  if (!IS_STATIC_DEMO) {
    return requestJson<{
      confirmationUrl: string | null;
      plan?: PlanKey;
      interval?: BillingInterval;
      message?: string;
    }>('/api/billing/subscribe', {
      method: 'POST',
      body: JSON.stringify({ tier, interval }),
    });
  }
  demoPlan = tier;
  persistDemoState();
  return {
    confirmationUrl: null,
    plan: tier,
    interval,
  };
}

export async function syncBilling(): Promise<{
  plan: PlanKey;
  subscriptionId: string | null;
  limits: PlanLimits;
}> {
  if (!IS_STATIC_DEMO) {
    return requestJson<{
      plan: PlanKey;
      subscriptionId: string | null;
      limits: PlanLimits;
    }>('/api/billing/sync', { method: 'POST' });
  }
  return {
    plan: demoPlan,
    subscriptionId: null,
    limits: PLAN_LIMITS[demoPlan],
  };
}

export function resetDemoState(): void {
  demoCatalog = createDemoCatalog();
  demoRules = createDemoRules();
  demoJobs = createInitialDemoJobs();
  demoPlan = 'automation';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEMO_STATE_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
}
