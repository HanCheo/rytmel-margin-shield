import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MarketsPanel } from './components/MarketsPanel';
import {
  PolarisCheckbox,
  PolarisCombobox,
  PolarisModal,
  PolarisMultiCombobox,
  PolarisNumberField,
  PolarisSearchField,
  ProductThumbnail,
} from './components/PolarisPrimitives';
import { RulesPanel } from './components/RulesPanel';
import { SupplierCsvPanel } from './components/SupplierCsvPanel';
import {
  applyReprice,
  deleteRule,
  fetchAudit,
  fetchJobs,
  fetchPlans,
  getInitialStaticDemoBootstrap,
  IS_STATIC_DEMO,
  previewSupplierCsv,
  resetDemoState,
  revertJob,
  saveRule,
  subscribePlan,
  syncBilling,
} from './lib/apiClient';
import {
  currencySymbol,
  detectInitialLang,
  formatCurrencyAmount,
  formatPct,
  formatWholeCurrency,
  persistLang,
  t,
  type I18nKey,
  type Lang,
} from './lib/i18n';
import {
  computeOmnibusCompliance,
  currencyDecimals,
  defaultPaymentFeeFixed,
  roundCurrency,
  roundMoney,
} from './lib/landedCost';
import type {
  AuditResponse,
  BillingInterval,
  BillingTier,
  CostRule,
  MarginEvaluation,
  MarginStatus,
  PlanLimits,
  RepriceJob,
  RepriceProposalItem,
  ShockParams,
} from './types';

type TabKey = 'audit' | 'rules' | 'supplier' | 'markets' | 'history' | 'billing';

const INITIAL_SHOCK: ShockParams = {
  costChangePct: 0,
  extraDutyPct: 0,
  fxShockPct: 0,
  extraFreightFixed: 0,
  fxBufferPct: 0,
};

const SHOCK_PRESETS: Array<{ id: string; labelKey: I18nKey; shock: ShockParams }> = [
  { id: 'baseline', labelKey: 'preset_baseline', shock: INITIAL_SHOCK },
  {
    id: 'china_tariff',
    labelKey: 'preset_china',
    shock: { costChangePct: 0, extraDutyPct: 25, fxShockPct: 0, extraFreightFixed: 0, fxBufferPct: 0 },
  },
  {
    id: 'eur_fx',
    labelKey: 'preset_fx',
    shock: { costChangePct: 0, extraDutyPct: 0, fxShockPct: 8, extraFreightFixed: 0, fxBufferPct: 3 },
  },
  {
    id: 'supplier_freight',
    labelKey: 'preset_supplier',
    shock: { costChangePct: 12, extraDutyPct: 0, fxShockPct: 0, extraFreightFixed: 4, fxBufferPct: 0 },
  },
];

const NAV_TABS: Array<{ key: TabKey; labelKey: I18nKey }> = [
  { key: 'audit', labelKey: 'tab_audit' },
  { key: 'rules', labelKey: 'tab_rules' },
  { key: 'supplier', labelKey: 'tab_supplier' },
  { key: 'markets', labelKey: 'tab_markets' },
  { key: 'history', labelKey: 'tab_history' },
  { key: 'billing', labelKey: 'tab_billing' },
];

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];

function detectEmbeddedAdmin(): boolean {
  if (IS_STATIC_DEMO || typeof window === 'undefined') return false;
  try {
    return Boolean(window.shopify?.idToken) || window.top !== window.self;
  } catch {
    return true;
  }
}

function getInitialTab(): TabKey {
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'audit' ||
    param === 'rules' ||
    param === 'supplier' ||
    param === 'markets' ||
    param === 'history' ||
    param === 'billing'
  ) {
    return param;
  }
  return 'audit';
}

function sameShock(a: ShockParams, b: ShockParams): boolean {
  return (
    Math.abs(a.costChangePct - b.costChangePct) < 0.001 &&
    Math.abs(a.extraDutyPct - b.extraDutyPct) < 0.001 &&
    Math.abs(a.fxShockPct - b.fxShockPct) < 0.001 &&
    Math.abs(a.extraFreightFixed - b.extraFreightFixed) < 0.001 &&
    Math.abs(a.fxBufferPct - b.fxBufferPct) < 0.001
  );
}

function statusText(lang: Lang, status: MarginStatus): string {
  if (status === 'loss') return t(lang, 'status_loss');
  if (status === 'below_floor') return t(lang, 'status_below_floor');
  return t(lang, 'status_healthy');
}

function statusTone(status: MarginStatus): 'critical' | 'warning' | 'success' {
  if (status === 'loss') return 'critical';
  if (status === 'below_floor') return 'warning';
  return 'success';
}

function jobStatusText(lang: Lang, status: RepriceJob['status']): string {
  if (status === 'applied') return t(lang, 'status_applied');
  if (status === 'partial') return t(lang, 'status_partial');
  return t(lang, 'status_reverted');
}

function jobStatusTone(status: RepriceJob['status']): 'success' | 'warning' | 'neutral' {
  if (status === 'applied') return 'success';
  if (status === 'partial') return 'warning';
  return 'neutral';
}

