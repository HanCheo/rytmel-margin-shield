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

export interface ShopSession {
  shop: string;
  accessToken: string;
  scope: string;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
  plan: PlanKey;
  subscriptionId: string | null;
  currencyCode?: string;
  updatedAt: string;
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

export interface PriceHistoryEntry {
  price: number;
  observedAt: string;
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
  status: MarginStatus;
  mathImpossible: boolean;
  fxUnavailable?: boolean;
  lowestPrice30d: number | null;
  omnibusViolation: boolean;
  omnibusExcessDelta: number;
  omnibusSafeCompareAt: number | null;
  monthlyUnits: number;
  monthlyBleed: number;
  projectedMonthlyProfitGain: number;
}

export interface SupplierCsvRow {
  sku: string;
  cost: number;
  currency: string | null;
  dutyPct: number | null;
  freightFixed: number | null;
  freightPct: number | null;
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

export class PlanLimitError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, code = 'PLAN_LIMIT_EXCEEDED', statusCode = 403) {
    super(message);
    this.name = 'PlanLimitError';
    this.code = code;
    this.statusCode = statusCode;
  }
}
