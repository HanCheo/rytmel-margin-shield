import type {
  CatalogVariant,
  CostRule,
  FxRates,
  MarginEvaluation,
  MarginStatus,
  RoundingMode,
  ShockParams,
} from '../types';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function applyRounding(price: number, mode: RoundingMode): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (mode === 'none') return roundMoney(price);
  if (mode === '.00') return Math.ceil(price);
  const whole = Math.floor(price);
  const suffix = mode === '.99' ? 0.99 : 0.95;
  const candidate = roundMoney(whole + suffix);
  return candidate >= price ? candidate : roundMoney(whole + 1 + suffix);
}

export function solveSafePrice(
  landedCost: number,
  targetMarginFloorPct: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
  rounding: RoundingMode,
): number | null {
  const denom = 1 - paymentFeePct / 100 - targetMarginFloorPct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const raw = (landedCost + paymentFeeFixed) / denom;
  let rounded = applyRounding(raw, rounding);
  const marginCheck = ((rounded * (1 - paymentFeePct / 100) - paymentFeeFixed - landedCost) / rounded) * 100;
  if (marginCheck + 0.005 < targetMarginFloorPct && rounding !== 'none') {
    rounded = roundMoney(rounded + 1);
  }
  return rounded;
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

export function resolveFxMultiplier(rule: CostRule | null, fx: FxRates): number {
  if (!rule) return 1;
  if (rule.fxRateOverride !== null && rule.fxRateOverride > 0) {
    return rule.fxRateOverride;
  }
  const currency = rule.supplierCurrency.toUpperCase();
  if (currency === fx.base.toUpperCase()) return 1;
  const ratePerBase = fx.rates[currency];
  if (!ratePerBase || ratePerBase <= 0) return 1;
  // fx.rates maps 1 USD -> X foreign currency, so USD per 1 foreign unit is 1 / ratePerBase
  // Demo catalog unitCost is already stored in USD-equivalent base; treat live FX shift relative to baseline
  return 1 / ratePerBase;
}

export function evaluateVariantMargin(
  variant: CatalogVariant,
  rules: CostRule[],
  fx: FxRates,
  shock?: Partial<ShockParams>,
): MarginEvaluation {
  const rule = matchCostRule(variant, rules);
  const supplierCurrency = rule?.supplierCurrency ?? 'USD';
  const dutyPct = (rule?.dutyPct ?? 0) + (shock?.extraDutyPct ?? 0);
  const freightFixed = (rule?.freightFixed ?? 0) + (shock?.extraFreightFixed ?? 0);
  const freightPct = rule?.freightPct ?? 0;
  const paymentFeePct = rule?.paymentFeePct ?? 2.9;
  const paymentFeeFixed = rule?.paymentFeeFixed ?? 0.3;
  const targetFloorPct = rule?.targetMarginFloorPct ?? 35;
  const rounding: RoundingMode = rule?.rounding ?? '.99';

  const costMultiplier = 1 + (shock?.costChangePct ?? 0) / 100;
  const fxShockMultiplier = 1 + (shock?.fxShockPct ?? 0) / 100;
  const fxMultiplier =
    rule?.fxRateOverride && rule.fxRateOverride > 0
      ? rule.fxRateOverride * fxShockMultiplier
      : fxShockMultiplier;

  const baseUnitCost = roundMoney(Math.max(0, variant.unitCost * costMultiplier));
  const fxAdjustedCost = baseUnitCost * fxMultiplier;
  const landedCost = roundMoney(
    fxAdjustedCost * (1 + dutyPct / 100) + freightFixed + fxAdjustedCost * (freightPct / 100),
  );
  const netRevenue = roundMoney(variant.price * (1 - paymentFeePct / 100) - paymentFeeFixed);
  const netMarginPct =
    variant.price > 0 ? roundMoney(((netRevenue - landedCost) / variant.price) * 100) : -100;

  let status: MarginStatus = 'healthy';
  if (netMarginPct < 0) status = 'loss';
  else if (netMarginPct < targetFloorPct) status = 'below_floor';

  const solved = solveSafePrice(
    landedCost,
    targetFloorPct,
    paymentFeePct,
    paymentFeeFixed,
    rounding,
  );
  const recommendedPrice =
    solved !== null && status !== 'healthy' && solved > variant.price ? solved : null;
  const priceDelta =
    recommendedPrice !== null ? roundMoney(recommendedPrice - variant.price) : null;

  const monthlyUnits = variant.monthlyUnits ?? 45;
  const currentUnitProfit = netRevenue - landedCost;
  const targetUnitProfit =
    recommendedPrice !== null
      ? recommendedPrice * (1 - paymentFeePct / 100) - paymentFeeFixed - landedCost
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
    appliedRuleName: rule?.name ?? 'Default Guardrail (35%)',
    supplierCurrency,
    baseUnitCost,
    fxMultiplier: roundMoney(fxMultiplier),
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
  rows: Array<{ sku: string; nextUnitCost: number }>;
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

  if (skuIdx === -1 || costIdx === -1) {
    return {
      rows: [],
      errors: ['CSV must include a SKU column (e.g. "SKU") and a Cost column (e.g. "Cost").'],
    };
  }

  const rows: Array<{ sku: string; nextUnitCost: number }> = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cols = matrix[i];
    const sku = (cols[skuIdx] ?? '').trim();
    const rawCost = (cols[costIdx] ?? '').replace(/[$,%\s€£¥]/g, '').replace(/,/g, '');
    const cost = Number(rawCost);
    if (!sku) {
      errors.push(`Row ${i + 1}: missing SKU.`);
      continue;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      errors.push(`Row ${i + 1} (${sku}): invalid numeric cost "${cols[costIdx] ?? ''}".`);
      continue;
    }
    rows.push({ sku, nextUnitCost: roundMoney(cost) });
  }

  return { rows, errors };
}