export function App() {
  const isEmbedded = useMemo(detectEmbeddedAdmin, []);
  const initialDemo = useMemo(() => getInitialStaticDemoBootstrap(INITIAL_SHOCK), []);

  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const [tab, setTab] = useState<TabKey>(getInitialTab);
  const [audit, setAudit] = useState<AuditResponse | null>(() => initialDemo?.audit ?? null);
  const [jobs, setJobs] = useState<RepriceJob[]>(() => initialDemo?.jobs ?? []);
  const [plans, setPlans] = useState<PlanLimits[]>(() => initialDemo?.plans ?? []);
  const [shock, setShock] = useState<ShockParams>(INITIAL_SHOCK);
  const [statusFilter, setStatusFilter] = useState<'all' | MarginStatus | 'omnibus'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [collectionFilters, setCollectionFilters] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () =>
      new Set(
        (initialDemo?.audit.evaluations ?? [])
          .filter((e) => e.recommendedPrice !== null)
          .map((e) => e.variant.variantId),
      ),
  );
  const [clampOmnibusIds, setClampOmnibusIds] = useState<Set<string>>(new Set());
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('EVERY_30_DAYS');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'good' | 'loss'; text: string } | null>(null);

  const showNotice = useCallback((kind: 'good' | 'loss', text: string) => {
    if (typeof window !== 'undefined' && window.shopify?.toast?.show) {
      window.shopify.toast.show(text, { isError: kind === 'loss', duration: 5000 });
      return;
    }
    setNotice({ kind, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const shopCurrency = (audit?.fx.base || 'USD').toUpperCase();
  const shopDecimals = currencyDecimals(shopCurrency);
  const fmtMoney = useCallback(
    (v: number | null) => formatCurrencyAmount(v, shopCurrency),
    [shopCurrency],
  );
  const fmtWhole = useCallback(
    (v: number) => formatWholeCurrency(v, shopCurrency),
    [shopCurrency],
  );

  const selectionInitializedRef = useRef(Boolean(initialDemo));
  const auditReqSeqRef = useRef(0);
  const langRef = useRef(lang);
  langRef.current = lang;
  const [pinnedOrder, setPinnedOrder] = useState<string[] | null>(() =>
    initialDemo
      ? [...initialDemo.audit.evaluations]
          .sort(
            (a, b) =>
              b.monthlyBleed - a.monthlyBleed ||
              b.omnibusExcessDelta - a.omnibusExcessDelta ||
              a.netMarginPct - b.netMarginPct,
          )
          .map((e) => e.variant.variantId)
      : null,
  );

  const reconcileSelection = useCallback(
    (evaluations: MarginEvaluation[], seedViolators: boolean) => {
      if (seedViolators || !selectionInitializedRef.current) {
        selectionInitializedRef.current = true;
        const violators = evaluations
          .filter((e) => e.recommendedPrice !== null)
          .map((e) => e.variant.variantId);
        setSelectedIds(new Set(violators));
        return;
      }
      const validIds = new Set(evaluations.map((e) => e.variant.variantId));
      setSelectedIds((prev) => {
        const next = new Set<string>();
        for (const id of prev) {
          if (validIds.has(id)) next.add(id);
        }
        return next;
      });
    },
    [],
  );

  const loadAll = useCallback(
    async (nextShock: ShockParams, seedViolators = false, silent = false) => {
      const seq = ++auditReqSeqRef.current;
      if (!silent) setBusy(true);
      try {
        const [auditData, jobsData, plansData] = await Promise.all([
          fetchAudit(nextShock),
          fetchJobs(),
          fetchPlans(),
        ]);
        if (seq !== auditReqSeqRef.current) return;
        if (!silent) {
          setPinnedOrder(null);
        }
        setAudit(auditData);
        setJobs(jobsData);
        setPlans(plansData);
        reconcileSelection(auditData.evaluations, seedViolators);
      } catch (err) {
        if (seq !== auditReqSeqRef.current) return;
        showNotice(
          'loss',
          err instanceof Error ? err.message : t(langRef.current, 'err_load_audit'),
        );
      } finally {
        if (!silent && seq === auditReqSeqRef.current) setBusy(false);
      }
    },
    [reconcileSelection, showNotice],
  );

  const loadAuditOnly = useCallback(
    async (nextShock: ShockParams) => {
      const seq = ++auditReqSeqRef.current;
      setBusy(true);
      try {
        const auditData = await fetchAudit(nextShock);
        if (seq !== auditReqSeqRef.current) return;
        setPinnedOrder(null);
        setAudit(auditData);
        reconcileSelection(auditData.evaluations, false);
      } catch (err) {
        if (seq !== auditReqSeqRef.current) return;
        showNotice(
          'loss',
          err instanceof Error ? err.message : t(langRef.current, 'err_load_audit'),
        );
      } finally {
        if (seq === auditReqSeqRef.current) setBusy(false);
      }
    },
    [reconcileSelection, showNotice],
  );

  useEffect(() => {
    persistLang(lang);
  }, [lang]);

  const billingSyncedRef = useRef(false);
  const initialShockSkippedRef = useRef(false);

  useEffect(() => {
    async function init() {
      if (!IS_STATIC_DEMO && !billingSyncedRef.current) {
        billingSyncedRef.current = true;
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.get('billing') === 'confirmed') {
            url.searchParams.delete('billing');
            window.history.replaceState(null, '', url.toString());
            const synced = await syncBilling();
            showNotice(
              'good',
              t(detectInitialLang(), 'notice_billing_synced', {
                plan: synced.limits.name,
              }),
            );
          }
        } catch (err) {
          showNotice(
            'loss',
            err instanceof Error ? err.message : t(langRef.current, 'err_sync_billing'),
          );
        }
      }
      await loadAll(INITIAL_SHOCK, !initialDemo, Boolean(initialDemo));
    }
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!initialShockSkippedRef.current) {
      initialShockSkippedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void loadAuditOnly(shock);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [shock, loadAuditOnly]);

  const ruleById = useMemo(
    () => new Map((audit?.rules ?? []).map((r) => [r.id, r])),
    [audit?.rules],
  );

  const computeEffectiveMetrics = useCallback(
    (ev: MarginEvaluation) => {
      const overrideVal = priceOverrides[ev.variant.variantId];
      const hasOverride =
        typeof overrideVal === 'number' && Number.isFinite(overrideVal) && overrideVal > 0;
      const effectivePrice = hasOverride ? overrideVal : ev.recommendedPrice;
      const rule = ev.appliedRuleId ? ruleById.get(ev.appliedRuleId) : null;
      const feePct = rule?.paymentFeePct ?? 2.9;
      const feeFixed = rule?.paymentFeeFixed ?? defaultPaymentFeeFixed(shopCurrency);

      if (effectivePrice === null) {
        return {
          hasOverride: false,
          effectivePrice: null,
          effectiveMarginPct: ev.netMarginPct,
          effectiveDelta: null,
          belowFloor: false,
          projectedMonthlyGain: 0,
        };
      }

      const nextNetRev = effectivePrice * (1 - feePct / 100) - feeFixed;
      const effectiveMarginPct = roundMoney(((nextNetRev - ev.landedCost) / effectivePrice) * 100);
      const effectiveDelta = roundCurrency(effectivePrice - ev.variant.price, shopDecimals);
      const belowFloor = effectiveMarginPct + 0.005 < ev.targetFloorPct;
      const currentUnitProfit = ev.netRevenue - ev.landedCost;
      const nextUnitProfit = nextNetRev - ev.landedCost;
      const projectedMonthlyGain = roundCurrency(
        Math.max(0, (nextUnitProfit - currentUnitProfit) * ev.monthlyUnits),
        shopDecimals,
      );

      return {
        hasOverride,
        effectivePrice,
        effectiveMarginPct,
        effectiveDelta,
        belowFloor,
        projectedMonthlyGain,
      };
    },
    [priceOverrides, ruleById, shopCurrency, shopDecimals],
  );

  const vendors = useMemo(() => {
    if (!audit) return [];
    return Array.from(
      new Set(audit.evaluations.map((e) => e.variant.vendor.trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
  }, [audit]);

  const vendorOptions = useMemo(
    () => [
      { value: '', label: t(lang, 'all_vendors') },
      ...vendors.map((v) => ({ value: v, label: v })),
    ],
    [lang, vendors],
  );

  const collectionOptions = useMemo(() => {
    if (!audit) return [];
    const set = new Set<string>();
    for (const e of audit.evaluations) {
      for (const col of e.variant.collections ?? []) {
        const trimmed = col.trim();
        if (trimmed) set.add(trimmed);
      }
    }
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b))
      .map((c) => ({ value: c, label: c }));
  }, [audit]);

  const scopedEvaluations = useMemo(() => {
    if (!audit) return [];
    const q = searchQuery.trim().toLowerCase();
    const selectedCollectionSet =
      collectionFilters.length > 0 ? new Set(collectionFilters) : null;
    return audit.evaluations.filter((e) => {
      if (vendorFilter && e.variant.vendor.trim() !== vendorFilter) return false;
      if (selectedCollectionSet) {
        const cols = e.variant.collections ?? [];
        if (!cols.some((c) => selectedCollectionSet.has(c))) return false;
      }
      if (q) {
        const haystack =
          `${e.variant.sku} ${e.variant.productTitle} ${e.variant.vendor} ${e.variant.productType} ${(e.variant.collections ?? []).join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [audit, searchQuery, vendorFilter, collectionFilters]);

  const scopedSummary = useMemo(() => {
    let lossSkus = 0;
    let belowFloorSkus = 0;
    let healthySkus = 0;
    let mathImpossibleSkus = 0;
    let omnibusViolations = 0;
    let monthlyBleed = 0;
    let protectedMonthlyProfit = 0;
    for (const e of scopedEvaluations) {
      if (e.status === 'loss') lossSkus++;
      else if (e.status === 'below_floor') belowFloorSkus++;
      else healthySkus++;
      if (e.mathImpossible) mathImpossibleSkus++;
      if (e.omnibusViolation) omnibusViolations++;
      monthlyBleed += e.monthlyBleed;
      protectedMonthlyProfit += e.projectedMonthlyProfitGain;
    }
    return {
      all: scopedEvaluations.length,
      lossSkus,
      belowFloorSkus,
      healthySkus,
      mathImpossibleSkus,
      omnibusViolations,
      monthlyBleed: roundCurrency(monthlyBleed, shopDecimals),
      protectedMonthlyProfit: roundCurrency(protectedMonthlyProfit, shopDecimals),
    };
  }, [scopedEvaluations, shopDecimals]);

  const filteredEvaluations = useMemo(() => {
    const list =
      statusFilter === 'all'
        ? scopedEvaluations
        : statusFilter === 'omnibus'
          ? scopedEvaluations.filter((e) => e.omnibusViolation)
          : scopedEvaluations.filter((e) => e.status === statusFilter);
    if (pinnedOrder) {
      const rank = new Map(pinnedOrder.map((id, idx) => [id, idx]));
      return [...list].sort((a, b) => {
        const ra = rank.get(a.variant.variantId);
        const rb = rank.get(b.variant.variantId);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return (
          b.monthlyBleed - a.monthlyBleed ||
          b.omnibusExcessDelta - a.omnibusExcessDelta ||
          a.netMarginPct - b.netMarginPct
        );
      });
    }
    return [...list].sort(
      (a, b) =>
        b.monthlyBleed - a.monthlyBleed ||
        b.omnibusExcessDelta - a.omnibusExcessDelta ||
        a.netMarginPct - b.netMarginPct,
    );
  }, [scopedEvaluations, statusFilter, pinnedOrder]);

  const visibleActionableIds = useMemo(
    () =>
      filteredEvaluations
        .filter((e) => {
          const metrics = computeEffectiveMetrics(e);
          const isClamped = e.omnibusViolation && clampOmnibusIds.has(e.variant.variantId);
          return metrics.effectivePrice !== null || isClamped;
        })
        .map((e) => e.variant.variantId),
    [filteredEvaluations, computeEffectiveMetrics, clampOmnibusIds],
  );

  const selectedProposals = useMemo<
    Array<
      RepriceProposalItem & {
        isCustom: boolean;
        belowFloor: boolean;
        targetFloorPct: number;
        omnibusClamped: boolean;
      }
    >
  >(() => {
    if (!audit) return [];
    const tol = shopDecimals === 0 ? 0.5 : 0.005;
    const items: Array<
      RepriceProposalItem & {
        isCustom: boolean;
        belowFloor: boolean;
        targetFloorPct: number;
        omnibusClamped: boolean;
      }
    > = [];
    for (const e of scopedEvaluations) {
      if (!selectedIds.has(e.variant.variantId)) continue;
      const metrics = computeEffectiveMetrics(e);
      const isClamped = e.omnibusViolation && clampOmnibusIds.has(e.variant.variantId);
      if (metrics.effectivePrice === null && !isClamped) continue;
      const nextPrice = metrics.effectivePrice ?? e.variant.price;
      const rawCompareAt = isClamped
        ? computeOmnibusCompliance(
            e.variant.price,
            e.variant.compareAtPrice,
            e.lowestPrice30d,
            nextPrice,
          ).omnibusSafeCompareAt
        : e.variant.compareAtPrice;
      const nextCompareAtPrice =
        rawCompareAt !== null && rawCompareAt <= nextPrice + tol ? null : rawCompareAt;
      items.push({
        productId: e.variant.productId,
        variantId: e.variant.variantId,
        inventoryItemId: e.variant.inventoryItemId,
        sku: e.variant.sku,
        productTitle: e.variant.productTitle,
        variantTitle: e.variant.variantTitle,
        priorPrice: e.variant.price,
        nextPrice,
        priorCompareAtPrice: e.variant.compareAtPrice,
        nextCompareAtPrice,
        priorUnitCost: e.variant.unitCost,
        nextUnitCost: e.baseUnitCost,
        priorMarginPct: e.netMarginPct,
        nextMarginPct: metrics.effectiveMarginPct,
        landedCost: e.landedCost,
        isCustom: metrics.hasOverride,
        belowFloor: metrics.belowFloor,
        targetFloorPct: e.targetFloorPct,
        omnibusClamped: isClamped,
      });
    }
    return items;
  }, [audit, scopedEvaluations, selectedIds, clampOmnibusIds, computeEffectiveMetrics, shopDecimals]);

  function handleOverrideChange(variantId: string, rawValue: string) {
    setPriceDrafts((prev) => ({ ...prev, [variantId]: rawValue }));
    const parsed = Number(rawValue);
    if (rawValue.trim() === '' || !Number.isFinite(parsed) || parsed <= 0) {
      setPriceOverrides((prev) => {
        if (!(variantId in prev)) return prev;
        const next = { ...prev };
        delete next[variantId];
        return next;
      });
      return;
    }
    setPriceOverrides((prev) => ({
      ...prev,
      [variantId]: roundCurrency(parsed, shopDecimals),
    }));
    setSelectedIds((prev) => {
      if (prev.has(variantId)) return prev;
      const next = new Set(prev);
      next.add(variantId);
      return next;
    });
  }

  function handleOverrideBlur(variantId: string, recommendedPrice: number | null) {
    const val = priceOverrides[variantId];
    if (val === undefined || (recommendedPrice !== null && Math.abs(val - recommendedPrice) < 0.001)) {
      resetOverride(variantId);
      return;
    }
    setPriceDrafts((prev) => ({ ...prev, [variantId]: val.toFixed(shopDecimals) }));
  }

  function resetOverride(variantId: string) {
    setPriceOverrides((prev) => {
      if (!(variantId in prev)) return prev;
      const next = { ...prev };
      delete next[variantId];
      return next;
    });
    setPriceDrafts((prev) => {
      if (!(variantId in prev)) return prev;
      const next = { ...prev };
      delete next[variantId];
      return next;
    });
  }

  function toggleVariant(variantId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.add(variantId);
      return next;
    });
  }

  const omnibusViolatorIds = useMemo(
    () =>
      scopedEvaluations
        .filter((e) => e.omnibusViolation)
        .map((e) => e.variant.variantId),
    [scopedEvaluations],
  );
  const allOmnibusClamped =
    omnibusViolatorIds.length > 0 &&
    omnibusViolatorIds.every((id) => clampOmnibusIds.has(id));

  function handleClampAllOmnibus() {
    if (omnibusViolatorIds.length === 0) return;
    if (allOmnibusClamped) {
      const omnibusOnlyIds = new Set(
        scopedEvaluations
          .filter(
            (e) =>
              e.omnibusViolation &&
              e.recommendedPrice === null &&
              !(e.variant.variantId in priceOverrides),
          )
          .map((e) => e.variant.variantId),
      );
      setClampOmnibusIds(new Set());
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of omnibusOnlyIds) next.delete(id);
        return next;
      });
      showNotice('good', t(lang, 'notice_omnibus_cleared'));
      return;
    }
    setClampOmnibusIds(new Set(omnibusViolatorIds));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of omnibusViolatorIds) next.add(id);
      return next;
    });
    showNotice('good', t(lang, 'notice_omnibus_queued', { count: omnibusViolatorIds.length }));
  }

  async function handleConfirmApply() {
    if (selectedProposals.length === 0) return;
    setBusy(true);
    try {
      const clampedCount = selectedProposals.filter((p) => p.omnibusClamped).length;
      const payloadProposals: RepriceProposalItem[] = selectedProposals.map(
        ({ isCustom: _c, belowFloor: _b, targetFloorPct: _f, omnibusClamped: _o, ...proposal }) =>
          proposal,
      );
      const job = await applyReprice({
        label:
          clampedCount > 0
            ? t(lang, 'job_label_reprice_omnibus', { count: payloadProposals.length })
            : t(lang, 'job_label_reprice', { count: payloadProposals.length }),
        source: 'manual',
        updateUnitCost: false,
        proposals: payloadProposals,
      });
      const appliedIds = new Set(payloadProposals.map((p) => p.variantId));
      setPriceOverrides((prev) => {
        const next = { ...prev };
        for (const id of appliedIds) delete next[id];
        return next;
      });
      setPriceDrafts((prev) => {
        const next = { ...prev };
        for (const id of appliedIds) delete next[id];
        return next;
      });
      setClampOmnibusIds((prev) => {
        const next = new Set(prev);
        for (const id of appliedIds) next.delete(id);
        return next;
      });
      setDryRunOpen(false);
      showNotice(
        'good',
        clampedCount > 0
          ? t(lang, 'notice_applied_clamped', {
              count: job.snapshots.length,
              clamped: clampedCount,
              jobId: job.id,
            })
          : t(lang, 'notice_applied', {
              count: job.snapshots.length,
              jobId: job.id,
            }),
      );
      await loadAll(shock);
    } catch (err) {
      showNotice('loss', err instanceof Error ? err.message : t(lang, 'err_apply_reprice'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRule(
    rule: Omit<CostRule, 'id' | 'shop' | 'updatedAt'> & { id?: string },
  ) {
    setBusy(true);
    try {
      await saveRule(rule);
      showNotice('good', t(lang, 'notice_rule_saved', { name: rule.name }));
      await loadAll(shock);
    } catch (err) {
      showNotice('loss', err instanceof Error ? err.message : t(lang, 'err_save_rule'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRule(ruleId: string) {
    setBusy(true);
    try {
      await deleteRule(ruleId);
      showNotice('good', t(lang, 'notice_rule_deleted'));
      await loadAll(shock);
    } catch (err) {
      showNotice('loss', err instanceof Error ? err.message : t(lang, 'err_delete_rule'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRevertJob(jobId: string) {
    setBusy(true);
    try {
      const job = await revertJob(jobId);
      if (job.status === 'reverted') {
        showNotice('good', t(lang, 'notice_rolled_back', { count: job.snapshots.length }));
      } else {
        showNotice('loss', job.errorMessage || t(lang, 'notice_rollback_partial'));
      }
      await loadAll(shock);
    } catch (err) {
      showNotice('loss', err instanceof Error ? err.message : t(lang, 'err_rollback'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubscribe(tier: BillingTier) {
    setBusy(true);
    try {
      const res = await subscribePlan(tier, billingInterval);
      if (res.confirmationUrl) {
        window.top?.location.assign(res.confirmationUrl);
        return;
      }
      const planName = plans.find((p) => p.key === (res.plan ?? tier))?.name ?? tier;
      const intervalLabel =
        (res.interval ?? billingInterval) === 'ANNUAL'
          ? t(lang, 'bill_annual')
          : t(lang, 'bill_monthly');
      showNotice(
        'good',
        res.message ||
          t(lang, 'notice_plan_switched', { plan: planName, interval: intervalLabel }),
      );
      await loadAll(shock);
    } catch (err) {
      showNotice('loss', err instanceof Error ? err.message : t(lang, 'err_billing'));
    } finally {
      setBusy(false);
    }
  }

  function handleResetDemo() {
    resetDemoState();
    setPriceOverrides({});
    setPriceDrafts({});
    setClampOmnibusIds(new Set());
    setSearchQuery('');
    setVendorFilter('');
    setCollectionFilters([]);
    setStatusFilter('all');
    setShock(INITIAL_SHOCK);
    void loadAll(INITIAL_SHOCK, true);
    showNotice('good', t(lang, 'notice_demo_reset'));
  }

  const pageHeading = useMemo(() => {
    if (tab === 'rules') return t(lang, 'tab_rules');
    if (tab === 'supplier') return t(lang, 'tab_supplier');
    if (tab === 'markets') return t(lang, 'tab_markets');
    if (tab === 'history') return t(lang, 'tab_history');
    if (tab === 'billing') return t(lang, 'tab_billing');
    return t(lang, 'tab_audit');
  }, [lang, tab]);

  const pageInlineSize = tab === 'rules' || tab === 'billing' ? 'base' : 'large';

  const activeVisibleCount = visibleActionableIds.filter((id) => selectedIds.has(id)).length;
  const allVisibleSelected =
    visibleActionableIds.length > 0 && activeVisibleCount === visibleActionableIds.length;
  const someVisibleSelected = activeVisibleCount > 0 && !allVisibleSelected;

  return (
    <>
      {isEmbedded && (
        <s-app-nav>
          {NAV_TABS.map((item, idx) => {
            const relProps: Record<string, string> = idx === 0 ? { rel: 'home' } : {};
            return (
              <s-link
                key={item.key}
                href={`?tab=${item.key}`}
                {...relProps}
                onClick={(e) => {
                  e.preventDefault();
                  setTab(item.key);
                }}
              >
                {t(lang, item.labelKey)}
              </s-link>
            );
          })}
        </s-app-nav>
      )}

      {!isEmbedded && (
        <nav className="demo-nav-bar" aria-label={t(lang, 'nav_views_aria')}>
          <div className="demo-nav-inner">
            <div className="demo-nav-left">
              <span className="demo-brand">
                <img src="./favicon.svg" alt="" width={22} height={22} />
                <span>Inkbevel Margin</span>
              </span>
              <div className="demo-nav-tabs">
                {NAV_TABS.map((item) => (
                  <s-button
                    key={item.key}
                    variant={tab === item.key ? 'secondary' : 'tertiary'}
                    onClick={() => setTab(item.key)}
                  >
                    {t(lang, item.labelKey)}
                  </s-button>
                ))}
              </div>
            </div>
            <div className="demo-nav-actions">
              <s-button
                variant="tertiary"
                accessibilityLabel={t(lang, 'aria_language')}
                onClick={() => setLang((prev) => (prev === 'en' ? 'ko' : 'en'))}
              >
                {lang === 'en' ? '한국어' : 'EN'}
              </s-button>
              {IS_STATIC_DEMO && (
                <>
                  <s-button variant="secondary" icon="reset" onClick={handleResetDemo}>
                    {t(lang, 'btn_reset_demo')}
                  </s-button>
                  <s-button variant="tertiary" icon="arrow-left" href={`../?lang=${lang}`}>
                    {t(lang, 'btn_free_audit')}
                  </s-button>
                </>
              )}
            </div>
          </div>
        </nav>
      )}

      <s-page heading={pageHeading} inlineSize={pageInlineSize}>
        {audit && (
          <s-badge slot="accessory" tone={audit.mode === 'live' ? 'success' : 'info'}>
            {audit.mode === 'live' ? t(lang, 'mode_live') : t(lang, 'mode_demo')} ·{' '}
            {audit.limits.name}
          </s-badge>
        )}

        {tab === 'audit' && (
          <>
            {omnibusViolatorIds.length > 0 && (
              <s-button
                slot="secondary-actions"
                variant="secondary"
                icon="shield-check-mark"
                disabled={busy || undefined}
                onClick={handleClampAllOmnibus}
              >
                {allOmnibusClamped
                  ? t(lang, 'btn_unclamp_omnibus', { count: omnibusViolatorIds.length })
                  : t(lang, 'btn_clamp_omnibus', { count: omnibusViolatorIds.length })}
              </s-button>
            )}
            <s-button
              slot="secondary-actions"
              variant="secondary"
              icon="refresh"
              disabled={busy || undefined}
              onClick={() => void loadAll(shock)}
            >
              {t(lang, 'btn_refresh')}
            </s-button>
            <s-button
              slot="primary-action"
              variant="primary"
              disabled={busy || selectedProposals.length === 0 || undefined}
              onClick={() => setDryRunOpen(true)}
            >
              {t(lang, 'btn_dry_run', { count: selectedProposals.length })}
            </s-button>
          </>
        )}

        {tab === 'audit' && (
          <div className="page-stack">
            <s-section padding="none" accessibilityLabel={t(lang, 'aria_kpi_summary')}>
              <div className="kpi-bar">
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_loss')}</span>
                  <span className="kpi-metric-value tone-critical">
                    {audit ? scopedSummary.lossSkus : '—'}
                  </span>
                  {audit && scopedSummary.mathImpossibleSkus > 0 && (
                    <span className="kpi-metric-sub">
                      {t(lang, 'kpi_impossible_sub', { count: scopedSummary.mathImpossibleSkus })}
                    </span>
                  )}
                </div>
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_below')}</span>
                  <span className="kpi-metric-value tone-warning">
                    {audit ? scopedSummary.belowFloorSkus : '—'}
                  </span>
                </div>
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_healthy')}</span>
                  <span className="kpi-metric-value tone-success">
                    {audit ? scopedSummary.healthySkus : '—'}
                  </span>
                </div>
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_omnibus')}</span>
                  <span
                    className={`kpi-metric-value ${
                      audit && scopedSummary.omnibusViolations > 0 ? 'tone-warning' : 'tone-success'
                    }`}
                  >
                    {audit ? scopedSummary.omnibusViolations : '—'}
                  </span>
                </div>
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_bleed')}</span>
                  <span className="kpi-metric-value tone-critical">
                    {audit ? `${fmtWhole(scopedSummary.monthlyBleed)}${t(lang, 'per_mo_suffix')}` : '—'}
                  </span>
                </div>
                <div className="kpi-metric">
                  <span className="kpi-metric-label">{t(lang, 'kpi_protected')}</span>
                  <span className="kpi-metric-value tone-success">
                    {audit
                      ? `+${fmtWhole(scopedSummary.protectedMonthlyProfit)}${t(lang, 'per_mo_suffix')}`
                      : '—'}
                  </span>
                </div>
              </div>
            </s-section>

            <s-section padding="base" accessibilityLabel={t(lang, 'aria_shock_simulator')}>
              <div className="sim-panel-inner">
                <div className="sim-presets-row" role="group" aria-label={t(lang, 'presets_label')}>
                  <span className="sim-presets-label">{t(lang, 'presets_label')}</span>
                  {SHOCK_PRESETS.map((preset) => {
                    const active = sameShock(shock, preset.shock);
                    return (
                      <s-button
                        key={preset.id}
                        variant={active ? 'primary' : 'secondary'}
                        onClick={() => setShock({ ...preset.shock })}
                      >
                        {t(lang, preset.labelKey, { sym: currencySymbol(shopCurrency) })}
                      </s-button>
                    );
                  })}
                </div>
                <div className="sim-inputs-grid">
                  <PolarisNumberField
                    id="sim-cost"
                    label={t(lang, 'sim_cost')}
                    step={1}
                    min={-80}
                    max={300}
                    value={String(shock.costChangePct)}
                    onChange={(v) =>
                      setShock((s) => ({ ...s, costChangePct: Number(v) || 0 }))
                    }
                  />
                  <PolarisNumberField
                    id="sim-duty"
                    label={t(lang, 'sim_duty')}
                    step={1}
                    min={0}
                    max={200}
                    value={String(shock.extraDutyPct)}
                    onChange={(v) =>
                      setShock((s) => ({ ...s, extraDutyPct: Number(v) || 0 }))
                    }
                  />
                  <PolarisNumberField
                    id="sim-fx"
                    label={t(lang, 'sim_fx')}
                    step={1}
                    min={-50}
                    max={100}
                    value={String(shock.fxShockPct)}
                    onChange={(v) =>
                      setShock((s) => ({ ...s, fxShockPct: Number(v) || 0 }))
                    }
                  />
                  <PolarisNumberField
                    id="sim-freight"
                    label={t(lang, 'sim_freight', { sym: currencySymbol(shopCurrency) })}
                    step={0.5}
                    min={0}
                    max={500}
                    value={String(shock.extraFreightFixed)}
                    onChange={(v) =>
                      setShock((s) => ({ ...s, extraFreightFixed: Number(v) || 0 }))
                    }
                  />
                  <PolarisNumberField
                    id="sim-fx-buf"
                    label={t(lang, 'sim_fx_buf')}
                    step={0.5}
                    min={0}
                    max={50}
                    value={String(shock.fxBufferPct)}
                    onChange={(v) =>
                      setShock((s) => ({ ...s, fxBufferPct: Number(v) || 0 }))
                    }
                  />
                </div>
              </div>
            </s-section>

            <s-section padding="none" accessibilityLabel={t(lang, 'aria_audit_queue')}>
              <s-table loading={!audit || undefined}>
                <div slot="filters" className="table-filters-bar">
                  <div className="table-filters-top">
                    <PolarisSearchField
                      id="audit-search"
                      label={t(lang, 'search_placeholder')}
                      placeholder={t(lang, 'search_placeholder')}
                      value={searchQuery}
                      onChange={setSearchQuery}
                    />
                    <PolarisCombobox
                      id="audit-vendor"
                      label={t(lang, 'aria_filter_vendor')}
                      labelAccessibilityVisibility="exclusive"
                      value={vendorFilter}
                      options={vendorOptions}
                      placeholder={t(lang, 'ph_search_vendor')}
                      emptyText={t(lang, 'combobox_no_matches')}
                      onChange={setVendorFilter}
                    />
                    <PolarisMultiCombobox
                      id="audit-collections"
                      label={t(lang, 'aria_filter_collections')}
                      labelAccessibilityVisibility="exclusive"
                      values={collectionFilters}
                      options={collectionOptions}
                      placeholder={t(lang, 'ph_search_collections')}
                      emptyText={t(lang, 'combobox_no_matches')}
                      selectedCountLabel={t(lang, 'aria_selected_count', {
                        count: collectionFilters.length,
                      })}
                      onChange={setCollectionFilters}
                    />
                  </div>
                  {collectionFilters.length > 0 && (
                    <div
                      className="polaris-combobox-chips"
                      role="list"
                      aria-label={t(lang, 'aria_filter_collections')}
                    >
                      {collectionFilters.map((col) => (
                        <span key={col} className="polaris-chip" role="listitem">
                          <span>{col}</span>
                          <button
                            type="button"
                            className="polaris-chip-remove"
                            aria-label={t(lang, 'aria_remove_collection', { name: col })}
                            onClick={() =>
                              setCollectionFilters((prev) => prev.filter((c) => c !== col))
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      <button
                        type="button"
                        className="polaris-chip-clear"
                        onClick={() => setCollectionFilters([])}
                      >
                        {t(lang, 'btn_clear_collections')}
                      </button>
                    </div>
                  )}
                  <div className="table-filters-bottom">
                    <div className="filter-pills-row">
                      <s-button
                        variant={statusFilter === 'all' ? 'primary' : 'secondary'}
                        onClick={() => setStatusFilter('all')}
                      >
                        {t(lang, 'pill_all', { count: scopedSummary.all })}
                      </s-button>
                      <s-button
                        variant={statusFilter === 'loss' ? 'primary' : 'secondary'}
                        onClick={() => setStatusFilter('loss')}
                      >
                        {t(lang, 'pill_loss', { count: scopedSummary.lossSkus })}
                      </s-button>
                      <s-button
                        variant={statusFilter === 'below_floor' ? 'primary' : 'secondary'}
                        onClick={() => setStatusFilter('below_floor')}
                      >
                        {t(lang, 'pill_below', { count: scopedSummary.belowFloorSkus })}
                      </s-button>
                      <s-button
                        variant={statusFilter === 'omnibus' ? 'primary' : 'secondary'}
                        onClick={() => setStatusFilter('omnibus')}
                      >
                        {t(lang, 'pill_omnibus', { count: scopedSummary.omnibusViolations })}
                      </s-button>
                      <s-button
                        variant={statusFilter === 'healthy' ? 'primary' : 'secondary'}
                        onClick={() => setStatusFilter('healthy')}
                      >
                        {t(lang, 'pill_healthy', { count: scopedSummary.healthySkus })}
                      </s-button>
                    </div>
                    <div className="filter-actions-row">
                      <s-button
                        variant="secondary"
                        disabled={visibleActionableIds.length === 0 || undefined}
                        onClick={() => setSelectedIds(new Set(visibleActionableIds))}
                      >
                        {searchQuery || vendorFilter || collectionFilters.length > 0 || statusFilter !== 'all'
                          ? t(lang, 'btn_select_filtered', { count: visibleActionableIds.length })
                          : t(lang, 'btn_select_all', { count: visibleActionableIds.length })}
                      </s-button>
                      <s-button variant="tertiary" onClick={() => setSelectedIds(new Set())}>
                        {t(lang, 'btn_clear_selection')}
                      </s-button>
                    </div>
                  </div>
                </div>

                <s-table-header-row>
                  <s-table-header>
                    <PolarisCheckbox
                      accessibilityLabel={t(lang, 'th_pick')}
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      disabled={visibleActionableIds.length === 0}
                      onChange={(checked) =>
                        setSelectedIds(checked ? new Set(visibleActionableIds) : new Set())
                      }
                    />
                  </s-table-header>
                  <s-table-header listSlot="primary">{t(lang, 'th_sku_product')}</s-table-header>
                  <s-table-header>{t(lang, 'th_rule')}</s-table-header>
                  <s-table-header format="currency">{t(lang, 'th_price')}</s-table-header>
                  <s-table-header format="currency">{t(lang, 'th_landed')}</s-table-header>
                  <s-table-header format="numeric">{t(lang, 'th_margin')}</s-table-header>
                  <s-table-header format="currency">{t(lang, 'th_safe')}</s-table-header>
                  <s-table-header format="currency">{t(lang, 'th_delta')}</s-table-header>
                  <s-table-header>{t(lang, 'th_status')}</s-table-header>
                </s-table-header-row>

                <s-table-body>
                  {!audit &&
                    SKELETON_ROWS.map((idx) => (
                      <s-table-row key={`skel-${idx}`}>
                        <s-table-cell>
                          <span className="skel-block" />
                        </s-table-cell>
                        <s-table-cell>
                          <div className="sku-cell">
                            <span className="skel-block skel-thumb" />
                            <div className="sku-identity">
                              <span className="skel-block skel-line-md" />
                              <span className="skel-block skel-line-sm" />
                            </div>
                          </div>
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-sm" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                        <s-table-cell>
                          <span className="skel-block skel-line-num" />
                        </s-table-cell>
                      </s-table-row>
                    ))}

                  {audit &&
                    filteredEvaluations.map((ev) => {
                      const metrics = computeEffectiveMetrics(ev);
                      const isClamped =
                        ev.omnibusViolation && clampOmnibusIds.has(ev.variant.variantId);
                      const canApply = metrics.effectivePrice !== null || isClamped;
                      const marginClass =
                        ev.status === 'loss'
                          ? 'tone-critical'
                          : ev.status === 'below_floor'
                            ? 'tone-warning'
                            : 'tone-success';
                      const draftValue =
                        priceDrafts[ev.variant.variantId] ??
                        (metrics.effectivePrice !== null
                          ? metrics.effectivePrice.toFixed(shopDecimals)
                          : '');
                      const deltaText =
                        metrics.effectiveDelta === null
                          ? '—'
                          : metrics.effectiveDelta >= 0
                            ? `+${fmtMoney(metrics.effectiveDelta)}`
                            : `-${fmtMoney(Math.abs(metrics.effectiveDelta))}`;
                      const clampedCompareAt = isClamped
                        ? computeOmnibusCompliance(
                            ev.variant.price,
                            ev.variant.compareAtPrice,
                            ev.lowestPrice30d,
                            metrics.effectivePrice ?? ev.variant.price,
                          ).omnibusSafeCompareAt
                        : null;

                      return (
                        <s-table-row key={ev.variant.variantId}>
                          <s-table-cell>
                            <PolarisCheckbox
                              accessibilityLabel={t(lang, 'aria_select_sku', {
                                sku: ev.variant.sku,
                              })}
                              disabled={!canApply}
                              checked={canApply && selectedIds.has(ev.variant.variantId)}
                              onChange={() => toggleVariant(ev.variant.variantId)}
                            />
                          </s-table-cell>
                          <s-table-cell>
                            <div className="sku-cell">
                              <ProductThumbnail
                                src={ev.variant.imageUrl}
                                alt={ev.variant.productTitle}
                              />
                              <div className="sku-identity">
                                <span className="sku-primary">
                                  <span className="tabular">{ev.variant.sku}</span> ·{' '}
                                  {ev.variant.productTitle}
                                </span>
                                <span className="sku-secondary">
                                  {ev.variant.vendor} · {ev.variant.productType} ·{' '}
                                  {t(lang, 'cost_meta')}{' '}
                                  {formatCurrencyAmount(ev.baseUnitCost, ev.supplierCurrency)}{' '}
                                  {ev.supplierCurrency}
                                </span>
                              </div>
                            </div>
                          </s-table-cell>
                          <s-table-cell>
                            <div className="cell-stack">
                              <span className="cell-primary">{ev.appliedRuleName}</span>
                              <span className="cell-sub tabular">
                                {t(lang, 'duty_meta')} {ev.dutyPct}%
                                {ev.fxBufferPct > 0
                                  ? ` · ${t(lang, 'fx_buf_meta')} ${ev.fxBufferPct}%`
                                  : ''}{' '}
                                · {t(lang, 'floor_meta')} {ev.targetFloorPct}%
                              </span>
                            </div>
                          </s-table-cell>
                          <s-table-cell>
                            <div className="cell-stack cell-stack-end tabular">
                              <span className="cell-primary">{fmtMoney(ev.variant.price)}</span>
                              {ev.variant.compareAtPrice !== null && (
                                <span className="cell-sub">
                                  {t(lang, 'was_meta')} {fmtMoney(ev.variant.compareAtPrice)}
                                  {ev.lowestPrice30d !== null
                                    ? ` · ${t(lang, 'low30d_meta')} ${fmtMoney(ev.lowestPrice30d)}`
                                    : ''}
                                </span>
                              )}
                            </div>
                          </s-table-cell>
                          <s-table-cell>
                            <div className="cell-stack cell-stack-end tabular">
                              <span className="cell-primary">{fmtMoney(ev.landedCost)}</span>
                              <span className="cell-sub">
                                {t(lang, 'break_even_meta')}{' '}
                                {ev.breakEvenPrice !== null ? fmtMoney(ev.breakEvenPrice) : 'N/A'}
                              </span>
                            </div>
                          </s-table-cell>
                          <s-table-cell>
                            <span className={`tabular ${marginClass}`}>
                              {formatPct(ev.netMarginPct)}
                            </span>
                          </s-table-cell>
                          <s-table-cell>
                            {metrics.effectivePrice !== null ? (
                              <div className="safe-price-cell">
                                <div className="safe-price-row">
                                  <span
                                    className={`safe-price-input-box ${metrics.belowFloor ? 'is-warn' : ''}`}
                                  >
                                    <span className="safe-price-prefix">
                                      {currencySymbol(shopCurrency)}
                                    </span>
                                    <input
                                      type="number"
                                      step={shopDecimals === 0 ? '1' : '0.01'}
                                      min={shopDecimals === 0 ? '1' : '0.01'}
                                      className="safe-price-input"
                                      aria-label={t(lang, 'aria_safe_price_sku', {
                                        sku: ev.variant.sku,
                                      })}
                                      value={draftValue}
                                      onChange={(e) =>
                                        handleOverrideChange(ev.variant.variantId, e.target.value)
                                      }
                                      onBlur={() =>
                                        handleOverrideBlur(ev.variant.variantId, ev.recommendedPrice)
                                      }
                                    />
                                  </span>
                                  {metrics.hasOverride && (
                                    <s-button
                                      variant="tertiary"
                                      icon="undo"
                                      accessibilityLabel={t(lang, 'aria_reset_safe_price', {
                                        sku: ev.variant.sku,
                                      })}
                                      onClick={() => resetOverride(ev.variant.variantId)}
                                    />
                                  )}
                                </div>
                                <div className="safe-price-meta">
                                  <span
                                    className={metrics.belowFloor ? 'tone-warning' : 'tone-success'}
                                  >
                                    {t(lang, 'new_margin_meta')}{' '}
                                    {formatPct(metrics.effectiveMarginPct)}
                                  </span>
                                  {metrics.belowFloor && (
                                    <span className="tone-warning">
                                      {t(lang, 'below_floor_inline', { pct: ev.targetFloorPct })}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : ev.fxUnavailable ? (
                              <s-badge tone="critical">{t(lang, 'fx_unavailable_label')}</s-badge>
                            ) : ev.mathImpossible ? (
                              <s-badge tone="critical">{t(lang, 'impossible_label')}</s-badge>
                            ) : (
                              <span className="tabular tone-subdued">{t(lang, 'keep_label')}</span>
                            )}
                          </s-table-cell>
                          <s-table-cell>
                            <span className="tabular">{deltaText}</span>
                          </s-table-cell>
                          <s-table-cell>
                            <div className="status-col">
                              <s-badge tone={statusTone(ev.status)}>
                                {statusText(lang, ev.status)}
                              </s-badge>
                              {ev.omnibusViolation && (
                                <s-badge tone="caution">
                                  {t(lang, 'omnibus_badge', {
                                    delta: fmtMoney(ev.omnibusExcessDelta),
                                  })}
                                </s-badge>
                              )}
                              {isClamped && (
                                <span className="cell-sub tabular">
                                  {clampedCompareAt !== null
                                    ? t(lang, 'clamp_to', { price: fmtMoney(clampedCompareAt) })
                                    : t(lang, 'clear_compare_at')}
                                </span>
                              )}
                            </div>
                          </s-table-cell>
                        </s-table-row>
                      );
                    })}

                  {audit && filteredEvaluations.length === 0 && (
                    <s-table-row>
                      <s-table-cell>
                        <div className="empty-cell-msg">{t(lang, 'empty_audit')}</div>
                      </s-table-cell>
                    </s-table-row>
                  )}
                </s-table-body>
              </s-table>
            </s-section>
          </div>
        )}

        {audit && tab === 'rules' && (
          <RulesPanel
            lang={lang}
            rules={audit.rules}
            fx={audit.fx}
            limits={audit.limits}
            busy={busy}
            onSaveRule={handleSaveRule}
            onDeleteRule={handleDeleteRule}
          />
        )}

        {tab === 'supplier' && (
          <SupplierCsvPanel
            lang={lang}
            shopCurrency={shopCurrency}
            evaluations={audit?.evaluations}
            busy={busy}
            onPreviewCsv={previewSupplierCsv}
            onApplyProposals={async (params) => {
              setBusy(true);
              try {
                const job = await applyReprice(params);
                showNotice(
                  'good',
                  t(lang, 'notice_supplier_applied', {
                    count: job.snapshots.length,
                    jobId: job.id,
                  }),
                );
                await loadAll(shock);
                return true;
              } catch (err) {
                showNotice(
                  'loss',
                  err instanceof Error ? err.message : t(lang, 'err_supplier_apply'),
                );
                return false;
              } finally {
                setBusy(false);
              }
            }}
          />
        )}

        {audit && tab === 'markets' && (
          <MarketsPanel
            lang={lang}
            evaluations={audit.evaluations}
            rules={audit.rules}
            fx={audit.fx}
            limits={audit.limits}
            mode={audit.mode}
            busy={busy}
            onSwitchToMultiMarket={() => handleSubscribe('multimarket')}
            onOpenBilling={() => setTab('billing')}
          />
        )}

        {tab === 'history' && (
          <s-section padding="none" accessibilityLabel={t(lang, 'aria_history_list')}>
            {jobs.length === 0 ? (
              <div className="empty-cell-msg">{t(lang, 'history_empty')}</div>
            ) : (
              <div>
                {jobs.map((job) => {
                  const isOpen = expandedJobId === job.id;
                  return (
                    <div key={job.id} className="job-row">
                      <div className="job-row-head">
                        <div>
                          <div className="job-row-title">
                            <span>{job.label}</span>
                            <s-badge tone={jobStatusTone(job.status)}>
                              {jobStatusText(lang, job.status)}
                            </s-badge>
                          </div>
                          <div className="job-row-meta">
                            {job.id} · {t(lang, 'history_variants', { count: job.snapshots.length })}{' '}
                            · {t(lang, 'history_created')}{' '}
                            {new Date(job.createdAt).toLocaleString()}
                            {job.revertedAt
                              ? ` · ${t(lang, 'history_reverted')} ${new Date(job.revertedAt).toLocaleString()}`
                              : ''}
                          </div>
                        </div>
                        <div className="filter-actions-row">
                          <s-button
                            variant="secondary"
                            onClick={() => setExpandedJobId(isOpen ? null : job.id)}
                          >
                            {isOpen ? t(lang, 'btn_hide_diff') : t(lang, 'btn_inspect_snapshot')}
                          </s-button>
                          {job.status !== 'reverted' && (
                            <s-button
                              variant="secondary"
                              tone="critical"
                              icon="undo"
                              disabled={busy || undefined}
                              onClick={() => void handleRevertJob(job.id)}
                            >
                              {t(lang, 'btn_rollback')}
                            </s-button>
                          )}
                        </div>
                      </div>

                      {job.errorMessage && (
                        <s-banner tone="critical">{job.errorMessage}</s-banner>
                      )}

                      {isOpen && (
                        <s-table>
                          <s-table-header-row>
                            <s-table-header listSlot="primary">{t(lang, 'th_sku')}</s-table-header>
                            <s-table-header>{t(lang, 'th_product')}</s-table-header>
                            <s-table-header format="currency">
                              {t(lang, 'th_prior_price')}
                            </s-table-header>
                            <s-table-header format="currency">
                              {t(lang, 'th_applied_price')}
                            </s-table-header>
                            <s-table-header format="currency">
                              {t(lang, 'th_compare_at')}
                            </s-table-header>
                            <s-table-header format="currency">
                              {t(lang, 'th_prior_cost')}
                            </s-table-header>
                            <s-table-header format="currency">
                              {t(lang, 'th_applied_cost')}
                            </s-table-header>
                          </s-table-header-row>
                          <s-table-body>
                            {job.snapshots.map((s) => (
                              <s-table-row key={`${job.id}-${s.variantId}`}>
                                <s-table-cell>
                                  <span className="tabular">{s.sku}</span>
                                </s-table-cell>
                                <s-table-cell>{s.productTitle}</s-table-cell>
                                <s-table-cell>
                                  <span className="tabular">{fmtMoney(s.priorPrice)}</span>
                                </s-table-cell>
                                <s-table-cell>
                                  <span className="tabular">{fmtMoney(s.nextPrice)}</span>
                                </s-table-cell>
                                <s-table-cell>
                                  <span className="tabular">
                                    {s.priorCompareAtPrice === s.nextCompareAtPrice
                                      ? fmtMoney(s.nextCompareAtPrice)
                                      : `${fmtMoney(s.priorCompareAtPrice)} → ${
                                          s.nextCompareAtPrice !== null
                                            ? fmtMoney(s.nextCompareAtPrice)
                                            : t(lang, 'clear_short')
                                        }`}
                                  </span>
                                </s-table-cell>
                                <s-table-cell>
                                  <span className="tabular">{fmtMoney(s.priorUnitCost)}</span>
                                </s-table-cell>
                                <s-table-cell>
                                  <span className="tabular">{fmtMoney(s.nextUnitCost)}</span>
                                </s-table-cell>
                              </s-table-row>
                            ))}
                          </s-table-body>
                        </s-table>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </s-section>
        )}

        {tab === 'billing' && (
          <div className="page-stack">
            <s-section padding="base" accessibilityLabel={t(lang, 'aria_billing_toolbar')}>
              <div className="billing-toolbar">
                <div>
                  <s-text color="subdued">
                    {t(lang, 'billing_sub')}{' '}
                    <s-link href="mailto:support@inkbevel.com">support@inkbevel.com</s-link> ·{' '}
                    <s-link href="https://inkbevel.com" target="_blank">
                      inkbevel.com
                    </s-link>
                  </s-text>
                </div>
                <div className="filter-pills-row">
                  <s-button
                    variant={billingInterval === 'EVERY_30_DAYS' ? 'primary' : 'secondary'}
                    onClick={() => setBillingInterval('EVERY_30_DAYS')}
                  >
                    {t(lang, 'bill_monthly')}
                  </s-button>
                  <s-button
                    variant={billingInterval === 'ANNUAL' ? 'primary' : 'secondary'}
                    onClick={() => setBillingInterval('ANNUAL')}
                  >
                    {t(lang, 'bill_annual')}
                  </s-button>
                </div>
              </div>
            </s-section>

            <div className="billing-grid">
              {plans.map((p) => {
                const isCurrent = audit?.plan === p.key;
                const price =
                  billingInterval === 'ANNUAL' && p.annualPrice > 0
                    ? `$${Math.round(p.annualPrice / 12)}`
                    : `$${p.monthlyPrice}`;
                return (
                  <article key={p.key} className={`plan-card ${isCurrent ? 'is-current' : ''}`}>
                    <div className="plan-card-head">
                      <h3 className="plan-card-name">{p.name}</h3>
                      {isCurrent && (
                        <s-badge tone="info">{t(lang, 'plan_current_chip')}</s-badge>
                      )}
                    </div>
                    <div className="plan-price-row">
                      <span className="plan-price-amount">{price}</span>
                      <span className="plan-price-period">{t(lang, 'per_mo_suffix')}</span>
                    </div>
                    <p className="plan-note">
                      {p.key === 'free'
                        ? t(lang, 'plan_free_note')
                        : billingInterval === 'ANNUAL'
                          ? t(lang, 'plan_annual_note', {
                              price: p.annualPrice.toLocaleString(),
                            })
                          : t(lang, 'plan_monthly_note', {
                              price: p.annualPrice.toLocaleString(),
                            })}
                    </p>
                    <ul className="plan-features">
                      {p.key === 'free' ? (
                        <>
                          <li>{t(lang, 'plan_f_1')}</li>
                          <li>{t(lang, 'plan_f_2', { maxRules: p.maxRules })}</li>
                          <li>{t(lang, 'plan_f_3')}</li>
                          <li>{t(lang, 'plan_f_4')}</li>
                          <li>{t(lang, 'plan_f_5')}</li>
                        </>
                      ) : (
                        <>
                          <li>
                            {t(lang, 'plan_p_1', {
                              maxVariants: p.maxVariantsPerJob.toLocaleString(),
                            })}
                          </li>
                          <li>{t(lang, 'plan_p_2', { maxRules: p.maxRules })}</li>
                          <li>{t(lang, 'plan_p_3', { days: p.snapshotRetentionDays })}</li>
                          <li>
                            {p.allowAutoReprice
                              ? t(lang, 'plan_p_4_auto')
                              : t(lang, 'plan_p_4_manual')}
                          </li>
                          <li>
                            {p.allowMultiMarket
                              ? t(lang, 'plan_p_5_mm')
                              : t(lang, 'plan_p_5_single')}
                          </li>
                        </>
                      )}
                    </ul>
                    <div className="plan-card-cta">
                      {p.key === 'free' ? (
                        <s-button variant="secondary" disabled>
                          {isCurrent ? t(lang, 'btn_free_active') : t(lang, 'btn_free_included')}
                        </s-button>
                      ) : (
                        <s-button
                          variant={isCurrent ? 'secondary' : 'primary'}
                          disabled={busy || isCurrent || undefined}
                          onClick={() => void handleSubscribe(p.key as BillingTier)}
                        >
                          {isCurrent
                            ? t(lang, 'btn_current_plan')
                            : t(lang, 'btn_start_trial', { name: p.name })}
                        </s-button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </s-page>

      <PolarisModal
        open={dryRunOpen}
        heading={t(lang, 'modal_title', { count: selectedProposals.length })}
        size="large"
        onClose={() => setDryRunOpen(false)}
        secondaryActions={
          <s-button
            slot="secondary-actions"
            variant="secondary"
            onClick={() => setDryRunOpen(false)}
          >
            {t(lang, 'btn_cancel')}
          </s-button>
        }
        primaryAction={
          <s-button
            slot="primary-action"
            variant="primary"
            disabled={
              busy || (audit !== null && audit.limits.maxVariantsPerJob <= 0) || undefined
            }
            onClick={() => void handleConfirmApply()}
          >
            {t(lang, 'btn_snapshot_apply', { count: selectedProposals.length })}
          </s-button>
        }
      >
        <div className="page-stack">
          <s-text color="subdued">{t(lang, 'modal_sub')}</s-text>
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">{t(lang, 'th_sku')}</s-table-header>
              <s-table-header>{t(lang, 'th_product')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_prior_price')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_new_price')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_compare_at')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_landed')}</s-table-header>
              <s-table-header format="numeric">{t(lang, 'th_new_margin')}</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {selectedProposals.map((p) => (
                <s-table-row key={p.variantId}>
                  <s-table-cell>
                    <span className="tabular">{p.sku}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <div className="filter-pills-row">
                      <span>{p.productTitle}</span>
                      {p.isCustom && <s-badge tone="info">{t(lang, 'chip_custom')}</s-badge>}
                      {p.omnibusClamped && (
                        <s-badge tone="caution">{t(lang, 'chip_omnibus_clamp')}</s-badge>
                      )}
                    </div>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{fmtMoney(p.priorPrice)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular tone-success">{fmtMoney(p.nextPrice)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">
                      {p.omnibusClamped || p.priorCompareAtPrice !== p.nextCompareAtPrice
                        ? `${fmtMoney(p.priorCompareAtPrice)} → ${
                            p.nextCompareAtPrice !== null
                              ? fmtMoney(p.nextCompareAtPrice)
                              : t(lang, 'clear_short')
                          }`
                        : fmtMoney(p.nextCompareAtPrice)}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{fmtMoney(p.landedCost)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className={`tabular ${p.belowFloor ? 'tone-warning' : 'tone-success'}`}>
                      {formatPct(p.nextMarginPct)}
                      {p.belowFloor ? ` (<${p.targetFloorPct}%)` : ''}
                    </span>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
          {audit && audit.limits.maxVariantsPerJob <= 0 && (
            <s-banner tone="critical">{t(lang, 'modal_free_warn')}</s-banner>
          )}
        </div>
      </PolarisModal>

      {notice && (
        <div
          className={`floating-toast ${notice.kind === 'loss' ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="floating-toast-close"
            onClick={() => setNotice(null)}
          >
            {t(lang, 'btn_dismiss')}
          </button>
        </div>
      )}
    </>
  );
}
