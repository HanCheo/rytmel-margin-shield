import crypto from 'node:crypto';
import { DEMO_SHOP } from './demoCatalog.js';
import { getFxRates } from './fx.js';
import {
  computeLandedCost,
  computeNetMarginPct,
  DEFAULT_PAYMENT_FEE_FIXED,
  DEFAULT_PAYMENT_FEE_PCT,
  DEFAULT_TARGET_FLOOR_PCT,
  evaluateVariantMargin,
  matchCostRule,
  parseSupplierCsv,
  resolveFxMultiplier,
  roundMoney,
  solveSafePrice,
  type ShockOverride,
} from './landedCost.js';
import {
  fetchShopifyCatalog,
  getValidAccessToken,
  pushShopifyInventoryCostsBounded,
  pushShopifyVariantPricesPartialSafe,
} from './shopify.js';
import { normalizePlan, PLAN_LIMITS, type Store } from './store.js';
import {
  PlanLimitError,
  type CatalogVariant,
  type CostRule,
  type FxRates,
  type MarginEvaluation,
  type PlanKey,
  type RepriceJob,
  type RepriceProposalItem,
  type RepriceSnapshot,
  type SupplierDiffItem,
} from './types.js';

export async function getCatalogForShop(
  store: Store,
  shop: string,
  sessionToken?: string,
): Promise<{ variants: CatalogVariant[]; mode: 'live' | 'demo' }> {
  if (shop === DEMO_SHOP) {
    return { variants: store.getDemoCatalog(), mode: 'demo' };
  }
  const session = await store.getShop(shop);
  if (!session) {
    return { variants: store.getDemoCatalog(), mode: 'demo' };
  }
  const accessToken = await getValidAccessToken(store, shop, sessionToken);
  const variants = await fetchShopifyCatalog(shop, accessToken);
  return { variants, mode: 'live' };
}

export async function evaluateCatalogForShop(
  store: Store,
  shop: string,
  shock: ShockOverride = {},
  sessionToken?: string,
  plan: PlanKey = 'free',
): Promise<{
  mode: 'live' | 'demo';
  fx: FxRates;
  rules: CostRule[];
  evaluations: MarginEvaluation[];
  summary: {
    totalSkus: number;
    lossSkus: number;
    belowFloorSkus: number;
    healthySkus: number;
    omnibusViolations: number;
    monthlyBleed: number;
    protectedMonthlyProfit: number;
    avgMarginPct: number;
  };
}> {
  const [{ variants, mode }, rules, fx] = await Promise.all([
    getCatalogForShop(store, shop, sessionToken),
    store.listRules(shop),
    getFxRates('USD'),
  ]);

  let hydratedVariants = variants;
  if (mode === 'live' && normalizePlan(plan) !== 'free') {
    await store.recordVariantPrices(
      shop,
      variants.map((v) => ({ variantId: v.variantId, price: v.price })),
      plan,
    );
    const lowestMap = await store.getLowestPrices30d(shop);
    hydratedVariants = variants.map((v) => {
      const tracked = lowestMap.get(v.variantId);
      const lowestPrice30d = tracked ? Math.min(tracked.price, v.price) : v.price;
      return {
        ...v,
        lowestPrice30d,
        lowestPrice30dObservedAt: tracked?.observedAt ?? new Date().toISOString(),
      };
    });
  }

  const evaluations = hydratedVariants.map((v) => evaluateVariantMargin(v, rules, fx, shock));
  const lossSkus = evaluations.filter((e) => e.status === 'loss').length;
  const belowFloorSkus = evaluations.filter((e) => e.status === 'below_floor').length;
  const healthySkus = evaluations.filter((e) => e.status === 'healthy').length;
  const omnibusViolations = evaluations.filter((e) => e.omnibusViolation).length;
  const monthlyBleed = roundMoney(evaluations.reduce((sum, e) => sum + e.monthlyBleed, 0));
  const protectedMonthlyProfit = roundMoney(
    evaluations.reduce((sum, e) => sum + e.projectedMonthlyProfitGain, 0),
  );
  const avgMarginPct =
    evaluations.length > 0
      ? roundMoney(evaluations.reduce((sum, e) => sum + e.netMarginPct, 0) / evaluations.length)
      : 0;

  return {
    mode,
    fx,
    rules,
    evaluations,
    summary: {
      totalSkus: evaluations.length,
      lossSkus,
      belowFloorSkus,
      healthySkus,
      omnibusViolations,
      monthlyBleed,
      protectedMonthlyProfit,
      avgMarginPct,
    },
  };
}

