import type {
  CatalogVariant,
  CostRule,
  FxRates,
  MarginEvaluation,
  MarginStatus,
  RoundingMode,
  ShockParams,
} from '../types';

const ZERO_DECIMAL_CURRENCIES: Record<string, true> = {
  BIF: true,
  CLP: true,
  DJF: true,
  GNF: true,
  ISK: true,
  JPY: true,
  KMF: true,
  KRW: true,
  MGA: true,
  PYG: true,
  RWF: true,
  UGX: true,
  VND: true,
  VUV: true,
  XAF: true,
  XOF: true,
  XPF: true,
};

export function currencyDecimals(currency?: string | null): 0 | 2 {
  const code = (currency ?? 'USD').trim().toUpperCase();
  return ZERO_DECIMAL_CURRENCIES[code] ? 0 : 2;
}

export function defaultPaymentFeeFixed(currency?: string | null): number {
  return currencyDecimals(currency) === 0 ? 0 : 0.3;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundCurrency(value: number, decimals: 0 | 2 = 2): number {
  if (!Number.isFinite(value)) return 0;
  return decimals === 0 ? Math.round(value) : roundMoney(value);
}

export function applyRounding(
  price: number,
  mode: RoundingMode,
  decimals: 0 | 2 = 2,
): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (decimals === 0) {
    if (mode === 'none') return Math.ceil(price - 1e-9);
    if (mode === '.00') return Math.ceil(price / 100) * 100;
    if (mode === '.95') return Math.ceil(price / 50) * 50;
    const ceilHundred = Math.ceil((price + 10) / 100) * 100;
    const candidate = ceilHundred - 10;
    return candidate >= price ? candidate : candidate + 100;
  }
  if (mode === 'none') return Math.ceil((price - 1e-9) * 100) / 100;
  if (mode === '.00') return Math.ceil(price);
  const whole = Math.floor(price);
  const suffix = mode === '.99' ? 0.99 : 0.95;
  const candidate = roundMoney(whole + suffix);
  return candidate >= price ? candidate : roundMoney(whole + 1 + suffix);
}

export function computeBreakEvenPrice(
  landedCost: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
  decimals: 0 | 2 = 2,
): number | null {
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const denom = 1 - safeFeePct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const numerator =
    Math.max(0, Number.isFinite(landedCost) ? landedCost : 0) +
    Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  if (numerator <= 0) return 0;
  const raw = numerator / denom;
  return Number.isFinite(raw) ? roundCurrency(raw, decimals) : null;
}

export function solveSafePrice(
  landedCost: number,
  targetMarginFloorPct: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
  rounding: RoundingMode,
  decimals: 0 | 2 = 2,
): number | null {
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const safeFloorPct = Math.max(0, Number.isFinite(targetMarginFloorPct) ? targetMarginFloorPct : 0);
  const denom = 1 - safeFeePct / 100 - safeFloorPct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const safeLanded = Math.max(0, Number.isFinite(landedCost) ? landedCost : 0);
  const safeFeeFixed = Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  const numerator = safeLanded + safeFeeFixed;
  if (numerator <= 0) return 0;
  const raw = numerator / denom;
  if (!Number.isFinite(raw) || raw < 0) return null;
  let rounded = applyRounding(raw, rounding, decimals);
  const marginCheck =
    ((rounded * (1 - safeFeePct / 100) - safeFeeFixed - safeLanded) / rounded) * 100;
  if (marginCheck + 0.0001 < safeFloorPct) {
    const step = rounding === 'none' ? (decimals === 0 ? 1 : 0.01) : decimals === 0 ? 100 : 1;
    rounded = roundCurrency(rounded + step, decimals);
  }
  return rounded;
}

