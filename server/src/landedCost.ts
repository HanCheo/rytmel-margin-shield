import type {
  CatalogVariant,
  CostRule,
  FxRates,
  MarginEvaluation,
  MarginStatus,
  RoundingMode,
  SupplierCsvRow,
} from './types.js';

export const DEFAULT_PAYMENT_FEE_PCT = 2.9;
export const DEFAULT_PAYMENT_FEE_FIXED = 0.3;
export const DEFAULT_TARGET_FLOOR_PCT = 35;
export const DEFAULT_MONTHLY_UNITS = 45;

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Landed Cost = (baseUnitCost * fxMultiplier * (1 + fxBufferPct/100)) * (1 + dutyPct/100)
 *             + freightFixed
 *             + (baseUnitCost * fxMultiplier * (1 + fxBufferPct/100) * freightPct/100)
 */
export function computeLandedCost(
  baseUnitCost: number,
  fxMultiplier: number,
  dutyPct: number,
  freightFixed: number,
  freightPct: number,
  fxBufferPct = 0,
): number {
  const safeBase = Math.max(0, Number.isFinite(baseUnitCost) ? baseUnitCost : 0);
  const safeFx = Math.max(0.0001, Number.isFinite(fxMultiplier) ? fxMultiplier : 1);
  const safeFxBuf = Math.max(0, Number.isFinite(fxBufferPct) ? fxBufferPct : 0);
  const fxCost = safeBase * safeFx * (1 + safeFxBuf / 100);
  const dutyFactor = 1 + Math.max(0, Number.isFinite(dutyPct) ? dutyPct : 0) / 100;
  const fixed = Math.max(0, Number.isFinite(freightFixed) ? freightFixed : 0);
  const pct = Math.max(0, Number.isFinite(freightPct) ? freightPct : 0);
  return roundMoney(Math.max(0, fxCost * dutyFactor + fixed + fxCost * (pct / 100)));
}

/**
 * Net Revenue = price * (1 - paymentFeePct/100) - paymentFeeFixed
 */
export function computeNetRevenue(
  price: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
): number {
  const safePrice = Math.max(0, Number.isFinite(price) ? price : 0);
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const safeFeeFixed = Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  return roundMoney(safePrice * (1 - safeFeePct / 100) - safeFeeFixed);
}

/**
 * Net Margin % = (Net Revenue - Landed Cost) / price * 100
 */
export function computeNetMarginPct(
  price: number,
  landedCost: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
): number {
  if (!Number.isFinite(price) || price <= 0) return -100;
  const safeLanded = Math.max(0, Number.isFinite(landedCost) ? landedCost : 0);
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const safeFeeFixed = Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  const netRevenue = price * (1 - safeFeePct / 100) - safeFeeFixed;
  const margin = ((netRevenue - safeLanded) / price) * 100;
  return Number.isFinite(margin) ? roundMoney(margin) : -100;
}

/**
 * Break-Even Price = (landedCost + paymentFeeFixed) / (1 - paymentFeePct/100)
 * Returns null if paymentFeePct >= 99% (impossible break-even).
 */
export function computeBreakEvenPrice(
  landedCost: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
): number | null {
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const denom = 1 - safeFeePct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const numerator =
    Math.max(0, Number.isFinite(landedCost) ? landedCost : 0) +
    Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  if (numerator <= 0) return 0;
  const raw = numerator / denom;
  return Number.isFinite(raw) ? roundMoney(raw) : null;
}

export function applyPsychRounding(price: number, rounding: RoundingMode): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (rounding === 'none') return roundMoney(price);
  const whole = Math.floor(price);
  if (rounding === '.00') return Math.ceil(price);
  const suffix = rounding === '.99' ? 0.99 : 0.95;
  const candidate = roundMoney(whole + suffix);
  return candidate >= price ? candidate : roundMoney(whole + 1 + suffix);
}

/**
 * Solves minimum price P such that:
 *   (P * (1 - paymentFeePct/100) - paymentFeeFixed - landedCost) / P >= targetMarginFloorPct/100
 * Returns null if paymentFeePct + targetMarginFloorPct >= 99% (impossible margin).
 */