export async function previewSupplierCsvDiff(
  store: Store,
  shop: string,
  csvText: string,
  sessionToken?: string,
): Promise<{
  items: SupplierDiffItem[];
  matchedCount: number;
  unmatchedCount: number;
  errors: string[];
}> {
  const { rows, errors } = parseSupplierCsv(csvText);
  if (rows.length === 0) {
    return { items: [], matchedCount: 0, unmatchedCount: 0, errors };
  }

  const [{ variants }, rules, fx] = await Promise.all([
    getCatalogForShop(store, shop, sessionToken),
    store.listRules(shop),
    getFxRates('USD'),
  ]);

  const bySku = new Map<string, CatalogVariant>();
  for (const v of variants) {
    if (v.sku) bySku.set(v.sku.trim().toLowerCase(), v);
  }

  const items: SupplierDiffItem[] = [];
  let matchedCount = 0;
  let unmatchedCount = 0;

  for (const row of rows) {
    const match = bySku.get(row.sku.trim().toLowerCase());
    if (!match) {
      unmatchedCount++;
      items.push({
        sku: row.sku,
        matched: false,
        variantId: null,
        productId: null,
        inventoryItemId: null,
        productTitle: 'Unmatched SKU',
        currentPrice: null,
        compareAtPrice: null,
        priorUnitCost: null,
        nextUnitCost: row.cost,
        priorLandedCost: null,
        nextLandedCost: null,
        priorMarginPct: null,
        nextMarginPct: null,
        recommendedPrice: null,
        status: 'unmatched',
      });
      continue;
    }

    matchedCount++;
    const rule = matchCostRule(match, rules);
    const dutyPct = row.dutyPct ?? rule?.dutyPct ?? 0;
    const freightFixed = row.freightFixed ?? rule?.freightFixed ?? 0;
    const freightPct = row.freightPct ?? rule?.freightPct ?? 0;
    const paymentFeePct = rule?.paymentFeePct ?? DEFAULT_PAYMENT_FEE_PCT;
    const paymentFeeFixed = rule?.paymentFeeFixed ?? DEFAULT_PAYMENT_FEE_FIXED;
    const floorPct = rule?.targetMarginFloorPct ?? DEFAULT_TARGET_FLOOR_PCT;
    const rounding = rule?.rounding ?? '.99';

    const priorFx = resolveFxMultiplier(
      rule?.supplierCurrency ?? 'USD',
      fx,
      rule?.fxRateOverride ?? null,
    );
    const nextFx = resolveFxMultiplier(row.currency || rule?.supplierCurrency || 'USD', fx, null);

    const fxBufferPct = rule?.fxBufferPct ?? 0;
    const priorLandedCost = computeLandedCost(
      match.unitCost,
      priorFx,
      rule?.dutyPct ?? 0,
      rule?.freightFixed ?? 0,
      rule?.freightPct ?? 0,
      fxBufferPct,
    );
    const nextLandedCost = computeLandedCost(
      row.cost,
      nextFx,
      dutyPct,
      freightFixed,
      freightPct,
      fxBufferPct,
    );
    const priorMarginPct = computeNetMarginPct(
      match.price,
      priorLandedCost,
      paymentFeePct,
      paymentFeeFixed,
    );
    const nextMarginPct = computeNetMarginPct(
      match.price,
      nextLandedCost,
      paymentFeePct,
      paymentFeeFixed,
    );
    const status =
      nextMarginPct < 0 ? 'loss' : nextMarginPct < floorPct ? 'below_floor' : 'healthy';
    const safePrice = solveSafePrice(
      nextLandedCost,
      floorPct,
      paymentFeePct,
      paymentFeeFixed,
      rounding,
    );

    items.push({
      sku: match.sku,
      matched: true,
      variantId: match.variantId,
      productId: match.productId,
      inventoryItemId: match.inventoryItemId,
      productTitle: match.productTitle,
      currentPrice: match.price,
      compareAtPrice: match.compareAtPrice,
      priorUnitCost: match.unitCost,
      nextUnitCost: row.cost,
      priorLandedCost,
      nextLandedCost,
      priorMarginPct,
      nextMarginPct,
      recommendedPrice: safePrice !== null && status !== 'healthy' && safePrice > match.price ? safePrice : null,
      status,
    });
  }

  return { items, matchedCount, unmatchedCount, errors };
}