export function computeOmnibusCompliance(
  currentPrice: number,
  compareAtPrice: number | null,
  lowestPrice30d: number | null,
  effectiveNextPrice?: number | null,
  decimals: 0 | 2 = 2,
): {
  omnibusViolation: boolean;
  omnibusExcessDelta: number;
  omnibusSafeCompareAt: number | null;
} {
  const roundedCompareAt =
    compareAtPrice !== null && Number.isFinite(compareAtPrice)
      ? roundCurrency(compareAtPrice, decimals)
      : null;
  const roundedLowest =
    lowestPrice30d !== null && Number.isFinite(lowestPrice30d)
      ? roundCurrency(lowestPrice30d, decimals)
      : null;

  if (roundedCompareAt === null || roundedLowest === null || roundedLowest <= 0) {
    return {
      omnibusViolation: false,
      omnibusExcessDelta: 0,
      omnibusSafeCompareAt: roundedCompareAt,
    };
  }

  const tol = decimals === 0 ? 0.5 : 0.005;
  const roundedCurrent = roundCurrency(currentPrice, decimals);
  const sellingPrice =
    effectiveNextPrice !== undefined && effectiveNextPrice !== null && Number.isFinite(effectiveNextPrice)
      ? roundCurrency(effectiveNextPrice, decimals)
      : roundedCurrent;
  const showsDiscount = roundedCompareAt > roundedCurrent + tol;
  const exceeds30d = roundedCompareAt > roundedLowest + tol;
  const omnibusViolation = showsDiscount && exceeds30d;
  const omnibusExcessDelta = omnibusViolation
    ? roundCurrency(roundedCompareAt - roundedLowest, decimals)
    : 0;

  let omnibusSafeCompareAt: number | null = roundedCompareAt;
  if (omnibusViolation) {
    omnibusSafeCompareAt = roundedLowest > sellingPrice + tol ? roundedLowest : null;
  }

  return {
    omnibusViolation,
    omnibusExcessDelta,
    omnibusSafeCompareAt,
  };
}

export function matchCostRule(variant: CatalogVariant, rules: CostRule[]): CostRule | null {
  const enabled = rules.filter((r) => r.enabled);
  const lowerTags = variant.tags.map((t) => t.toLowerCase());
  const lowerType = variant.productType.toLowerCase();
  const lowerVendor = variant.vendor.toLowerCase();

  const byTag = enabled.find(
    (r) => r.scopeType === 'tag' && lowerTags.includes(r.scopeValue.trim().toLowerCase()),
  );
  if (byTag) return byTag;

  const byType = enabled.find(
    (r) => r.scopeType === 'productType' && r.scopeValue.trim().toLowerCase() === lowerType,
  );
  if (byType) return byType;

  const byVendor = enabled.find(
    (r) => r.scopeType === 'vendor' && r.scopeValue.trim().toLowerCase() === lowerVendor,
  );
  if (byVendor) return byVendor;

  return enabled.find((r) => r.scopeType === 'all') ?? null;
}

export function hasFxRate(
  currency: string,
  fx: FxRates,
  override: number | null,
): boolean {
  if (override !== null && Number.isFinite(override) && override > 0) {
    return true;
  }
  const code = currency.trim().toUpperCase();
  if (!code || code === (fx.base || 'USD').toUpperCase()) {
    return true;
  }
  const ratePerBase = fx.rates[code];
  return typeof ratePerBase === 'number' && Number.isFinite(ratePerBase) && ratePerBase > 0;
}

export function resolveFxMultiplier(
  currency: string,
  fx: FxRates,
  override: number | null,
  globalFxShockPct = 0,
): number {
  const shockFactor = 1 + globalFxShockPct / 100;
  if (override !== null && Number.isFinite(override) && override > 0) {
    return override * shockFactor;
  }
  const code = currency.toUpperCase();
  if (!code || code === fx.base.toUpperCase()) return shockFactor;
  const ratePerBase = fx.rates[code];
  if (typeof ratePerBase === 'number' && Number.isFinite(ratePerBase) && ratePerBase > 0) {
    return (1 / ratePerBase) * shockFactor;
  }
  return shockFactor;
}

