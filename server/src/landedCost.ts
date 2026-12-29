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
 * Landed Cost = (baseUnitCost * fxMultiplier) * (1 + dutyPct/100)
 *             + freightFixed
 *             + (baseUnitCost * fxMultiplier * freightPct/100)
 */
export function computeLandedCost(
  baseUnitCost: number,
  fxMultiplier: number,
  dutyPct: number,
  freightFixed: number,
  freightPct: number,
): number {
  const safeBase = Math.max(0, Number.isFinite(baseUnitCost) ? baseUnitCost : 0);
  const safeFx = Math.max(0.0001, Number.isFinite(fxMultiplier) ? fxMultiplier : 1);
  const fxCost = safeBase * safeFx;
  const dutyFactor = 1 + (Number.isFinite(dutyPct) ? dutyPct : 0) / 100;
  const fixed = Number.isFinite(freightFixed) ? freightFixed : 0;
  const pct = Number.isFinite(freightPct) ? freightPct : 0;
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
  const netRevenue = price * (1 - paymentFeePct / 100) - paymentFeeFixed;
  return roundMoney(((netRevenue - landedCost) / price) * 100);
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
  const denom = 1 - paymentFeePct / 100 - targetMarginFloorPct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const numerator = Math.max(0, landedCost) + Math.max(0, paymentFeeFixed);
  if (numerator <= 0) return 0;
  const rawPrice = numerator / denom;
  const rounded = applyPsychRounding(rawPrice, rounding);
  // Guarantee psychological rounding never leaves margin below target floor
  const resultingMargin = computeNetMarginPct(rounded, landedCost, paymentFeePct, paymentFeeFixed);
  if (resultingMargin + 0.005 < targetMarginFloorPct && rounding !== 'none') {
    const bumped = roundMoney(rounded + 1);
    return bumped;
  }
  return rounded;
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
}

export function evaluateVariantMargin(
  variant: CatalogVariant,
  rules: CostRule[],
  fxRates: FxRates,
  shock: ShockOverride = {},
): MarginEvaluation {
  const rule = matchCostRule(variant, rules);
  const supplierCurrency = rule?.supplierCurrency ?? 'USD';
  const dutyPct = (rule?.dutyPct ?? 0) + (shock.extraDutyPct ?? 0);
  const freightFixed = (rule?.freightFixed ?? 0) + (shock.extraFreightFixed ?? 0);
  const freightPct = rule?.freightPct ?? 0;
  const paymentFeePct = rule?.paymentFeePct ?? DEFAULT_PAYMENT_FEE_PCT;
  const paymentFeeFixed = rule?.paymentFeeFixed ?? DEFAULT_PAYMENT_FEE_FIXED;
  const targetFloorPct = rule?.targetMarginFloorPct ?? DEFAULT_TARGET_FLOOR_PCT;
  const rounding: RoundingMode = rule?.rounding ?? '.99';

  const baseUnitCost = roundMoney(variant.unitCost * (1 + (shock.costChangePct ?? 0) / 100));
  const fxMultiplier = resolveFxMultiplier(
    supplierCurrency,
    fxRates,
    rule?.fxRateOverride ?? null,
    shock.fxShockPct ?? 0,
  );
  const landedCost = computeLandedCost(baseUnitCost, fxMultiplier, dutyPct, freightFixed, freightPct);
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
  const recommendedPrice =
    safePrice !== null && status !== 'healthy' && safePrice > variant.price ? safePrice : null;
  const priceDelta = recommendedPrice !== null ? roundMoney(recommendedPrice - variant.price) : null;

  const monthlyUnits = variant.monthlyUnits ?? DEFAULT_MONTHLY_UNITS;
  const currentUnitProfit = netRevenue - landedCost;
  const targetUnitProfit =
    recommendedPrice !== null
      ? computeNetRevenue(recommendedPrice, paymentFeePct, paymentFeeFixed) - landedCost
      : currentUnitProfit;

  const monthlyBleed =
    status === 'healthy'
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
    dutyPct,
    freightFixed,
    freightPct,
    landedCost,
    netRevenue,
    netMarginPct,
    targetFloorPct,
    recommendedPrice,
    priceDelta,
    status,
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
  const cleaned = raw.replace(/[$,%\s€£¥]/g, '').replace(/,/g, '');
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
    rows.push({
      sku,
      cost,
      currency: (currencyIdx >= 0 && line[currencyIdx] ? line[currencyIdx] : 'USD').toUpperCase(),
      dutyPct: dutyIdx >= 0 ? parseNumeric(line[dutyIdx]) : null,
      freightFixed: freightIdx >= 0 ? parseNumeric(line[freightIdx]) : null,
      freightPct: freightPctIdx >= 0 ? parseNumeric(line[freightPctIdx]) : null,
    });
  }

  return { rows, errors };
}