export async function applyRepriceJob(params: {
  store: Store;
  shop: string;
  plan: PlanKey;
  label: string;
  source: RepriceJob['source'];
  proposals: RepriceProposalItem[];
  updateUnitCost: boolean;
  sessionToken?: string;
}): Promise<RepriceJob> {
  const { store, shop, plan, label, source, proposals, updateUnitCost, sessionToken } = params;
  const limits = PLAN_LIMITS[normalizePlan(plan)];

  if (proposals.length === 0) {
    throw new PlanLimitError('Select at least one variant to reprice.', 'EMPTY_SELECTION', 400);
  }
  if (limits.maxVariantsPerJob <= 0) {
    throw new PlanLimitError(
      'Free Audit is preview-only with zero server storage. Upgrade to Shield ($49/mo) to apply live Shopify price updates with verified 1-click rollback.',
      'FREE_PLAN_PREVIEW_ONLY',
      403,
    );
  }
  if (proposals.length > limits.maxVariantsPerJob) {
    throw new PlanLimitError(
      `Your ${limits.name} plan allows up to ${limits.maxVariantsPerJob} variants per reprice batch (${proposals.length} requested).`,
      'JOB_VARIANT_LIMIT',
      403,
    );
  }
  if (source === 'auto_rule' && !limits.allowAutoReprice) {
    throw new PlanLimitError(
      'Automatic rule repricing requires the Automation ($79/mo) or Multi-Market ($129/mo) plan.',
      'AUTO_REPRICE_UPGRADE',
      403,
    );
  }

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + limits.snapshotRetentionDays * 24 * 60 * 60 * 1000,
  ).toISOString();
  const jobId = `job_${crypto.randomUUID().slice(0, 12)}`;

  const toSnapshot = (p: RepriceProposalItem, costMutated: boolean): RepriceSnapshot => ({
    productId: p.productId,
    variantId: p.variantId,
    inventoryItemId: p.inventoryItemId,
    sku: p.sku,
    productTitle: p.productTitle,
    priorPrice: p.priorPrice,
    nextPrice: p.nextPrice,
    priorCompareAtPrice: p.priorCompareAtPrice,
    nextCompareAtPrice: p.nextCompareAtPrice,
    priorUnitCost: p.priorUnitCost,
    nextUnitCost: costMutated ? p.nextUnitCost : p.priorUnitCost,
  });

  const session = shop === DEMO_SHOP ? null : await store.getShop(shop);
  if (!session) {
    // Demo mode: mutate in-memory demo catalog atomically
    const catalog = store.getDemoCatalog();
    const byId = new Map(proposals.map((p) => [p.variantId, p]));
    const updated = catalog.map((v) => {
      const p = byId.get(v.variantId);
      if (!p) return v;
      return {
        ...v,
        price: p.nextPrice,
        compareAtPrice: p.nextCompareAtPrice,
        lowestPrice30d:
          v.lowestPrice30d === undefined || v.lowestPrice30d === null
            ? p.nextPrice
            : p.nextPrice < v.price - 0.001
              ? Math.min(v.lowestPrice30d, p.nextPrice)
              : v.lowestPrice30d,
        unitCost: updateUnitCost ? p.nextUnitCost : v.unitCost,
      };
    });
    store.setDemoCatalog(updated);

    const job: RepriceJob = {
      id: jobId,
      shop,
      label,
      status: 'applied',
      source,
      createdAt: now.toISOString(),
      revertedAt: null,
      expiresAt,
      snapshots: proposals.map((p) => toSnapshot(p, updateUnitCost)),
    };
    await store.saveJob(job, plan);
    return job;
  }

  // Live Shopify mode: Snapshot-first partial-safe mutation invariant
  const accessToken = await getValidAccessToken(store, shop, sessionToken);
  const proposalByVariant = new Map(proposals.map((p) => [p.variantId, p]));

  const priceResult = await pushShopifyVariantPricesPartialSafe(
    shop,
    accessToken,
    proposals.map((p) => ({
      productId: p.productId,
      variantId: p.variantId,
      price: p.nextPrice,
      compareAtPrice: p.nextCompareAtPrice,
    })),
  );

  if (priceResult.error) {
    if (priceResult.succeeded.length > 0) {
      const partialSnapshots = priceResult.succeeded
        .map((u) => proposalByVariant.get(u.variantId))
        .filter((p): p is RepriceProposalItem => Boolean(p))
        .map((p) => toSnapshot(p, false));
      const partialJob: RepriceJob = {
        id: jobId,
        shop,
        label,
        status: 'partial',
        source,
        createdAt: now.toISOString(),
        revertedAt: null,
        expiresAt,
        errorMessage: priceResult.error.message,
        snapshots: partialSnapshots,
      };
      await store.saveJob(partialJob, plan);
    }
    throw priceResult.error;
  }

  const costMutatedIds = new Set<string>();
  if (updateUnitCost) {
    const costChanges = proposals
      .filter((p) => p.inventoryItemId && Math.abs(p.nextUnitCost - p.priorUnitCost) > 0.001)
      .map((p) => ({
        variantId: p.variantId,
        inventoryItemId: p.inventoryItemId,
        cost: p.nextUnitCost,
      }));
    const costResult = await pushShopifyInventoryCostsBounded(shop, accessToken, costChanges);
    for (const ok of costResult.succeeded) costMutatedIds.add(ok.variantId);
    if (costResult.error) {
      const partialJob: RepriceJob = {
        id: jobId,
        shop,
        label,
        status: 'partial',
        source,
        createdAt: now.toISOString(),
        revertedAt: null,
        expiresAt,
        errorMessage: `Prices updated, but inventory cost update failed mid-flight: ${costResult.error.message}`,
        snapshots: proposals.map((p) => toSnapshot(p, costMutatedIds.has(p.variantId))),
      };
      await store.saveJob(partialJob, plan);
      throw costResult.error;
    }
  }

  const priceChanged = proposals
    .filter((p) => Math.abs(p.nextPrice - p.priorPrice) > 0.001)
    .map((p) => ({ variantId: p.variantId, price: p.nextPrice }));
  if (priceChanged.length > 0) {
    await store.recordVariantPrices(shop, priceChanged, plan);
  }

  const job: RepriceJob = {
    id: jobId,
    shop,
    label,
    status: 'applied',
    source,
    createdAt: now.toISOString(),
    revertedAt: null,
    expiresAt,
    snapshots: proposals.map((p) => toSnapshot(p, costMutatedIds.has(p.variantId))),
  };
  await store.saveJob(job, plan);
  return job;
}