export function evaluateVariantMargin(
  variant: CatalogVariant,
  rules: CostRule[],
  fx: FxRates,
  shock?: Partial<ShockParams>,
): MarginEvaluation {
  const shopCurrency = (fx.base || 'USD').toUpperCase();
  const decimals = currencyDecimals(shopCurrency);
  const rule = matchCostRule(variant, rules);
  const supplierCurrency = rule?.supplierCurrency ?? shopCurrency;
  const dutyPct = Math.max(0, (rule?.dutyPct ?? 0) + (shock?.extraDutyPct ?? 0));
  const freightFixed = Math.max(0, (rule?.freightFixed ?? 0) + (shock?.extraFreightFixed ?? 0));
  const freightPct = Math.max(0, rule?.freightPct ?? 0);
  const fxBufferPct = Math.max(0, (rule?.fxBufferPct ?? 0) + (shock?.fxBufferPct ?? 0));
  const paymentFeePct = Math.max(0, rule?.paymentFeePct ?? 2.9);
  const paymentFeeFixed = Math.max(0, rule?.paymentFeeFixed ?? defaultPaymentFeeFixed(shopCurrency));
  const targetFloorPct = Math.max(0, rule?.targetMarginFloorPct ?? 35);
  const rounding: RoundingMode = rule?.rounding ?? '.99';

  const costMultiplier = 1 + (shock?.costChangePct ?? 0) / 100;
  const unitCostCurrency = variant.unitCostCurrency?.trim().toUpperCase() || null;
  const costAlreadyInShopCurrency = Boolean(unitCostCurrency && unitCostCurrency === shopCurrency);
  const effectiveCostCurrency = costAlreadyInShopCurrency
    ? shopCurrency
    : (unitCostCurrency || supplierCurrency);
  const costDecimals = currencyDecimals(effectiveCostCurrency);
  const effectiveOverride =
    unitCostCurrency && unitCostCurrency !== supplierCurrency.toUpperCase()
      ? null
      : (rule?.fxRateOverride ?? null);
  const hasValidOverride =
    effectiveOverride !== null && Number.isFinite(effectiveOverride) && effectiveOverride > 0;
  const fxUnavailable =
    !costAlreadyInShopCurrency &&
    ((Boolean(fx.unreliable) && !hasValidOverride) ||
      !hasFxRate(effectiveCostCurrency, fx, effectiveOverride));
  const rawFxMultiplier = resolveFxMultiplier(
    effectiveCostCurrency,
    fx,
    effectiveOverride,
    shock?.fxShockPct ?? 0,
  );
  const fxMultiplier = costAlreadyInShopCurrency
    ? Math.max(0.0001, 1 + (shock?.fxShockPct ?? 0) / 100)
    : rawFxMultiplier;

  const baseUnitCost = roundCurrency(
    Math.max(0, variant.unitCost * costMultiplier),
    costDecimals,
  );
  const fxAdjustedCost = baseUnitCost * fxMultiplier * (1 + fxBufferPct / 100);
  const landedCost = roundCurrency(
    Math.max(
      0,
      fxAdjustedCost * (1 + dutyPct / 100) + freightFixed + fxAdjustedCost * (freightPct / 100),
    ),
    decimals,
  );
  const breakEvenPrice = computeBreakEvenPrice(landedCost, paymentFeePct, paymentFeeFixed, decimals);
  const rawNetRevenue = variant.price * (1 - paymentFeePct / 100) - paymentFeeFixed;
  const netRevenue = roundCurrency(rawNetRevenue, decimals);
  const netMarginPct =
    variant.price > 0 ? roundMoney(((rawNetRevenue - landedCost) / variant.price) * 100) : -100;
  const displayMarginPct = Math.abs(netMarginPct) < 0.05 ? 0 : netMarginPct;

  let status: MarginStatus = 'healthy';
  if (displayMarginPct < 0) status = 'loss';
  else if (displayMarginPct < targetFloorPct) status = 'below_floor';

  const solved = solveSafePrice(
    landedCost,
    targetFloorPct,
    paymentFeePct,
    paymentFeeFixed,
    rounding,
    decimals,
  );
  const mathImpossible = solved === null;
  const recommendedPrice =
    !fxUnavailable && solved !== null && status !== 'healthy' && solved > variant.price
      ? solved
      : null;
  const priceDelta =
    recommendedPrice !== null ? roundCurrency(recommendedPrice - variant.price, decimals) : null;

  const lowestPrice30d =
    variant.lowestPrice30d !== undefined &&
    variant.lowestPrice30d !== null &&
    Number.isFinite(variant.lowestPrice30d)
      ? roundCurrency(variant.lowestPrice30d, decimals)
      : null;
  const omnibus = computeOmnibusCompliance(
    variant.price,
    variant.compareAtPrice,
    lowestPrice30d,
    recommendedPrice ?? variant.price,
    decimals,
  );

  const monthlyUnits = Math.max(1, variant.monthlyUnits ?? 45);
  const currentUnitProfit = rawNetRevenue - landedCost;
  const targetUnitProfit =
    recommendedPrice !== null
      ? recommendedPrice * (1 - paymentFeePct / 100) - paymentFeeFixed - landedCost
      : currentUnitProfit;
  const operatingLossBleed = currentUnitProfit < 0 ? -currentUnitProfit * monthlyUnits : 0;
  const monthlyBleed =
    fxUnavailable || status === 'healthy'
      ? 0
      : roundCurrency(
          Math.max(operatingLossBleed, (targetUnitProfit - currentUnitProfit) * monthlyUnits),
          decimals,
        );
  const projectedMonthlyProfitGain =
    recommendedPrice !== null
      ? roundCurrency(Math.max(0, (targetUnitProfit - currentUnitProfit) * monthlyUnits), decimals)
      : 0;

  return {
    variant,
    appliedRuleId: rule?.id ?? null,
    appliedRuleName: rule?.name ?? `Default Baseline (${shopCurrency})`,
    supplierCurrency,
    baseUnitCost,
    fxMultiplier: Math.round(fxMultiplier * 10000) / 10000,
    fxBufferPct,
    dutyPct,
    freightFixed,
    freightPct,
    landedCost,
    breakEvenPrice,
    netRevenue,
    netMarginPct,
    targetFloorPct,
    recommendedPrice,
    priceDelta,
    mathImpossible,
    fxUnavailable,
    status,
    lowestPrice30d,
    omnibusViolation: omnibus.omnibusViolation,
    omnibusExcessDelta: omnibus.omnibusExcessDelta,
    omnibusSafeCompareAt: omnibus.omnibusSafeCompareAt,
    monthlyUnits,
    monthlyBleed,
    projectedMonthlyProfitGain,
  };
}