export function solveSafePrice(
  landedCost: number,
  targetMarginFloorPct: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
  rounding: RoundingMode,
): number | null {
  const safeFeePct = Math.max(0, Number.isFinite(paymentFeePct) ? paymentFeePct : 0);
  const safeFloorPct = Math.max(0, Number.isFinite(targetMarginFloorPct) ? targetMarginFloorPct : 0);
  const denom = 1 - safeFeePct / 100 - safeFloorPct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const safeLanded = Math.max(0, Number.isFinite(landedCost) ? landedCost : 0);
  const safeFeeFixed = Math.max(0, Number.isFinite(paymentFeeFixed) ? paymentFeeFixed : 0);
  const numerator = safeLanded + safeFeeFixed;
  if (numerator <= 0) return 0;
  const rawPrice = numerator / denom;
  if (!Number.isFinite(rawPrice) || rawPrice < 0) return null;
  const rounded = applyPsychRounding(rawPrice, rounding);
  // Guarantee psychological rounding never leaves margin below target floor
  const resultingMargin = computeNetMarginPct(rounded, safeLanded, safeFeePct, safeFeeFixed);
  if (resultingMargin + 0.005 < safeFloorPct && rounding !== 'none') {
    return roundMoney(rounded + 1);
  }
  return rounded;
}

/**
 * EU Omnibus Directive 2019/2161 Art. 6a:
 * Any announced price reduction (compareAtPrice > sellingPrice) must use a reference price
 * no higher than the lowest price applied in the preceding 30 days.
 */
export function computeOmnibusCompliance(
  currentPrice: number,
  compareAtPrice: number | null,
  lowestPrice30d: number | null,
  effectiveNextPrice?: number | null,
): {
  omnibusViolation: boolean;
  omnibusExcessDelta: number;
  omnibusSafeCompareAt: number | null;
} {
  if (
    compareAtPrice === null ||
    !Number.isFinite(compareAtPrice) ||
    lowestPrice30d === null ||
    !Number.isFinite(lowestPrice30d) ||
    lowestPrice30d <= 0
  ) {
    return {
      omnibusViolation: false,
      omnibusExcessDelta: 0,
      omnibusSafeCompareAt: compareAtPrice,
    };
  }

  const sellingPrice =
    effectiveNextPrice !== undefined && effectiveNextPrice !== null && Number.isFinite(effectiveNextPrice)
      ? effectiveNextPrice
      : currentPrice;
  const showsDiscount = compareAtPrice > currentPrice + 0.005;
  const exceeds30d = compareAtPrice > lowestPrice30d + 0.005;
  const omnibusViolation = showsDiscount && exceeds30d;
  const omnibusExcessDelta = omnibusViolation ? roundMoney(compareAtPrice - lowestPrice30d) : 0;

  let omnibusSafeCompareAt: number | null = compareAtPrice;
  if (omnibusViolation) {
    omnibusSafeCompareAt = lowestPrice30d > sellingPrice + 0.005 ? roundMoney(lowestPrice30d) : null;
  }

  return {
    omnibusViolation,
    omnibusExcessDelta,
    omnibusSafeCompareAt,
  };
}

export function resolveFxMultiplier(
  currency: string,
  fxRates: FxRates,
  override: number | null,
  globalFxShockPct = 0,
): number {
  const shockFactor = 1 + globalFxShockPct / 100;
  if (override !== null && Number.isFinite(override) && override > 0) {
    return override * shockFactor;
  }
  const code = currency.toUpperCase();
  if (!code || code === fxRates.base.toUpperCase()) {
    return shockFactor;
  }
  // Frankfurter rates are "1 USD = rate CURRENCY", so cost in CURRENCY -> USD is 1 / rate
  const perBase = fxRates.rates[code];
  if (typeof perBase === 'number' && Number.isFinite(perBase) && perBase > 0) {
    return (1 / perBase) * shockFactor;
  }
  return shockFactor;
}