export async function revertRepriceJob(params: {
  store: Store;
  shop: string;
  plan: PlanKey;
  jobId: string;
  sessionToken?: string;
}): Promise<RepriceJob> {
  const { store, shop, plan, jobId, sessionToken } = params;
  const job = await store.getJob(shop, jobId);
  if (!job) {
    throw new PlanLimitError(`Rollback job ${jobId} not found.`, 'JOB_NOT_FOUND', 404);
  }
  if (job.status === 'reverted') {
    return job;
  }

  const session = shop === DEMO_SHOP ? null : await store.getShop(shop);
  if (!session) {
    const byId = new Map(job.snapshots.map((s) => [s.variantId, s]));
    const restored = store.getDemoCatalog().map((v) => {
      const s = byId.get(v.variantId);
      if (!s) return v;
      return {
        ...v,
        price: s.priorPrice,
        compareAtPrice: s.priorCompareAtPrice,
        unitCost: s.priorUnitCost,
      };
    });
    store.setDemoCatalog(restored);
    const updated: RepriceJob = {
      ...job,
      status: 'reverted',
      revertedAt: new Date().toISOString(),
    };
    await store.saveJob(updated, plan);
    return updated;
  }

  const accessToken = await getValidAccessToken(store, shop, sessionToken);
  const priceRestore = await pushShopifyVariantPricesPartialSafe(
    shop,
    accessToken,
    job.snapshots.map((s) => ({
      productId: s.productId,
      variantId: s.variantId,
      price: s.priorPrice,
      compareAtPrice: s.priorCompareAtPrice,
    })),
  );
  if (priceRestore.error) {
    const restoredIds = new Set(priceRestore.succeeded.map((u) => u.variantId));
    const remaining = job.snapshots.filter((s) => !restoredIds.has(s.variantId));
    if (restoredIds.size > 0) {
      await store.saveJob(
        {
          ...job,
          status: 'partial',
          errorMessage: `Rollback partially restored ${restoredIds.size}/${job.snapshots.length} variants: ${priceRestore.error.message}`,
          snapshots: remaining,
        },
        plan,
      );
    }
    throw priceRestore.error;
  }

  const costRestores = job.snapshots
    .filter((s) => s.inventoryItemId && Math.abs(s.priorUnitCost - s.nextUnitCost) > 0.001)
    .map((s) => ({
      variantId: s.variantId,
      inventoryItemId: s.inventoryItemId,
      cost: s.priorUnitCost,
    }));
  if (costRestores.length > 0) {
    const costRes = await pushShopifyInventoryCostsBounded(shop, accessToken, costRestores);
    if (costRes.error) {
      throw new Error(`Prices restored, but inventory cost rollback failed: ${costRes.error.message}`);
    }
  }

  const updated: RepriceJob = {
    ...job,
    status: 'reverted',
    revertedAt: new Date().toISOString(),
  };
  await store.saveJob(updated, plan);
  return updated;
}