export function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parseSupplierCsv(text: string): {
  rows: Array<{ sku: string; nextUnitCost: number; currency: string | null }>;
  errors: string[];
} {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) {
    return { rows: [], errors: ['CSV requires a header row and at least one SKU row.'] };
  }
  const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const skuIdx = headers.findIndex((h) =>
    ['sku', 'variantsku', 'itemsku', 'suppliercode', 'code'].includes(h),
  );
  const costIdx = headers.findIndex((h) =>
    ['cost', 'unitcost', 'costperitem', 'newcost', 'suppliercost', 'cogs'].includes(h),
  );
  const currIdx = headers.findIndex((h) =>
    ['currency', 'suppliercurrency', 'curr', 'fxcurrency'].includes(h),
  );

  if (skuIdx === -1 || costIdx === -1) {
    return {
      rows: [],
      errors: ['CSV must include a SKU column (e.g. "SKU") and a Cost column (e.g. "Cost").'],
    };
  }

  const rows: Array<{ sku: string; nextUnitCost: number; currency: string | null }> = [];
  const seenIndex = new Map<string, number>();
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cols = matrix[i];
    const sku = (cols[skuIdx] ?? '').trim();
    const cleanedCost = (cols[costIdx] ?? '')
      .trim()
      .replace(/(?:^|\s)(?:[A-Z]{1,2}\$|[A-Z]{3})(?=\s|\d)|(?<=\d)\s*[A-Z]{3}\b/gi, '')
      .replace(/[$,%\s€£¥₩]/g, '')
      .replace(/,/g, '');
    const cost = cleanedCost.length > 0 ? Number(cleanedCost) : Number.NaN;
    const rawCurrency = currIdx >= 0 ? (cols[currIdx] ?? '').trim().toUpperCase() : '';
    const currency = rawCurrency && /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : null;
    if (!sku) {
      errors.push(`Row ${i + 1}: missing SKU.`);
      continue;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      errors.push(`Row ${i + 1} (${sku}): invalid numeric cost "${cols[costIdx] ?? ''}".`);
      continue;
    }
    const rowDecimals = currency ? currencyDecimals(currency) : 2;
    const entry = { sku, nextUnitCost: roundCurrency(cost, rowDecimals), currency };
    const skuKey = sku.toLowerCase();
    const prevIdx = seenIndex.get(skuKey);
    if (prevIdx !== undefined) {
      rows[prevIdx] = entry;
      errors.push(`Row ${i + 1} (${sku}): duplicate SKU replaced earlier row.`);
    } else {
      seenIndex.set(skuKey, rows.length);
      rows.push(entry);
    }
  }

  return { rows, errors };
}