export function matchCostRule(variant: CatalogVariant, rules: CostRule[]): CostRule | null {
  const enabled = rules.filter((r) => r.enabled);
  const tagRule = enabled.find(
    (r) =>
      r.scopeType === 'tag' &&
      variant.tags.some((t) => t.toLowerCase() === r.scopeValue.trim().toLowerCase()),
  );
  if (tagRule) return tagRule;

  const typeRule = enabled.find(
    (r) =>
      r.scopeType === 'productType' &&
      variant.productType.toLowerCase() === r.scopeValue.trim().toLowerCase(),
  );
  if (typeRule) return typeRule;

  const vendorRule = enabled.find(
    (r) =>
      r.scopeType === 'vendor' &&
      variant.vendor.toLowerCase() === r.scopeValue.trim().toLowerCase(),
  );
  if (vendorRule) return vendorRule;

  return enabled.find((r) => r.scopeType === 'all') ?? null;
}

export interface ShockOverride {
  costChangePct?: number;
  extraDutyPct?: number;
  fxShockPct?: number;
  extraFreightFixed?: number;
  fxBufferPct?: number;
}

export function evaluateVariantMargin(
  variant: CatalogVariant,
  rules: CostRule[],
  fxRates: FxRates,
  shock: ShockOverride = {},
): MarginEvaluation {
  const rule = matchCostRule(variant, rules);
  const supplierCurrency = rule?.supplierCurrency ?? 'USD';
  const dutyPct = Math.max(0, (rule?.dutyPct ?? 0) + (shock.extraDutyPct ?? 0));
  const freightFixed = Math.max(0, (rule?.freightFixed ?? 0) + (shock.extraFreightFixed ?? 0));
  const freightPct = Math.max(0, rule?.freightPct ?? 0);
  const fxBufferPct = Math.max(0, (rule?.fxBufferPct ?? 0) + (shock.fxBufferPct ?? 0));
  const paymentFeePct = Math.max(0, rule?.paymentFeePct ?? DEFAULT_PAYMENT_FEE_PCT);
  const paymentFeeFixed = Math.max(0, rule?.paymentFeeFixed ?? DEFAULT_PAYMENT_FEE_FIXED);
  const targetFloorPct = Math.max(0, rule?.targetMarginFloorPct ?? DEFAULT_TARGET_FLOOR_PCT);
  const rounding: RoundingMode = rule?.rounding ?? '.99';

  const baseUnitCost = roundMoney(
    Math.max(0, variant.unitCost * (1 + (shock.costChangePct ?? 0) / 100)),
  );
  const fxMultiplier = resolveFxMultiplier(
    supplierCurrency,
    fxRates,
    rule?.fxRateOverride ?? null,
    shock.fxShockPct ?? 0,
  );
  const landedCost = computeLandedCost(
    baseUnitCost,
    fxMultiplier,
    dutyPct,
    freightFixed,
    freightPct,
    fxBufferPct,
  );
  const breakEvenPrice = computeBreakEvenPrice(landedCost, paymentFeePct, paymentFeeFixed);
  const netRevenue = computeNetRevenue(variant.price, paymentFeePct, paymentFeeFixed);
  const netMarginPct = computeNetMarginPct(variant.price, landedCost, paymentFeePct, paymentFeeFixed);

  const status: MarginStatus =
    netMarginPct < 0 ? 'loss' : netMarginPct < targetFloorPct ? 'below_floor' : 'healthy';

  const safePrice = solveSafePrice(
    landedCost,
    targetFloorPct,
    paymentFeePct,
    paymentFeeFixed,
    rounding,
  );
  const mathImpossible = safePrice === null;
  const recommendedPrice =
    safePrice !== null && status !== 'healthy' && safePrice > variant.price ? safePrice : null;
  const priceDelta = recommendedPrice !== null ? roundMoney(recommendedPrice - variant.price) : null;

  const lowestPrice30d =
    variant.lowestPrice30d !== undefined &&
    variant.lowestPrice30d !== null &&
    Number.isFinite(variant.lowestPrice30d)
      ? roundMoney(variant.lowestPrice30d)
      : null;
  const omnibus = computeOmnibusCompliance(
    variant.price,
    variant.compareAtPrice,
    lowestPrice30d,
    recommendedPrice ?? variant.price,
  );

  const monthlyUnits = Math.max(1, variant.monthlyUnits ?? DEFAULT_MONTHLY_UNITS);
  const currentUnitProfit = netRevenue - landedCost;
  const targetUnitProfit =
    recommendedPrice !== null
      ? computeNetRevenue(recommendedPrice, paymentFeePct, paymentFeeFixed) - landedCost
      : currentUnitProfit;

  const monthlyBleed = mathImpossible
    ? currentUnitProfit < 0
      ? roundMoney(-currentUnitProfit * monthlyUnits)
      : 0
    : status === 'healthy'
      ? 0
      : roundMoney(Math.max(0, (targetUnitProfit - currentUnitProfit) * monthlyUnits));
  const projectedMonthlyProfitGain =
    recommendedPrice !== null
      ? roundMoney(Math.max(0, (targetUnitProfit - currentUnitProfit) * monthlyUnits))
      : 0;

  return {
    variant,
    appliedRuleId: rule?.id ?? null,
    appliedRuleName: rule?.name ?? 'Default Baseline (USD)',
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
    status,
    mathImpossible,
    lowestPrice30d,
    omnibusViolation: omnibus.omnibusViolation,
    omnibusExcessDelta: omnibus.omnibusExcessDelta,
    omnibusSafeCompareAt: omnibus.omnibusSafeCompareAt,
    monthlyUnits,
    monthlyBleed,
    projectedMonthlyProfitGain,
  };
}

