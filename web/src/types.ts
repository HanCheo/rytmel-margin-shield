export type PlanKey = 'free' | 'shield' | 'automation' | 'multimarket';
export type BillingTier = Exclude<PlanKey, 'free'>;
export type BillingInterval = 'EVERY_30_DAYS' | 'ANNUAL';
export type RoundingMode = '.99' | '.95' | '.00' | 'none';
export type CostRuleScope = 'all' | 'vendor' | 'productType' | 'tag';
export type MarginStatus = 'loss' | 'below_floor' | 'healthy';
export type JobStatus = 'applied' | 'partial' | 'reverted';

export interface PlanLimits {
  key: PlanKey;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  trialDays: number;
  maxVariantsPerJob: number;
  maxRules: number;
  maxSnapshotJobs: number;
  snapshotRetentionDays: number;
  maxSnapshotRows: number;
  allowAutoReprice: boolean;
  allowMultiMarket: boolean;
}

export interface CatalogVariant {
  productId: string;
  productTitle: string;
  handle: string;
  vendor: string;
  productType: string;
  tags: string[];
  collections: string[];
  variantId: string;
  variantTitle: string;
  sku: string;
  inventoryItemId: string;
  price: number;
  compareAtPrice: number | null;
  lowestPrice30d?: number | null;
  lowestPrice30dObservedAt?: string | null;
  unitCost: number;
  unitCostCurrency?: string | null;
  imageUrl?: string | null;
  monthlyUnits?: number;
}

export interface CostRule {
  id: string;
  shop: string;
  name: string;
  scopeType: CostRuleScope;
  scopeValue: string;
  supplierCurrency: string;
  fxRateOverride: number | null;
  fxBufferPct: number;
  dutyPct: number;
  freightFixed: number;
  freightPct: number;
  paymentFeePct: number;
  paymentFeeFixed: number;
  targetMarginFloorPct: number;
  rounding: RoundingMode;
  autoApply: boolean;
  enabled: boolean;
  updatedAt: string;
}

export interface FxRates {
  base: string;
  date: string;
  rates: Record<string, number>;
  source: 'frankfurter' | 'fallback';
  fetchedAt: string;
  unreliable?: boolean;
}

export interface MarginEvaluation {
  variant: CatalogVariant;
  appliedRuleId: string | null;
  appliedRuleName: string;
  supplierCurrency: string;
  baseUnitCost: number;
  fxMultiplier: number;
  fxBufferPct: number;
  dutyPct: number;
  freightFixed: number;
  freightPct: number;
  landedCost: number;
  breakEvenPrice: number | null;
  netRevenue: number;
  netMarginPct: number;
  targetFloorPct: number;
  recommendedPrice: number | null;
  priceDelta: number | null;
  mathImpossible: boolean;
  fxUnavailable?: boolean;
  status: MarginStatus;
  lowestPrice30d: number | null;
  omnibusViolation: boolean;
  omnibusExcessDelta: number;
  omnibusSafeCompareAt: number | null;
  monthlyUnits: number;
  monthlyBleed: number;
  projectedMonthlyProfitGain: number;
}

export interface AuditResponse {
  shop: string;
  mode: 'live' | 'demo';
  plan: PlanKey;
  limits: PlanLimits;
  fx: FxRates;
  rules: CostRule[];
  evaluations: MarginEvaluation[];
  summary: {
    totalSkus: number;
    lossSkus: number;
    belowFloorSkus: number;
    healthySkus: number;
    mathImpossibleSkus: number;
    omnibusViolations: number;
    monthlyBleed: number;
    protectedMonthlyProfit: number;
    avgMarginPct: number;
  };
}

export interface SupplierDiffItem {
  sku: string;
  matched: boolean;
  variantId: string | null;
  productId: string | null;
  inventoryItemId: string | null;
  productTitle: string;
  variantTitle: string;
  supplierCurrency: string;
  ruleCurrency: string | null;
  currencyMismatch: boolean;
  currentPrice: number | null;
  compareAtPrice: number | null;
  priorUnitCost: number | null;
  priorUnitCostCurrency?: string | null;
  nextUnitCost: number;
  priorLandedCost: number | null;
  nextLandedCost: number | null;
  priorMarginPct: number | null;
  nextMarginPct: number | null;
  postRepriceMarginPct: number | null;
  recommendedPrice: number | null;
  status: MarginStatus | 'unmatched';
}

export interface SupplierDiffResponse {
  items: SupplierDiffItem[];
  matchedCount: number;
  unmatchedCount: number;
  errors: string[];
}

export interface RepriceProposalItem {
  productId: string;
  variantId: string;
  inventoryItemId: string;
  sku: string;
  productTitle: string;
  variantTitle: string;
  priorPrice: number;
  nextPrice: number;
  priorCompareAtPrice: number | null;
  nextCompareAtPrice: number | null;
  priorUnitCost: number;
  nextUnitCost: number;
  unitCostCurrency?: string | null;
  priorMarginPct: number;
  nextMarginPct: number;
  landedCost: number;
}

export interface RepriceSnapshot {
  productId: string;
  variantId: string;
  inventoryItemId: string;
  sku: string;
  productTitle: string;
  priorPrice: number;
  nextPrice: number;
  priorCompareAtPrice: number | null;
  nextCompareAtPrice: number | null;
  priorUnitCost: number;
  nextUnitCost: number;
  priorUnitCostCurrency?: string | null;
  nextUnitCostCurrency?: string | null;
}

export interface RepriceJob {
  id: string;
  shop: string;
  label: string;
  status: JobStatus;
  source: 'manual' | 'supplier_csv' | 'auto_rule';
  createdAt: string;
  revertedAt: string | null;
  expiresAt: string;
  errorMessage?: string;
  pendingPriceVariantIds?: string[];
  pendingCostVariantIds?: string[];
  snapshots: RepriceSnapshot[];
}

export interface ShockParams {
  costChangePct: number;
  extraDutyPct: number;
  fxShockPct: number;
  extraFreightFixed: number;
  fxBufferPct: number;
}
