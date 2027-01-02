import crypto from 'node:crypto';
import { DEMO_SHOP } from './demoCatalog.js';
import { getFxRates } from './fx.js';
import {
  computeLandedCost,
  computeNetMarginPct,
  currencyDecimals,
  defaultPaymentFeeFixed,
  DEFAULT_PAYMENT_FEE_PCT,
  DEFAULT_TARGET_FLOOR_PCT,
  evaluateVariantMargin,
  hasFxRate,
  matchCostRule,
  parseSupplierCsv,
  resolveFxMultiplier,
  roundCurrency,
  roundMoney,
  solveSafePrice,
  type ShockOverride,
} from './landedCost.js';
import {
  fetchShopMeta,
  fetchShopifyCatalog,
  fetchShopifyVariantsByIds,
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
): Promise<{ variants: CatalogVariant[]; mode: 'live' | 'demo'; shopCurrency: string }> {
  if (shop === DEMO_SHOP) {
    return { variants: store.getDemoCatalog(), mode: 'demo', shopCurrency: 'USD' };
  }
  const session = await store.getShop(shop);
  if (!session) {
    return { variants: store.getDemoCatalog(), mode: 'demo', shopCurrency: 'USD' };
  }
  const accessToken = await getValidAccessToken(store, shop, sessionToken);
  const { variants, shopCurrency } = await fetchShopifyCatalog(shop, accessToken);
  if (shopCurrency && session.currencyCode !== shopCurrency) {
    await store
      .upsertShop({ ...session, currencyCode: shopCurrency, updatedAt: new Date().toISOString() })
      .catch(() => {});
  }
  return { variants, mode: 'live', shopCurrency };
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
    mathImpossibleSkus: number;
    omnibusViolations: number;
    monthlyBleed: number;
    protectedMonthlyProfit: number;
    avgMarginPct: number;
  };
}> {
  const [{ variants, mode, shopCurrency }, rules] = await Promise.all([
    getCatalogForShop(store, shop, sessionToken),
    store.listRules(shop),
  ]);
  const fx = await getFxRates(shopCurrency);
  const decimals = currencyDecimals(shopCurrency);

  let hydratedVariants = variants;
  if (mode === 'live' && normalizePlan(plan) !== 'free') {
    const lowestMap = await store.recordVariantPrices(
      shop,
      variants.map((v) => ({ variantId: v.variantId, price: v.price })),
      plan,
    );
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
  const mathImpossibleSkus = evaluations.filter((e) => e.mathImpossible).length;
  const omnibusViolations = evaluations.filter((e) => e.omnibusViolation).length;
  const monthlyBleed = roundCurrency(
    evaluations.reduce((sum, e) => sum + e.monthlyBleed, 0),
    decimals,
  );
  const protectedMonthlyProfit = roundCurrency(
    evaluations.reduce((sum, e) => sum + e.projectedMonthlyProfitGain, 0),
    decimals,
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
      mathImpossibleSkus,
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

  const [{ variants, shopCurrency }, rules] = await Promise.all([
    getCatalogForShop(store, shop, sessionToken),
    store.listRules(shop),
  ]);
  const fx = await getFxRates(shopCurrency);
  const decimals = currencyDecimals(shopCurrency);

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
        productTitle: '',
        variantTitle: '',
        supplierCurrency: (row.currency || shopCurrency).toUpperCase(),
        ruleCurrency: null,
        currencyMismatch: false,
        currentPrice: null,
        compareAtPrice: null,
        priorUnitCost: null,
        nextUnitCost: row.cost,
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
    const rule = matchCostRule(match, rules);
    const dutyPct = row.dutyPct ?? rule?.dutyPct ?? 0;
    const freightFixed = row.freightFixed ?? rule?.freightFixed ?? 0;
    const freightPct = row.freightPct ?? rule?.freightPct ?? 0;
    const paymentFeePct = rule?.paymentFeePct ?? DEFAULT_PAYMENT_FEE_PCT;
    const paymentFeeFixed = rule?.paymentFeeFixed ?? defaultPaymentFeeFixed(shopCurrency);
    const floorPct = rule?.targetMarginFloorPct ?? DEFAULT_TARGET_FLOOR_PCT;
    const rounding = rule?.rounding ?? '.99';

    const ruleCurrency = rule?.supplierCurrency ? rule.supplierCurrency.toUpperCase() : null;
    const baselineCurrency = ruleCurrency ?? shopCurrency;
    const rowCurrency = row.currency ? row.currency.toUpperCase() : '';
    const effectiveCurrency = rowCurrency || baselineCurrency;
    const currencyMismatch = Boolean(rowCurrency && ruleCurrency && rowCurrency !== ruleCurrency);
    const storedCostCurrency = match.unitCostCurrency ? match.unitCostCurrency.toUpperCase() : null;
    const priorCurrency = storedCostCurrency || baselineCurrency;
    const priorFx =
      priorCurrency === shopCurrency
        ? 1
        : resolveFxMultiplier(
            priorCurrency,
            fx,
            storedCostCurrency && storedCostCurrency !== baselineCurrency
              ? null
              : (rule?.fxRateOverride ?? null),
          );
    const nextFxOverride =
      rowCurrency && rowCurrency !== baselineCurrency ? null : (rule?.fxRateOverride ?? null);
    const nextFx = resolveFxMultiplier(effectiveCurrency, fx, nextFxOverride);
    const normalizedRowCost = roundCurrency(row.cost, currencyDecimals(effectiveCurrency));

    const fxBufferPct = rule?.fxBufferPct ?? 0;
    const priorLandedCost = computeLandedCost(
      match.unitCost,
      priorFx,
      rule?.dutyPct ?? 0,
      rule?.freightFixed ?? 0,
      rule?.freightPct ?? 0,
      fxBufferPct,
      decimals,
    );
    const nextLandedCost = computeLandedCost(
      normalizedRowCost,
      nextFx,
      dutyPct,
      freightFixed,
      freightPct,
      fxBufferPct,
      decimals,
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
    const displayNextMarginPct = Math.abs(nextMarginPct) < 0.05 ? 0 : nextMarginPct;
    const status =
      displayNextMarginPct < 0
        ? 'loss'
        : displayNextMarginPct < floorPct
          ? 'below_floor'
          : 'healthy';
    const safePrice = solveSafePrice(
      nextLandedCost,
      floorPct,
      paymentFeePct,
      paymentFeeFixed,
      rounding,
      decimals,
    );
    const recommendedPrice =
      safePrice !== null && status !== 'healthy' && safePrice > match.price ? safePrice : null;
    const postRepriceMarginPct =
      recommendedPrice !== null
        ? computeNetMarginPct(recommendedPrice, nextLandedCost, paymentFeePct, paymentFeeFixed)
        : nextMarginPct;

    items.push({
      sku: match.sku,
      matched: true,
      variantId: match.variantId,
      productId: match.productId,
      inventoryItemId: match.inventoryItemId,
      productTitle: match.productTitle,
      variantTitle: match.variantTitle,
      supplierCurrency: effectiveCurrency,
      ruleCurrency,
      currencyMismatch,
      currentPrice: match.price,
      compareAtPrice: match.compareAtPrice,
      priorUnitCost: match.unitCost,
      priorUnitCostCurrency: priorCurrency,
      nextUnitCost: normalizedRowCost,
      priorLandedCost,
      nextLandedCost,
      priorMarginPct,
      nextMarginPct,
      postRepriceMarginPct,
      recommendedPrice,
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
  if (source === 'auto_rule' && !limits.allowAutoReprice) {
    throw new PlanLimitError(
      'Automatic rule repricing requires the Automation ($79/mo) or Multi-Market ($129/mo) plan.',
      'AUTO_REPRICE_UPGRADE',
      403,
    );
  }

  // Deduplicate proposals by variantId (last occurrence wins) before batch limit & Shopify mutations
  const dedupedByVariant = new Map<string, RepriceProposalItem>();
  for (let i = 0; i < proposals.length; i++) {
    const p = proposals[i];
    if (!p || typeof p.variantId !== 'string' || !p.variantId.trim()) {
      throw new PlanLimitError(`Proposal #${i + 1} is missing a valid variantId.`, 'INVALID_PROPOSAL', 400);
    }
    dedupedByVariant.set(p.variantId.trim(), { ...p, variantId: p.variantId.trim() });
  }
  const uniqueProposals = Array.from(dedupedByVariant.values());

  if (uniqueProposals.length > limits.maxVariantsPerJob) {
    throw new PlanLimitError(
      `Your ${limits.name} plan allows up to ${limits.maxVariantsPerJob} variants per reprice batch (${uniqueProposals.length} requested).`,
      'JOB_VARIANT_LIMIT',
      403,
    );
  }

  const session = shop === DEMO_SHOP ? null : await store.getShop(shop);
  let liveAccessToken: string | null = null;
  let shopCurrency = 'USD';
  if (session) {
    liveAccessToken = await getValidAccessToken(store, shop, sessionToken);
    const storedCurrency = session.currencyCode?.trim().toUpperCase() || '';
    if (storedCurrency) {
      shopCurrency = storedCurrency;
    } else {
      let fetchedCurrency = '';
      try {
        const meta = await fetchShopMeta(shop, liveAccessToken);
        fetchedCurrency = meta.currencyCode?.trim().toUpperCase() || '';
      } catch (metaErr) {
        throw new PlanLimitError(
          `Unable to verify store currency from Shopify before applying reprice (${
            metaErr instanceof Error ? metaErr.message : String(metaErr)
          }).`,
          'SHOP_CURRENCY_UNAVAILABLE',
          503,
        );
      }
      if (!fetchedCurrency) {
        throw new PlanLimitError(
          'Shopify store currency is unavailable; refusing to apply reprice with an assumed currency.',
          'SHOP_CURRENCY_UNAVAILABLE',
          503,
        );
      }
      shopCurrency = fetchedCurrency;
      await store
        .upsertShop({ ...session, currencyCode: shopCurrency, updatedAt: new Date().toISOString() })
        .catch(() => {});
    }
  }
  const decimals = currencyDecimals(shopCurrency);
  const tol = decimals === 0 ? 0.5 : 0.005;

  const needsForeignCostConversion =
    Boolean(session) &&
    updateUnitCost &&
    uniqueProposals.some(
      (p) => p.unitCostCurrency && p.unitCostCurrency.trim().toUpperCase() !== shopCurrency,
    );
  const conversionFx = needsForeignCostConversion ? await getFxRates(shopCurrency) : null;
  if (conversionFx?.unreliable) {
    throw new PlanLimitError(
      `Live FX rates for ${shopCurrency} are currently unavailable; refusing to convert foreign supplier unit costs.`,
      'FX_UNAVAILABLE',
      503,
    );
  }

  // Server-side numeric validation & compare-at normalization
  const validatedProposals: RepriceProposalItem[] = uniqueProposals.map((p) => {
    const nextPrice = Number(p.nextPrice);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      throw new PlanLimitError(
        `Invalid nextPrice for ${p.sku || p.variantId}: must be a finite number > 0.`,
        'INVALID_PROPOSAL',
        400,
      );
    }
    const rawUnitCost = Number(p.nextUnitCost);
    if (!Number.isFinite(rawUnitCost) || rawUnitCost < 0) {
      throw new PlanLimitError(
        `Invalid nextUnitCost for ${p.sku || p.variantId}: must be a finite number >= 0.`,
        'INVALID_PROPOSAL',
        400,
      );
    }
    const costCurrency = p.unitCostCurrency ? p.unitCostCurrency.trim().toUpperCase() : shopCurrency;
    let convertedUnitCost = rawUnitCost;
    if (conversionFx && costCurrency !== shopCurrency) {
      const ratePerBase = conversionFx.rates[costCurrency];
      if (typeof ratePerBase !== 'number' || !Number.isFinite(ratePerBase) || ratePerBase <= 0) {
        throw new PlanLimitError(
          `Unsupported FX conversion from ${costCurrency} to ${shopCurrency} for ${p.sku || p.variantId}.`,
          'FX_UNAVAILABLE',
          400,
        );
      }
      convertedUnitCost = rawUnitCost * resolveFxMultiplier(costCurrency, conversionFx, null);
    }
    const roundedNextPrice = roundCurrency(nextPrice, decimals);
    let nextCompareAtPrice: number | null = null;
    if (p.nextCompareAtPrice !== null && p.nextCompareAtPrice !== undefined) {
      const cap = Number(p.nextCompareAtPrice);
      if (!Number.isFinite(cap) || cap <= 0) {
        throw new PlanLimitError(
          `Invalid nextCompareAtPrice for ${p.sku || p.variantId}.`,
          'INVALID_PROPOSAL',
          400,
        );
      }
      const roundedCap = roundCurrency(cap, decimals);
      nextCompareAtPrice = roundedCap > roundedNextPrice + tol ? roundedCap : null;
    }
    return {
      ...p,
      nextPrice: roundedNextPrice,
      nextUnitCost: roundCurrency(
        convertedUnitCost,
        session ? decimals : currencyDecimals(costCurrency),
      ),
      nextCompareAtPrice,
    };
  });

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + limits.snapshotRetentionDays * 24 * 60 * 60 * 1000,
  ).toISOString();
  const jobId = `job_${crypto.randomUUID().slice(0, 12)}`;

  const toSnapshot = (
    p: RepriceProposalItem,
    costMutated: boolean,
    priorUnitCostCurrency?: string | null,
  ): RepriceSnapshot => ({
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
    ...(priorUnitCostCurrency !== undefined ? { priorUnitCostCurrency } : {}),
    ...(costMutated && p.unitCostCurrency
      ? { nextUnitCostCurrency: p.unitCostCurrency.trim().toUpperCase() }
      : {}),
  });
  if (!session) {
    // Demo mode: hydrate authoritative priors from demo catalog & mutate atomically
    const catalog = store.getDemoCatalog();
    const demoById = new Map(catalog.map((v) => [v.variantId, v]));
    const priorCurrencyById = new Map<string, string | null>();
    const hydrated = validatedProposals.map((p) => {
      const v = demoById.get(p.variantId);
      if (!v) return p;
      priorCurrencyById.set(p.variantId, v.unitCostCurrency ?? null);
      return {
        ...p,
        productId: v.productId,
        inventoryItemId: v.inventoryItemId,
        sku: v.sku,
        productTitle: v.productTitle,
        variantTitle: v.variantTitle,
        priorPrice: v.price,
        priorCompareAtPrice: v.compareAtPrice,
        priorUnitCost: v.unitCost,
      };
    });
    const byId = new Map(hydrated.map((p) => [p.variantId, p]));
    const updated = catalog.map((v) => {
      const p = byId.get(v.variantId);
      if (!p) return v;
      const nextCostCurrency =
        updateUnitCost && p.unitCostCurrency
          ? p.unitCostCurrency.trim().toUpperCase()
          : v.unitCostCurrency;
      return {
        ...v,
        price: p.nextPrice,
        compareAtPrice: p.nextCompareAtPrice,
        lowestPrice30d:
          v.lowestPrice30d === undefined || v.lowestPrice30d === null
            ? p.nextPrice
            : p.nextPrice < v.price - 0.005
              ? Math.min(v.lowestPrice30d, p.nextPrice)
              : v.lowestPrice30d,
        unitCost: updateUnitCost ? p.nextUnitCost : v.unitCost,
        ...(nextCostCurrency !== undefined ? { unitCostCurrency: nextCostCurrency } : {}),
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
      snapshots: hydrated.map((p) =>
        toSnapshot(p, updateUnitCost, priorCurrencyById.get(p.variantId) ?? null),
      ),
    };
    await store.saveJob(job, plan);
    return job;
  }

  // Live Shopify mode: hydrate authoritative priors from Shopify, then persist snapshot-first
  const accessToken = liveAccessToken ?? (await getValidAccessToken(store, shop, sessionToken));
  const liveVariants = await fetchShopifyVariantsByIds(
    shop,
    accessToken,
    validatedProposals.map((p) => p.variantId),
  );
  const authoritativeProposals: RepriceProposalItem[] = validatedProposals.map((p) => {
    const live = liveVariants.get(p.variantId);
    if (!live) {
      throw new PlanLimitError(
        `Variant ${p.sku || p.variantId} was not found in Shopify store ${shop}.`,
        'UNKNOWN_VARIANT',
        400,
      );
    }
    return {
      ...p,
      productId: live.productId,
      inventoryItemId: live.inventoryItemId,
      sku: live.sku || p.sku,
      productTitle: live.productTitle || p.productTitle,
      variantTitle: live.variantTitle || p.variantTitle,
      priorPrice: live.price,
      priorCompareAtPrice: live.compareAtPrice,
      priorUnitCost: live.unitCost,
    };
  });

  // Snapshot-first: persist pre-mutation rollback state BEFORE mutating Shopify
  const preFlightJob: RepriceJob = {
    id: jobId,
    shop,
    label,
    status: 'partial',
    source,
    createdAt: now.toISOString(),
    revertedAt: null,
    expiresAt,
    errorMessage: 'In-flight snapshot persisted before Shopify update',
    snapshots: authoritativeProposals.map((p) => toSnapshot(p, false)),
  };
  await store.saveJob(preFlightJob, plan);

  const proposalByVariant = new Map(authoritativeProposals.map((p) => [p.variantId, p]));

  const priceResult = await pushShopifyVariantPricesPartialSafe(
    shop,
    accessToken,
    authoritativeProposals.map((p) => ({
      productId: p.productId,
      variantId: p.variantId,
      price: p.nextPrice,
      compareAtPrice: p.nextCompareAtPrice,
    })),
    shopCurrency,
  );

  if (priceResult.error) {
    if (priceResult.succeeded.length > 0) {
      const partialSnapshots = priceResult.succeeded
        .map((u) => proposalByVariant.get(u.variantId))
        .filter((p): p is RepriceProposalItem => Boolean(p))
        .map((p) => toSnapshot(p, false));
      await store.saveJob(
        {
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
        },
        plan,
      );
      await store.recordVariantPrices(
        shop,
        priceResult.succeeded.map((u) => ({ variantId: u.variantId, price: u.price })),
        plan,
      );
    } else {
      await store.deleteJob(shop, jobId);
    }
    throw priceResult.error;
  }

  const costMutatedIds = new Set<string>();
  if (updateUnitCost) {
    const costChanges = authoritativeProposals
      .filter((p) => p.inventoryItemId && Math.abs(p.nextUnitCost - p.priorUnitCost) > 0.001)
      .map((p) => ({
        variantId: p.variantId,
        inventoryItemId: p.inventoryItemId,
        cost: p.nextUnitCost,
      }));
    const costResult = await pushShopifyInventoryCostsBounded(
      shop,
      accessToken,
      costChanges,
      shopCurrency,
    );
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
        snapshots: authoritativeProposals.map((p) => toSnapshot(p, costMutatedIds.has(p.variantId))),
      };
      await store.saveJob(partialJob, plan);
      await store.recordVariantPrices(
        shop,
        authoritativeProposals.map((p) => ({ variantId: p.variantId, price: p.nextPrice })),
        plan,
      );
      throw costResult.error;
    }
  }

  const priceChanged = authoritativeProposals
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
    snapshots: authoritativeProposals.map((p) => toSnapshot(p, costMutatedIds.has(p.variantId))),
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
        ...(s.priorUnitCostCurrency !== undefined
          ? { unitCostCurrency: s.priorUnitCostCurrency }
          : {}),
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
  const shopCurrency = session.currencyCode || 'USD';
  const allChangedCostIds = job.snapshots
    .filter((s) => s.inventoryItemId && Math.abs(s.priorUnitCost - s.nextUnitCost) > 0.001)
    .map((s) => s.variantId);
  const priceTargetSet = job.pendingPriceVariantIds
    ? new Set(job.pendingPriceVariantIds)
    : null;
  const priceTargets = priceTargetSet
    ? job.snapshots.filter((s) => priceTargetSet.has(s.variantId))
    : job.snapshots;

  if (priceTargets.length > 0) {
    const priceRestore = await pushShopifyVariantPricesPartialSafe(
      shop,
      accessToken,
      priceTargets.map((s) => ({
        productId: s.productId,
        variantId: s.variantId,
        price: s.priorPrice,
        compareAtPrice: s.priorCompareAtPrice,
      })),
      shopCurrency,
    );
    if (priceRestore.succeeded.length > 0) {
      await store.recordVariantPrices(
        shop,
        priceRestore.succeeded.map((u) => ({ variantId: u.variantId, price: u.price })),
        plan,
      );
    }

    if (priceRestore.error) {
      const restoredIds = new Set(priceRestore.succeeded.map((u) => u.variantId));
      const remainingPriceIds = priceTargets
        .map((s) => s.variantId)
        .filter((id) => !restoredIds.has(id));
      if (restoredIds.size > 0 || !job.pendingPriceVariantIds) {
        await store.saveJob(
          {
            ...job,
            status: 'partial',
            errorMessage: `Rollback partially restored ${job.snapshots.length - remainingPriceIds.length}/${job.snapshots.length} variant prices: ${priceRestore.error.message}`,
            pendingPriceVariantIds: remainingPriceIds,
            pendingCostVariantIds: job.pendingCostVariantIds ?? allChangedCostIds,
          },
          plan,
        );
      }
      throw priceRestore.error;
    }
  }

  const costTargetSet = job.pendingCostVariantIds
    ? new Set(job.pendingCostVariantIds)
    : new Set(allChangedCostIds);
  const costRestores = job.snapshots
    .filter((s) => s.inventoryItemId && costTargetSet.has(s.variantId))
    .map((s) => ({
      variantId: s.variantId,
      inventoryItemId: s.inventoryItemId,
      cost: s.priorUnitCost,
    }));
  if (costRestores.length > 0) {
    const costRes = await pushShopifyInventoryCostsBounded(
      shop,
      accessToken,
      costRestores,
      shopCurrency,
    );
    if (costRes.error) {
      const restoredCostIds = new Set(costRes.succeeded.map((u) => u.variantId));
      const remainingCostIds = costRestores
        .map((c) => c.variantId)
        .filter((id) => !restoredCostIds.has(id));
      await store.saveJob(
        {
          ...job,
          status: 'partial',
          errorMessage: `Prices restored, but inventory cost rollback failed for ${remainingCostIds.length} variants: ${costRes.error.message}`,
          pendingPriceVariantIds: [],
          pendingCostVariantIds: remainingCostIds,
        },
        plan,
      );
      throw new Error(`Prices restored, but inventory cost rollback failed: ${costRes.error.message}`);
    }
  }

  const {
    pendingPriceVariantIds: _dropPriceIds,
    pendingCostVariantIds: _dropCostIds,
    errorMessage: _dropErr,
    ...cleanJob
  } = job;
  const updated: RepriceJob = {
    ...cleanJob,
    status: 'reverted',
    revertedAt: new Date().toISOString(),
  };
  await store.saveJob(updated, plan);
  return updated;
}

const SCHEDULER_SHOP_CONCURRENCY = 4;

/**
 * Isolated per-store scheduler tick: every shop and rule check executes inside
 * its own try/catch with bounded concurrency so one failing or slow shop never stalls others.
 */
export async function runSchedulerTick(store: Store): Promise<{
  checkedShops: number;
  repricedShops: number;
  errors: Array<{ shop: string; message: string }>;
}> {
  const errors: Array<{ shop: string; message: string }> = [];
  const pendingDeletions = await store.listPendingDeletions();
  for (const pendingShop of pendingDeletions) {
    try {
      await store.deleteShopData(pendingShop);
    } catch (delErr) {
      errors.push({
        shop: pendingShop,
        message: `Pending shop deletion retry failed: ${
          delErr instanceof Error ? delErr.message : String(delErr)
        }`,
      });
    }
  }
  const shops = await store.listShops();
  let repricedShops = 0;
  let cursor = 0;

  async function processShop(session: (typeof shops)[number]): Promise<void> {
    const normalized = normalizePlan(session.plan);
    const limits = PLAN_LIMITS[normalized];
    if (normalized === 'free' || !limits.allowAutoReprice) return;

    const locked = await store.acquireSchedulerLock(session.shop, 360_000);
    if (!locked) return;

    try {
      const allEnabledRules = (await store.listRules(session.shop)).filter((r) => r.enabled);
      if (!allEnabledRules.some((r) => r.autoApply)) return;

      const accessToken = await getValidAccessToken(store, session.shop);
      const { variants, shopCurrency } = await fetchShopifyCatalog(session.shop, accessToken);
      if (shopCurrency && session.currencyCode !== shopCurrency) {
        await store
          .upsertShop({ ...session, currencyCode: shopCurrency, updatedAt: new Date().toISOString() })
          .catch(() => {});
      }
      const [fx, lowestMap] = await Promise.all([
        getFxRates(shopCurrency),
        store.recordVariantPrices(
          session.shop,
          variants.map((v) => ({ variantId: v.variantId, price: v.price })),
          session.plan,
        ),
      ]);
      const tol = currencyDecimals(shopCurrency) === 0 ? 0.5 : 0.005;

      const proposals: RepriceProposalItem[] = [];
      for (const rawVariant of variants) {
        try {
          const tracked = lowestMap.get(rawVariant.variantId);
          const variant: CatalogVariant = {
            ...rawVariant,
            lowestPrice30d: tracked ? Math.min(tracked.price, rawVariant.price) : rawVariant.price,
            lowestPrice30dObservedAt: tracked?.observedAt ?? new Date().toISOString(),
          };
          const ev = evaluateVariantMargin(variant, allEnabledRules, fx);
          if (!ev.appliedRuleId) continue;
          const matchedRule = allEnabledRules.find((r) => r.id === ev.appliedRuleId);
          if (!matchedRule?.autoApply) continue;
          const unitCostCurrency = variant.unitCostCurrency
            ? variant.unitCostCurrency.trim().toUpperCase()
            : null;
          const costAlreadyInShopCurrency = Boolean(
            unitCostCurrency && unitCostCurrency === shopCurrency.toUpperCase(),
          );
          const effectiveCostCurrency = costAlreadyInShopCurrency
            ? shopCurrency.toUpperCase()
            : (unitCostCurrency || matchedRule.supplierCurrency.toUpperCase());
          const effectiveOverride =
            unitCostCurrency && unitCostCurrency !== matchedRule.supplierCurrency.toUpperCase()
              ? null
              : matchedRule.fxRateOverride;
          const hasValidOverride =
            effectiveOverride !== null && Number.isFinite(effectiveOverride) && effectiveOverride > 0;
          if (
            ev.fxUnavailable ||
            (!costAlreadyInShopCurrency &&
              ((fx.unreliable && !hasValidOverride) ||
                !hasFxRate(effectiveCostCurrency, fx, effectiveOverride)))
          ) {
            errors.push({
              shop: session.shop,
              message: `Skipped ${variant.sku || variant.variantId}: FX rate unavailable for ${effectiveCostCurrency} -> ${shopCurrency}.`,
            });
            continue;
          }

          const nextPrice = ev.recommendedPrice ?? variant.price;
          let nextCompareAtPrice: number | null = ev.omnibusViolation
            ? ev.omnibusSafeCompareAt
            : variant.compareAtPrice;
          if (nextCompareAtPrice !== null && nextCompareAtPrice <= nextPrice + tol) {
            nextCompareAtPrice = null;
          }

          const priceChanged = ev.recommendedPrice !== null;
          const compareAtChanged = nextCompareAtPrice !== variant.compareAtPrice;
          if (!priceChanged && !compareAtChanged) continue;

          proposals.push({
            productId: variant.productId,
            variantId: variant.variantId,
            inventoryItemId: variant.inventoryItemId,
            sku: variant.sku,
            productTitle: variant.productTitle,
            variantTitle: variant.variantTitle,
            priorPrice: variant.price,
            nextPrice,
            priorCompareAtPrice: variant.compareAtPrice,
            nextCompareAtPrice,
            priorUnitCost: variant.unitCost,
            nextUnitCost: variant.unitCost,
            priorMarginPct: ev.netMarginPct,
            nextMarginPct: computeNetMarginPct(
              nextPrice,
              ev.landedCost,
              matchedRule.paymentFeePct,
              matchedRule.paymentFeeFixed,
            ),
            landedCost: ev.landedCost,
          });
        } catch (ruleErr) {
          errors.push({
            shop: session.shop,
            message: `Variant ${rawVariant.sku || rawVariant.variantId}: ${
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
    } finally {
      await store.releaseSchedulerLock(session.shop);
    }
  }

  async function worker(): Promise<void> {
    while (cursor < shops.length) {
      const idx = cursor++;
      await processShop(shops[idx]);
    }
  }

  const workerCount = Math.min(SCHEDULER_SHOP_CONCURRENCY, Math.max(1, shops.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return { checkedShops: shops.length, repricedShops, errors };
}