/** RFC 4180 compliant single-pass CSV parser */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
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
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

function parseNumeric(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[$,%\s€£¥₩]/g, '').replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseSupplierCsv(csvText: string): { rows: SupplierCsvRow[]; errors: string[] } {
  const matrix = parseCsvMatrix(csvText.replace(/^\uFEFF/, ''));
  if (matrix.length < 2) {
    return { rows: [], errors: ['CSV requires a header row and at least one SKU row.'] };
  }

  const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  const skuIdx = findCol(['sku', 'variantsku', 'itemsku', 'productsku', 'suppliercode', 'code']);
  const costIdx = findCol(['cost', 'unitcost', 'costperitem', 'newcost', 'suppliercost', 'cogs', 'wholesale', 'price']);
  const currencyIdx = findCol(['currency', 'curr', 'suppliercurrency']);
  const dutyIdx = findCol(['dutypct', 'duty', 'tariff', 'tariffpct', 'customsduty']);
  const freightIdx = findCol(['freight', 'freightfixed', 'shipping', 'inboundfreight']);
  const freightPctIdx = findCol(['freightpct', 'shippingpct']);

  if (skuIdx === -1 || costIdx === -1) {
    return {
      rows: [],
      errors: [
        'Missing required columns: include "sku" (or "Variant SKU") and "cost" (or "Cost per item").',
      ],
    };
  }

  const rows: SupplierCsvRow[] = [];
  const errors: string[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    const sku = (line[skuIdx] ?? '').trim();
    const cost = parseNumeric(line[costIdx]);
    if (!sku) {
      errors.push(`Row ${r + 1}: empty SKU skipped.`);
      continue;
    }
    if (cost === null || cost < 0) {
      errors.push(`Row ${r + 1} (${sku}): invalid numeric cost.`);
      continue;
    }
    const rawCurrency = currencyIdx >= 0 ? (line[currencyIdx] ?? '').trim() : '';
    rows.push({
      sku,
      cost,
      currency: rawCurrency ? rawCurrency.toUpperCase() : null,
      dutyPct: dutyIdx >= 0 ? parseNumeric(line[dutyIdx]) : null,
      freightFixed: freightIdx >= 0 ? parseNumeric(line[freightIdx]) : null,
      freightPct: freightPctIdx >= 0 ? parseNumeric(line[freightPctIdx]) : null,
    });
  }

  return { rows, errors };
}
