import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Globe,
  History,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MarketsPanel } from './components/MarketsPanel';
import { RulesPanel } from './components/RulesPanel';
import { SupplierCsvPanel } from './components/SupplierCsvPanel';
import {
  applyReprice,
  deleteRule,
  fetchAudit,
  fetchJobs,
  fetchPlans,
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

const SHOCK_PRESETS: Array<{ id: string; labelKey: I18nKey; shock: ShockParams }> = [
  {
    id: 'baseline',
    labelKey: 'preset_baseline',
    shock: { costChangePct: 0, extraDutyPct: 0, fxShockPct: 0, extraFreightFixed: 0, fxBufferPct: 0 },
  },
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

function jobStatusText(lang: Lang, status: RepriceJob['status']): string {
  if (status === 'applied') return t(lang, 'status_applied');
  if (status === 'partial') return t(lang, 'status_partial');
  return t(lang, 'status_reverted');
}

export function App() {
  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const [tab, setTab] = useState<TabKey>(getInitialTab);
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [jobs, setJobs] = useState<RepriceJob[]>([]);
  const [plans, setPlans] = useState<PlanLimits[]>([]);
  const [shock, setShock] = useState<ShockParams>({
    costChangePct: 0,
    extraDutyPct: 0,
    fxShockPct: 0,
    extraFreightFixed: 0,
    fxBufferPct: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | MarginStatus | 'omnibus'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [clampOmnibusIds, setClampOmnibusIds] = useState<Set<string>>(new Set());
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('EVERY_30_DAYS');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'good' | 'loss'; text: string } | null>(null);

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

  const selectionInitializedRef = useRef(false);
  const auditReqSeqRef = useRef(0);
  const langRef = useRef(lang);
  langRef.current = lang;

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
    async (nextShock: ShockParams, seedViolators = false) => {
      const seq = ++auditReqSeqRef.current;
      setBusy(true);
      try {
        const [auditData, jobsData, plansData] = await Promise.all([
          fetchAudit(nextShock),
          fetchJobs(),
          fetchPlans(),
        ]);
        if (seq !== auditReqSeqRef.current) return;
        setAudit(auditData);
        setJobs(jobsData);
        setPlans(plansData);
        reconcileSelection(auditData.evaluations, seedViolators);
      } catch (err) {
        if (seq !== auditReqSeqRef.current) return;
        setNotice({
          kind: 'loss',
          text: err instanceof Error ? err.message : t(langRef.current, 'err_load_audit'),
        });
      } finally {
        if (seq === auditReqSeqRef.current) setBusy(false);
      }
    },
    [reconcileSelection],
  );

  const loadAuditOnly = useCallback(
    async (nextShock: ShockParams) => {
      const seq = ++auditReqSeqRef.current;
      setBusy(true);
      try {
        const auditData = await fetchAudit(nextShock);
        if (seq !== auditReqSeqRef.current) return;
        setAudit(auditData);
        reconcileSelection(auditData.evaluations, false);
      } catch (err) {
        if (seq !== auditReqSeqRef.current) return;
        setNotice({
          kind: 'loss',
          text: err instanceof Error ? err.message : t(langRef.current, 'err_load_audit'),
        });
      } finally {
        if (seq === auditReqSeqRef.current) setBusy(false);
      }
    },
    [reconcileSelection],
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
            setNotice({
              kind: 'good',
              text: t(detectInitialLang(), 'notice_billing_synced', {
                plan: synced.limits.name,
              }),
            });
          }
        } catch (err) {
          setNotice({
            kind: 'loss',
            text: err instanceof Error ? err.message : t(langRef.current, 'err_sync_billing'),
          });
        }
      }
      await loadAll(shock, true);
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
      const effectiveMarginPct = roundMoney(
        ((nextNetRev - ev.landedCost) / effectivePrice) * 100,
      );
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

  const scopedEvaluations = useMemo(() => {
    if (!audit) return [];
    const q = searchQuery.trim().toLowerCase();
    return audit.evaluations.filter((e) => {
      if (vendorFilter && e.variant.vendor.trim() !== vendorFilter) return false;
      if (q) {
        const haystack = `${e.variant.sku} ${e.variant.productTitle} ${e.variant.vendor} ${e.variant.productType}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [audit, searchQuery, vendorFilter]);

  const scopedCounts = useMemo(() => {
    let loss = 0;
    let below = 0;
    let healthy = 0;
    let omnibus = 0;
    for (const e of scopedEvaluations) {
      if (e.status === 'loss') loss++;
      else if (e.status === 'below_floor') below++;
      else healthy++;
      if (e.omnibusViolation) omnibus++;
    }
    return { all: scopedEvaluations.length, loss, below, healthy, omnibus };
  }, [scopedEvaluations]);

  const filteredEvaluations = useMemo(() => {
    const list =
      statusFilter === 'all'
        ? scopedEvaluations
        : statusFilter === 'omnibus'
          ? scopedEvaluations.filter((e) => e.omnibusViolation)
          : scopedEvaluations.filter((e) => e.status === statusFilter);
    return [...list].sort(
      (a, b) =>
        b.monthlyBleed - a.monthlyBleed ||
        b.omnibusExcessDelta - a.omnibusExcessDelta ||
        a.netMarginPct - b.netMarginPct,
    );
  }, [scopedEvaluations, statusFilter]);

  const visibleActionableIds = useMemo(
    () =>
      filteredEvaluations
        .filter(
          (e) =>
            computeEffectiveMetrics(e).effectivePrice !== null ||
            (e.omnibusViolation && clampOmnibusIds.has(e.variant.variantId)),
        )
        .map((e) => e.variant.variantId),
    [filteredEvaluations, computeEffectiveMetrics, clampOmnibusIds],
  );

  const protectedMonthlyProfitLive = useMemo(() => {
    if (!audit) return 0;
    return roundCurrency(
      audit.evaluations.reduce(
        (sum, ev) => sum + computeEffectiveMetrics(ev).projectedMonthlyGain,
        0,
      ),
      shopDecimals,
    );
  }, [audit, computeEffectiveMetrics, shopDecimals]);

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
    const items: Array<
      RepriceProposalItem & {
        isCustom: boolean;
        belowFloor: boolean;
        targetFloorPct: number;
        omnibusClamped: boolean;
      }
    > = [];
    for (const e of audit.evaluations) {
      if (!selectedIds.has(e.variant.variantId)) continue;
      const metrics = computeEffectiveMetrics(e);
      const isClamped = e.omnibusViolation && clampOmnibusIds.has(e.variant.variantId);
      if (metrics.effectivePrice === null && !isClamped) continue;
      const nextPrice = metrics.effectivePrice ?? e.variant.price;
      const tol = shopDecimals === 0 ? 0.5 : 0.005;
      const rawCompareAt = isClamped
        ? computeOmnibusCompliance(
            e.variant.price,
            e.variant.compareAtPrice,
            e.lowestPrice30d,
            nextPrice,
            shopDecimals,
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
  }, [audit, selectedIds, clampOmnibusIds, computeEffectiveMetrics, shopDecimals]);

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
      (audit?.evaluations ?? [])
        .filter((e) => e.omnibusViolation)
        .map((e) => e.variant.variantId),
    [audit],
  );
  const allOmnibusClamped =
    omnibusViolatorIds.length > 0 &&
    omnibusViolatorIds.every((id) => clampOmnibusIds.has(id));

  function handleClampAllOmnibus() {
    if (omnibusViolatorIds.length === 0) return;
    if (allOmnibusClamped) {
      const omnibusOnlyIds = new Set(
        (audit?.evaluations ?? [])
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
      setNotice({
        kind: 'good',
        text: t(lang, 'notice_omnibus_cleared'),
      });
      return;
    }
    setClampOmnibusIds(new Set(omnibusViolatorIds));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of omnibusViolatorIds) next.add(id);
      return next;
    });
    setNotice({
      kind: 'good',
      text: t(lang, 'notice_omnibus_queued', { count: omnibusViolatorIds.length }),
    });
  }

  async function handleConfirmApply() {
    if (selectedProposals.length === 0) return;
    setBusy(true);
    setNotice(null);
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
      setNotice({
        kind: 'good',
        text:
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
      });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : t(lang, 'err_apply_reprice'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRule(
    rule: Omit<CostRule, 'id' | 'shop' | 'updatedAt'> & { id?: string },
  ) {
    setBusy(true);
    setNotice(null);
    try {
      await saveRule(rule);
      setNotice({ kind: 'good', text: t(lang, 'notice_rule_saved', { name: rule.name }) });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : t(lang, 'err_save_rule'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRule(ruleId: string) {
    setBusy(true);
    setNotice(null);
    try {
      await deleteRule(ruleId);
      setNotice({ kind: 'good', text: t(lang, 'notice_rule_deleted') });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : t(lang, 'err_delete_rule'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRevertJob(jobId: string) {
    setBusy(true);
    setNotice(null);
    try {
      const job = await revertJob(jobId);
      if (job.status === 'reverted') {
        setNotice({
          kind: 'good',
          text: t(lang, 'notice_rolled_back', { count: job.snapshots.length }),
        });
      } else {
        setNotice({
          kind: 'loss',
          text: job.errorMessage || t(lang, 'notice_rollback_partial'),
        });
      }
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : t(lang, 'err_rollback'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubscribe(tier: BillingTier) {
    setBusy(true);
    setNotice(null);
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
      setNotice({
        kind: 'good',
        text:
          res.message ||
          t(lang, 'notice_plan_switched', { plan: planName, interval: intervalLabel }),
      });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : t(lang, 'err_billing'),
      });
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
    setStatusFilter('all');
    const baseline = {
      costChangePct: 0,
      extraDutyPct: 0,
      fxShockPct: 0,
      extraFreightFixed: 0,
      fxBufferPct: 0,
    };
    setShock(baseline);
    void loadAll(baseline, true);
    setNotice({ kind: 'good', text: t(lang, 'notice_demo_reset') });
  }

  const violationCount = audit ? audit.summary.lossSkus + audit.summary.belowFloorSkus : 0;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-lockup">
            <img src="./favicon.svg" alt="" width={30} height={30} />
            <div>
              <h1 className="brand-title">Inkbevel Margin</h1>
              <div className="brand-shop">{audit?.shop || t(lang, 'connecting_store')}</div>
            </div>
          </div>

          <div className="header-meta">
            {audit && (
              <>
                <span className="chip chip-brand">{audit.limits.name}</span>
                <span className="chip">
                  {audit.mode === 'demo' ? t(lang, 'mode_demo') : t(lang, 'mode_live')}
                </span>
              </>
            )}
            <div className="lang-toggle" role="group" aria-label={t(lang, 'aria_language')}>
              <button
                type="button"
                className={`lang-btn ${lang === 'en' ? 'is-active' : ''}`}
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === 'ko' ? 'is-active' : ''}`}
                aria-pressed={lang === 'ko'}
                onClick={() => setLang('ko')}
              >
                한국어
              </button>
            </div>
            {IS_STATIC_DEMO && (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetDemo}>
                  <RefreshCw size={13} />
                  {t(lang, 'btn_reset_demo')}
                </button>
                <a className="btn btn-secondary btn-sm" href={`../?lang=${lang}`}>
                  <ArrowLeft size={13} />
                  {t(lang, 'btn_free_audit')}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="tabs-bar" aria-label={t(lang, 'nav_views_aria')}>
        <div className="tabs-inner">
          <button
            type="button"
            className={`tab-btn ${tab === 'audit' ? 'is-active' : ''}`}
            onClick={() => setTab('audit')}
          >
            <ShieldAlert size={15} />
            {t(lang, 'tab_audit')}
            <span className="tab-badge mono">{violationCount}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'rules' ? 'is-active' : ''}`}
            onClick={() => setTab('rules')}
          >
            <SlidersHorizontal size={15} />
            {t(lang, 'tab_rules')}
            <span className="tab-badge mono">{audit?.rules.length ?? 0}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'supplier' ? 'is-active' : ''}`}
            onClick={() => setTab('supplier')}
          >
            <FileSpreadsheet size={15} />
            {t(lang, 'tab_supplier')}
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'markets' ? 'is-active' : ''}`}
            onClick={() => setTab('markets')}
          >
            <Globe size={15} />
            {t(lang, 'tab_markets')}
            <span className="tab-badge mono">5</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={15} />
            {t(lang, 'tab_history')}
            <span className="tab-badge mono">{jobs.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'billing' ? 'is-active' : ''}`}
            onClick={() => setTab('billing')}
          >
            <CreditCard size={15} />
            {t(lang, 'tab_billing')}
          </button>
        </div>
      </nav>

      <main className="app-main">
        {audit?.mode === 'demo' && (
          <div className="banner banner-info">
            <div className="banner-left">
              <CheckCircle2 size={15} />
              <span>{t(lang, 'banner_demo')}</span>
            </div>
          </div>
        )}

        {notice && (
          <div className={`banner ${notice.kind === 'good' ? 'banner-good' : 'banner-loss'}`} role="status">
            <div className="banner-left">
              {notice.kind === 'good' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setNotice(null)}
            >
              {t(lang, 'btn_dismiss')}
            </button>
          </div>
        )}

        {audit && tab === 'audit' && (
          <>
            <div className="kpi-strip" aria-label={t(lang, 'aria_kpi_summary')}>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_loss')}</span>
                <strong className="kpi-val val-loss mono">{audit.summary.lossSkus}</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_below')}</span>
                <strong className="kpi-val val-warn mono">{audit.summary.belowFloorSkus}</strong>
                {audit.summary.mathImpossibleSkus > 0 && (
                  <span className="sku-sub val-loss">
                    {t(lang, 'kpi_impossible_sub', { count: audit.summary.mathImpossibleSkus })}
                  </span>
                )}
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_healthy')}</span>
                <strong className="kpi-val val-good mono">{audit.summary.healthySkus}</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_omnibus')}</span>
                <strong
                  className={`kpi-val mono ${audit.summary.omnibusViolations > 0 ? 'val-warn' : 'val-good'}`}
                >
                  {audit.summary.omnibusViolations}
                </strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_bleed')}</span>
                <strong className="kpi-val val-loss mono">
                  {fmtWhole(audit.summary.monthlyBleed)}
                  {t(lang, 'per_mo_suffix')}
                </strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">{t(lang, 'kpi_protected')}</span>
                <strong className="kpi-val val-good mono">
                  +{fmtWhole(protectedMonthlyProfitLive)}
                  {t(lang, 'per_mo_suffix')}
                </strong>
              </div>
            </div>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>{t(lang, 'queue_title')}</h2>
                  <p className="panel-sub">{t(lang, 'queue_sub')}</p>
                </div>
                <div className="toolbar-actions">
                  {audit.summary.omnibusViolations > 0 && (
                    <button
                      type="button"
                      className={`btn ${allOmnibusClamped ? 'btn-primary' : 'btn-secondary'}`}
                      aria-pressed={allOmnibusClamped}
                      disabled={busy}
                      onClick={handleClampAllOmnibus}
                    >
                      {allOmnibusClamped
                        ? t(lang, 'btn_unclamp_omnibus', { count: audit.summary.omnibusViolations })
                        : t(lang, 'btn_clamp_omnibus', { count: audit.summary.omnibusViolations })}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy || selectedProposals.length === 0}
                    onClick={() => setDryRunOpen(true)}
                  >
                    {t(lang, 'btn_dry_run', { count: selectedProposals.length })}
                  </button>
                </div>
              </div>

              <div className="preset-bar" role="group" aria-label={t(lang, 'presets_label')}>
                <span className="preset-label">{t(lang, 'presets_label')}</span>
                <div className="preset-chips">
                  {SHOCK_PRESETS.map((preset) => {
                    const active = sameShock(shock, preset.shock);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`preset-chip ${active ? 'is-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => setShock({ ...preset.shock })}
                      >
                        {t(lang, preset.labelKey, { sym: currencySymbol(shopCurrency) })}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="controls-row" aria-label={t(lang, 'aria_shock_simulator')}>
                <div className="field">
                  <label htmlFor="sim-cost">{t(lang, 'sim_cost')}</label>
                  <input
                    id="sim-cost"
                    type="number"
                    step="1"
                    min="-30"
                    max="150"
                    value={shock.costChangePct}
                    onChange={(e) =>
                      setShock((s) => ({ ...s, costChangePct: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="sim-duty">{t(lang, 'sim_duty')}</label>
                  <input
                    id="sim-duty"
                    type="number"
                    step="1"
                    min="0"
                    max="150"
                    value={shock.extraDutyPct}
                    onChange={(e) =>
                      setShock((s) => ({ ...s, extraDutyPct: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="sim-fx">{t(lang, 'sim_fx')}</label>
                  <input
                    id="sim-fx"
                    type="number"
                    step="0.5"
                    min="-25"
                    max="50"
                    value={shock.fxShockPct}
                    onChange={(e) =>
                      setShock((s) => ({ ...s, fxShockPct: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="sim-freight">
                    {t(lang, 'sim_freight', { sym: currencySymbol(shopCurrency) })}
                  </label>
                  <input
                    id="sim-freight"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={shock.extraFreightFixed}
                    onChange={(e) =>
                      setShock((s) => ({ ...s, extraFreightFixed: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="sim-fx-buffer">{t(lang, 'sim_fx_buf')}</label>
                  <input
                    id="sim-fx-buffer"
                    type="number"
                    step="0.5"
                    min="0"
                    max="30"
                    value={shock.fxBufferPct}
                    onChange={(e) =>
                      setShock((s) => ({ ...s, fxBufferPct: Math.max(0, Number(e.target.value) || 0) }))
                    }
                  />
                </div>
              </div>

              {audit.summary.mathImpossibleSkus > 0 && (
                <div className="panel-body" style={{ paddingBottom: 0 }}>
                  <div className="banner banner-loss">
                    {t(lang, 'math_impossible_banner', { count: audit.summary.mathImpossibleSkus })}
                  </div>
                </div>
              )}

              <div className="toolbar">
                <div className="toolbar-left">
                  <div className="pills" role="tablist" aria-label={t(lang, 'aria_filter_variants')}>
                    {(
                      [
                        ['all', t(lang, 'pill_all', { count: scopedCounts.all })],
                        ['loss', t(lang, 'pill_loss', { count: scopedCounts.loss })],
                        ['below_floor', t(lang, 'pill_below', { count: scopedCounts.below })],
                        ['omnibus', t(lang, 'pill_omnibus', { count: scopedCounts.omnibus })],
                        ['healthy', t(lang, 'pill_healthy', { count: scopedCounts.healthy })],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`pill ${statusFilter === key ? 'is-active' : ''}`}
                        onClick={() => setStatusFilter(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="toolbar-search">
                    <input
                      type="search"
                      className="toolbar-input"
                      placeholder={t(lang, 'search_placeholder')}
                      aria-label={t(lang, 'search_placeholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <select
                      className="toolbar-select"
                      aria-label={t(lang, 'aria_filter_vendor')}
                      value={vendorFilter}
                      onChange={(e) => setVendorFilter(e.target.value)}
                    >
                      <option value="">{t(lang, 'all_vendors')}</option>
                      {vendors.map((vendor) => (
                        <option key={vendor} value={vendor}>
                          {vendor}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="toolbar-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={visibleActionableIds.length === 0}
                    onClick={() => setSelectedIds(new Set(visibleActionableIds))}
                  >
                    {searchQuery || vendorFilter || statusFilter !== 'all'
                      ? t(lang, 'btn_select_filtered', { count: visibleActionableIds.length })
                      : t(lang, 'btn_select_all', { count: visibleActionableIds.length })}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedIds(new Set())}
                  >
                    {t(lang, 'btn_clear_selection')}
                  </button>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 38 }}>
                        <span className="sku-sub">{t(lang, 'th_pick')}</span>
                      </th>
                      <th>{t(lang, 'th_sku_product')}</th>
                      <th>{t(lang, 'th_rule')}</th>
                      <th className="num">{t(lang, 'th_price')}</th>
                      <th className="num">{t(lang, 'th_landed')}</th>
                      <th className="num">{t(lang, 'th_margin')}</th>
                      <th className="num">{t(lang, 'th_safe')}</th>
                      <th className="num">{t(lang, 'th_delta')}</th>
                      <th>{t(lang, 'th_status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvaluations.map((ev) => {
                      const metrics = computeEffectiveMetrics(ev);
                      const isClamped = ev.omnibusViolation && clampOmnibusIds.has(ev.variant.variantId);
                      const canApply = metrics.effectivePrice !== null || isClamped;
                      const marginClass =
                        ev.status === 'loss'
                          ? 'val-loss'
                          : ev.status === 'below_floor'
                            ? 'val-warn'
                            : 'val-good';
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
                        <tr key={ev.variant.variantId}>
                          <td>
                            <input
                              type="checkbox"
                              disabled={!canApply}
                              checked={canApply && selectedIds.has(ev.variant.variantId)}
                              aria-label={t(lang, 'aria_select_sku', { sku: ev.variant.sku })}
                              onChange={() => toggleVariant(ev.variant.variantId)}
                            />
                          </td>
                          <td>
                            <div className="sku-title">
                              <span className="mono">{ev.variant.sku}</span> · {ev.variant.productTitle}
                            </div>
                            <div className="sku-sub">
                              {ev.variant.vendor} · {ev.variant.productType} · {t(lang, 'cost_meta')}{' '}
                              {formatCurrencyAmount(ev.baseUnitCost, ev.supplierCurrency)}{' '}
                              {ev.supplierCurrency}
                            </div>
                          </td>
                          <td>
                            <div>{ev.appliedRuleName}</div>
                            <div className="sku-sub mono">
                              {t(lang, 'duty_meta')} {ev.dutyPct}%
                              {ev.fxBufferPct > 0 ? ` · ${t(lang, 'fx_buf_meta')} ${ev.fxBufferPct}%` : ''} ·{' '}
                              {t(lang, 'floor_meta')} {ev.targetFloorPct}%
                            </div>
                          </td>
                          <td className="num mono">
                            <div>{fmtMoney(ev.variant.price)}</div>
                            {ev.variant.compareAtPrice !== null && (
                              <div className="sku-sub">
                                {t(lang, 'was_meta')} {fmtMoney(ev.variant.compareAtPrice)}
                                {ev.lowestPrice30d !== null
                                  ? ` · ${t(lang, 'low30d_meta')} ${fmtMoney(ev.lowestPrice30d)}`
                                  : ''}
                              </div>
                            )}
                          </td>
                          <td className="num mono">
                            <div>{fmtMoney(ev.landedCost)}</div>
                            <div className="sku-sub">
                              {t(lang, 'break_even_meta')}{' '}
                              {ev.breakEvenPrice !== null ? fmtMoney(ev.breakEvenPrice) : 'N/A'}
                            </div>
                          </td>
                          <td className={`num mono ${marginClass}`}>
                            {formatPct(ev.netMarginPct)}
                          </td>
                          <td className="num">
                            {metrics.effectivePrice !== null ? (
                              <div className="safe-price-cell">
                                <div className="safe-price-input-row">
                                  <span className="safe-price-prefix mono">
                                    {currencySymbol(shopCurrency)}
                                  </span>
                                  <input
                                    type="number"
                                    step={shopDecimals === 0 ? '1' : '0.01'}
                                    min={shopDecimals === 0 ? '1' : '0.01'}
                                    className={`safe-price-input mono ${metrics.belowFloor ? 'is-warn' : ''}`}
                                    aria-label={t(lang, 'aria_safe_price_sku', { sku: ev.variant.sku })}
                                    value={draftValue}
                                    onChange={(e) =>
                                      handleOverrideChange(ev.variant.variantId, e.target.value)
                                    }
                                    onBlur={() =>
                                      handleOverrideBlur(ev.variant.variantId, ev.recommendedPrice)
                                    }
                                  />
                                  {metrics.hasOverride && (
                                    <button
                                      type="button"
                                      className="safe-price-reset"
                                      title={t(lang, 'title_reset_safe_price')}
                                      aria-label={t(lang, 'aria_reset_safe_price', {
                                        sku: ev.variant.sku,
                                      })}
                                      onClick={() => resetOverride(ev.variant.variantId)}
                                    >
                                      <RotateCcw size={12} />
                                    </button>
                                  )}
                                </div>
                                <div className="safe-price-meta mono">
                                  <span className={metrics.belowFloor ? 'val-warn' : 'val-good'}>
                                    {t(lang, 'new_margin_meta')}{' '}
                                    {formatPct(metrics.effectiveMarginPct)}
                                  </span>
                                  {metrics.belowFloor && (
                                    <span className="inline-floor-warn">
                                      {t(lang, 'below_floor_inline', { pct: ev.targetFloorPct })}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : ev.fxUnavailable ? (
                              <span className="status-pill status-loss">
                                {t(lang, 'fx_unavailable_label')}
                              </span>
                            ) : ev.mathImpossible ? (
                              <span className="status-pill status-loss">{t(lang, 'impossible_label')}</span>
                            ) : (
                              <span className="mono">{t(lang, 'keep_label')}</span>
                            )}
                          </td>
                          <td className="num mono">{deltaText}</td>
                          <td>
                            <div className="status-stack">
                              <span className={`status-pill status-${ev.status}`}>
                                {statusText(lang, ev.status)}
                              </span>
                              {ev.omnibusViolation && (
                                <span
                                  className="status-pill status-omnibus mono"
                                  title={t(lang, 'title_omnibus_excess', {
                                    low: fmtMoney(ev.lowestPrice30d),
                                    delta: fmtMoney(ev.omnibusExcessDelta),
                                  })}
                                >
                                  {t(lang, 'omnibus_badge', { delta: fmtMoney(ev.omnibusExcessDelta) })}
                                </span>
                              )}
                              {isClamped && (
                                <span className="sku-sub mono">
                                  {clampedCompareAt !== null
                                    ? t(lang, 'clamp_to', { price: fmtMoney(clampedCompareAt) })
                                    : t(lang, 'clear_compare_at')}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredEvaluations.length === 0 && (
                      <tr>
                        <td colSpan={9} className="empty-state">
                          {t(lang, 'empty_audit')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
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
            busy={busy}
            onPreviewCsv={previewSupplierCsv}
            onApplyProposals={async (params) => {
              setBusy(true);
              setNotice(null);
              try {
                const job = await applyReprice(params);
                setNotice({
                  kind: 'good',
                  text: t(lang, 'notice_supplier_applied', {
                    count: job.snapshots.length,
                    jobId: job.id,
                  }),
                });
                await loadAll(shock);
                return true;
              } catch (err) {
                setNotice({
                  kind: 'loss',
                  text: err instanceof Error ? err.message : t(lang, 'err_supplier_apply'),
                });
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
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(lang, 'history_title')}</h2>
                <p className="panel-sub">{t(lang, 'history_sub')}</p>
              </div>
            </div>

            {jobs.length === 0 ? (
              <div className="empty-state">{t(lang, 'history_empty')}</div>
            ) : (
              <div>
                {jobs.map((job) => {
                  const isOpen = expandedJobId === job.id;
                  return (
                    <div key={job.id} className="job-item">
                      <div className="job-summary">
                        <div>
                          <div className="job-title">
                            {job.label}{' '}
                            <span className={`status-pill status-${job.status}`}>
                              {jobStatusText(lang, job.status)}
                            </span>
                          </div>
                          <div className="job-meta mono">
                            {job.id} · {t(lang, 'history_variants', { count: job.snapshots.length })} ·{' '}
                            {t(lang, 'history_created')} {new Date(job.createdAt).toLocaleString()}
                            {job.revertedAt
                              ? ` · ${t(lang, 'history_reverted')} ${new Date(job.revertedAt).toLocaleString()}`
                              : ''}
                          </div>
                        </div>
                        <div className="toolbar-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setExpandedJobId(isOpen ? null : job.id)}
                          >
                            {isOpen ? t(lang, 'btn_hide_diff') : t(lang, 'btn_inspect_snapshot')}
                          </button>
                          {job.status !== 'reverted' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => handleRevertJob(job.id)}
                            >
                              <RotateCcw size={13} />
                              {t(lang, 'btn_rollback')}
                            </button>
                          )}
                        </div>
                      </div>
                      {job.errorMessage && (
                        <div className="job-alert" role="alert">
                          <AlertTriangle size={14} aria-hidden="true" />
                          <span>{job.errorMessage}</span>
                        </div>
                      )}
                      {isOpen && (
                        <div className="table-scroll">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>{t(lang, 'th_sku')}</th>
                                <th>{t(lang, 'th_product')}</th>
                                <th className="num">{t(lang, 'th_prior_price')}</th>
                                <th className="num">{t(lang, 'th_applied_price')}</th>
                                <th className="num">{t(lang, 'th_compare_at')}</th>
                                <th className="num">{t(lang, 'th_prior_cost')}</th>
                                <th className="num">{t(lang, 'th_applied_cost')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {job.snapshots.map((s) => (
                                <tr key={`${job.id}-${s.variantId}`}>
                                  <td className="mono">{s.sku}</td>
                                  <td>{s.productTitle}</td>
                                  <td className="num mono">{fmtMoney(s.priorPrice)}</td>
                                  <td className="num mono">{fmtMoney(s.nextPrice)}</td>
                                  <td className="num mono">
                                    {s.priorCompareAtPrice === s.nextCompareAtPrice
                                      ? fmtMoney(s.nextCompareAtPrice)
                                      : `${fmtMoney(s.priorCompareAtPrice)} → ${s.nextCompareAtPrice !== null ? fmtMoney(s.nextCompareAtPrice) : t(lang, 'clear_short')}`}
                                  </td>
                                  <td className="num mono">{fmtMoney(s.priorUnitCost)}</td>
                                  <td className="num mono">{fmtMoney(s.nextUnitCost)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === 'billing' && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>{t(lang, 'billing_title')}</h2>
                <p className="panel-sub">
                  {t(lang, 'billing_sub')}{' '}
                  <a href="mailto:support@inkbevel.com">support@inkbevel.com</a> ·{' '}
                  <a href="https://inkbevel.com" target="_blank" rel="noopener noreferrer">
                    inkbevel.com
                  </a>
                </p>
              </div>
              <div className="pills">
                <button
                  type="button"
                  className={`pill ${billingInterval === 'EVERY_30_DAYS' ? 'is-active' : ''}`}
                  onClick={() => setBillingInterval('EVERY_30_DAYS')}
                >
                  {t(lang, 'bill_monthly')}
                </button>
                <button
                  type="button"
                  className={`pill ${billingInterval === 'ANNUAL' ? 'is-active' : ''}`}
                  onClick={() => setBillingInterval('ANNUAL')}
                >
                  {t(lang, 'bill_annual')}
                </button>
              </div>
            </div>

            <div className="panel-body">
              <div className="billing-grid">
                {plans.map((p) => {
                  const isCurrent = audit?.plan === p.key;
                  const price =
                    billingInterval === 'ANNUAL' && p.annualPrice > 0
                      ? `$${Math.round(p.annualPrice / 12)}`
                      : `$${p.monthlyPrice}`;
                  return (
                    <article key={p.key} className={`plan-col ${isCurrent ? 'is-current' : ''}`}>
                      <div>
                        <div className="toolbar-actions" style={{ justifyContent: 'space-between' }}>
                          <h3>{p.name}</h3>
                          {isCurrent && (
                            <span className="chip chip-brand">{t(lang, 'plan_current_chip')}</span>
                          )}
                        </div>
                        <div className="plan-price-row">
                          <span className="mono">{price}</span>
                          <span>{t(lang, 'per_mo_suffix')}</span>
                        </div>
                        <p className="plan-billing-note">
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
                        <ul className="plan-list">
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
                              <li>
                                {t(lang, 'plan_p_3', { days: p.snapshotRetentionDays })}
                              </li>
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
                      </div>
                      {p.key === 'free' ? (
                        <button type="button" className="btn btn-secondary" disabled>
                          {isCurrent
                            ? t(lang, 'btn_free_active')
                            : t(lang, 'btn_free_included')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                          disabled={busy || isCurrent}
                          onClick={() => handleSubscribe(p.key as BillingTier)}
                        >
                          {isCurrent
                            ? t(lang, 'btn_current_plan')
                            : t(lang, 'btn_start_trial', { name: p.name })}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>

      {dryRunOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'aria_confirm_reprice')}
        >
          <div className="modal-box">
            <div className="panel-head">
              <div>
                <h2>{t(lang, 'modal_title', { count: selectedProposals.length })}</h2>
                <p className="panel-sub">{t(lang, 'modal_sub')}</p>
              </div>
            </div>
            <div className="modal-body">
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th>{t(lang, 'th_sku')}</th>
                      <th>{t(lang, 'th_product')}</th>
                      <th className="num">{t(lang, 'th_prior_price')}</th>
                      <th className="num">{t(lang, 'th_new_price')}</th>
                      <th className="num">{t(lang, 'th_compare_at')}</th>
                      <th className="num">{t(lang, 'th_landed')}</th>
                      <th className="num">{t(lang, 'th_new_margin')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProposals.map((p) => (
                      <tr key={p.variantId}>
                        <td className="mono">{p.sku}</td>
                        <td>
                          {p.productTitle}
                          {p.isCustom && (
                            <span className="chip" style={{ marginLeft: 6 }}>
                              {t(lang, 'chip_custom')}
                            </span>
                          )}
                          {p.omnibusClamped && (
                            <span className="status-pill status-omnibus" style={{ marginLeft: 6 }}>
                              {t(lang, 'chip_omnibus_clamp')}
                            </span>
                          )}
                        </td>
                        <td className="num mono">{fmtMoney(p.priorPrice)}</td>
                        <td className="num mono val-good">{fmtMoney(p.nextPrice)}</td>
                        <td className="num mono">
                          {p.omnibusClamped || p.priorCompareAtPrice !== p.nextCompareAtPrice
                            ? `${fmtMoney(p.priorCompareAtPrice)} → ${p.nextCompareAtPrice !== null ? fmtMoney(p.nextCompareAtPrice) : t(lang, 'clear_short')}`
                            : fmtMoney(p.nextCompareAtPrice)}
                        </td>
                        <td className="num mono">{fmtMoney(p.landedCost)}</td>
                        <td className={`num mono ${p.belowFloor ? 'val-warn' : 'val-good'}`}>
                          {formatPct(p.nextMarginPct)}
                          {p.belowFloor && (
                            <span className="inline-floor-warn" style={{ marginLeft: 6 }}>
                              &lt;{p.targetFloorPct}%
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {audit && audit.limits.maxVariantsPerJob <= 0 && (
                <div className="banner banner-loss" style={{ marginTop: 12 }}>
                  {t(lang, 'modal_free_warn')}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDryRunOpen(false)}
              >
                {t(lang, 'btn_cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || (audit !== null && audit.limits.maxVariantsPerJob <= 0)}
                onClick={handleConfirmApply}
              >
                {t(lang, 'btn_snapshot_apply', { count: selectedProposals.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