/**
 * Isolated per-store scheduler tick: every shop and rule check executes inside
 * its own try/catch so one failing shop never aborts other stores.
 */
export async function runSchedulerTick(store: Store): Promise<{
  checkedShops: number;
  repricedShops: number;
  errors: Array<{ shop: string; message: string }>;
}> {
  const shops = await store.listShops();
  const fx = await getFxRates('USD');
  let repricedShops = 0;
  const errors: Array<{ shop: string; message: string }> = [];

  for (const session of shops) {
    try {
      const normalized = normalizePlan(session.plan);
      const limits = PLAN_LIMITS[normalized];
      if (normalized === 'free' || !limits.allowAutoReprice) continue;

      const rules = (await store.listRules(session.shop)).filter((r) => r.enabled && r.autoApply);
      if (rules.length === 0) continue;

      const accessToken = await getValidAccessToken(store, session.shop);
      const variants = await fetchShopifyCatalog(session.shop, accessToken);

      const proposals: RepriceProposalItem[] = [];
      for (const variant of variants) {
        try {
          const ev = evaluateVariantMargin(variant, rules, fx);
          if (ev.appliedRuleId && ev.recommendedPrice !== null) {
            const matchedRule = rules.find((r) => r.id === ev.appliedRuleId);
            if (!matchedRule?.autoApply) continue;
            proposals.push({
              productId: variant.productId,
              variantId: variant.variantId,
              inventoryItemId: variant.inventoryItemId,
              sku: variant.sku,
              productTitle: variant.productTitle,
              variantTitle: variant.variantTitle,
              priorPrice: variant.price,
              nextPrice: ev.recommendedPrice,
              priorCompareAtPrice: variant.compareAtPrice,
              nextCompareAtPrice: variant.compareAtPrice,
              priorUnitCost: variant.unitCost,
              nextUnitCost: variant.unitCost,
              priorMarginPct: ev.netMarginPct,
              nextMarginPct: computeNetMarginPct(
                ev.recommendedPrice,
                ev.landedCost,
                matchedRule.paymentFeePct,
                matchedRule.paymentFeeFixed,
              ),
              landedCost: ev.landedCost,
            });
          }
        } catch (ruleErr) {
          errors.push({
            shop: session.shop,
            message: `Variant ${variant.sku || variant.variantId}: ${
              ruleErr instanceof Error ? ruleErr.message : String(ruleErr)
            }`,
          });
        }
      }

      if (proposals.length > 0) {
        const capped = proposals.slice(0, limits.maxVariantsPerJob);
        await applyRepriceJob({
          store,
          shop: session.shop,
          plan: session.plan,
          label: `Scheduled Inkbevel Margin (${fx.date})`,
          source: 'auto_rule',
          proposals: capped,
          updateUnitCost: false,
        });
        repricedShops++;
      }
    } catch (shopErr) {
      errors.push({
        shop: session.shop,
        message: shopErr instanceof Error ? shopErr.message : String(shopErr),
      });
    }
  }

  return { checkedShops: shops.length, repricedShops, errors };
}
