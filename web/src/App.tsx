import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  History,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from './lib/apiClient';
import type {
  AuditResponse,
  BillingInterval,
  BillingTier,
  CostRule,
  MarginStatus,
  PlanLimits,
  RepriceJob,
  RepriceProposalItem,
  ShockParams,
} from './types';

type TabKey = 'audit' | 'rules' | 'supplier' | 'history' | 'billing';

function fmtMoney(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtWhole(v: number): string {
  return '$' + Math.round(v).toLocaleString('en-US');
}

function statusText(status: MarginStatus): string {
  if (status === 'loss') return 'Loss';
  if (status === 'below_floor') return 'Below Floor';
  return 'Healthy';
}

export function App() {
  const [tab, setTab] = useState<TabKey>('audit');
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [jobs, setJobs] = useState<RepriceJob[]>([]);
  const [plans, setPlans] = useState<PlanLimits[]>([]);
  const [shock, setShock] = useState<ShockParams>({
    costChangePct: 0,
    extraDutyPct: 0,
    fxShockPct: 0,
    extraFreightFixed: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | MarginStatus>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('EVERY_30_DAYS');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'good' | 'loss'; text: string } | null>(null);

  const loadAll = useCallback(
    async (nextShock: ShockParams) => {
      setBusy(true);
      try {
        const [auditData, jobsData, plansData] = await Promise.all([
          fetchAudit(nextShock),
          fetchJobs(),
          fetchPlans(),
        ]);
        setAudit(auditData);
        setJobs(jobsData);
        setPlans(plansData);
        const violators = auditData.evaluations
          .filter((e) => e.recommendedPrice !== null)
          .map((e) => e.variant.variantId);
        setSelectedIds(new Set(violators));
      } catch (err) {
        setNotice({
          kind: 'loss',
          text: err instanceof Error ? err.message : 'Failed to load margin audit.',
        });
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadAll(shock);
  }, [loadAll, shock]);

  const filteredEvaluations = useMemo(() => {
    if (!audit) return [];
    const list =
      statusFilter === 'all'
        ? audit.evaluations
        : audit.evaluations.filter((e) => e.status === statusFilter);
    return [...list].sort((a, b) => b.monthlyBleed - a.monthlyBleed || a.netMarginPct - b.netMarginPct);
  }, [audit, statusFilter]);

  const selectedProposals = useMemo<RepriceProposalItem[]>(() => {
    if (!audit) return [];
    return audit.evaluations
      .filter((e) => selectedIds.has(e.variant.variantId) && e.recommendedPrice !== null)
      .map((e) => ({
        productId: e.variant.productId,
        variantId: e.variant.variantId,
        inventoryItemId: e.variant.inventoryItemId,
        sku: e.variant.sku,
        productTitle: e.variant.productTitle,
        variantTitle: e.variant.variantTitle,
        priorPrice: e.variant.price,
        nextPrice: e.recommendedPrice!,
        priorCompareAtPrice: e.variant.compareAtPrice,
        nextCompareAtPrice: e.variant.compareAtPrice,
        priorUnitCost: e.variant.unitCost,
        nextUnitCost: e.baseUnitCost,
        priorMarginPct: e.netMarginPct,
        nextMarginPct: e.targetFloorPct,
        landedCost: e.landedCost,
      }));
  }, [audit, selectedIds]);

  function toggleVariant(variantId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.add(variantId);
      return next;
    });
  }

  async function handleConfirmApply() {
    if (selectedProposals.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const job = await applyReprice({
        label: `Margin Guardrail Reprice (${selectedProposals.length} SKUs)`,
        source: 'manual',
        updateUnitCost: false,
        proposals: selectedProposals,
      });
      setDryRunOpen(false);
      setNotice({
        kind: 'good',
        text: `Applied ${job.snapshots.length} reprices with verified rollback snapshot (${job.id}).`,
      });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : 'Reprice apply failed.',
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
      setNotice({ kind: 'good', text: `Saved cost rule "${rule.name}".` });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : 'Failed to save rule.',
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
      setNotice({ kind: 'good', text: 'Deleted cost rule.' });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : 'Failed to delete rule.',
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
      setNotice({
        kind: 'good',
        text: `Rolled back ${job.snapshots.length} variants to exact pre-change prices and costs.`,
      });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : 'Rollback failed.',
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
      setNotice({
        kind: 'good',
        text: res.message || `Switched plan to ${tier}.`,
      });
      await loadAll(shock);
    } catch (err) {
      setNotice({
        kind: 'loss',
        text: err instanceof Error ? err.message : 'Billing request failed.',
      });
    } finally {
      setBusy(false);
    }
  }

  function handleResetDemo() {
    resetDemoState();
    setShock({ costChangePct: 0, extraDutyPct: 0, fxShockPct: 0, extraFreightFixed: 0 });
    setNotice({ kind: 'good', text: 'Reset interactive demo catalog, rules, and snapshots.' });
  }

  const violationCount = audit ? audit.summary.lossSkus + audit.summary.belowFloorSkus : 0;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-lockup">
            <img src="./favicon.svg" alt="" width={30} height={30} />
            <div>
              <h1 className="brand-title">Rytmel Margin Shield</h1>
              <div className="brand-shop">{audit?.shop || 'Connecting shop...'}</div>
            </div>
          </div>

          <div className="header-meta">
            {audit && (
              <>
                <span className="chip chip-brand">{audit.limits.name} Plan</span>
                <span className="chip">
                  {audit.mode === 'demo' ? 'Interactive Sandbox' : 'Shopify Live API 2026-01'}
                </span>
              </>
            )}
            {IS_STATIC_DEMO && (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetDemo}>
                  <RefreshCw size={13} />
                  Reset Demo
                </button>
                <a className="btn btn-secondary btn-sm" href="../">
                  <ArrowLeft size={13} />
                  Free CSV Audit
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      <nav className="tabs-bar" aria-label="Console views">
        <div className="tabs-inner">
          <button
            type="button"
            className={`tab-btn ${tab === 'audit' ? 'is-active' : ''}`}
            onClick={() => setTab('audit')}
          >
            <ShieldAlert size={15} />
            Guardrail Queue
            <span className="tab-badge mono">{violationCount}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'rules' ? 'is-active' : ''}`}
            onClick={() => setTab('rules')}
          >
            <SlidersHorizontal size={15} />
            Cost Rules &amp; FX
            <span className="tab-badge mono">{audit?.rules.length ?? 0}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'supplier' ? 'is-active' : ''}`}
            onClick={() => setTab('supplier')}
          >
            <FileSpreadsheet size={15} />
            Supplier CSV Diff
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={15} />
            Rollback History
            <span className="tab-badge mono">{jobs.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'billing' ? 'is-active' : ''}`}
            onClick={() => setTab('billing')}
          >
            <CreditCard size={15} />
            Plans &amp; Billing
          </button>
        </div>
      </nav>

      <main className="app-main">
        {audit?.mode === 'demo' && (
          <div className="banner banner-info">
            <div className="banner-left">
              <CheckCircle2 size={15} />
              <span>
                Running in full interactive sandbox mode with 24 cross-border SKUs, live Frankfurter FX rates, snapshot-first repricing, and 1-click rollback.
              </span>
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
              Dismiss
            </button>
          </div>
        )}

        {audit && tab === 'audit' && (
          <>
            <div className="kpi-strip" aria-label="Catalog margin summary">
              <div className="kpi-cell">
                <span className="kpi-label">Loss-Making SKUs</span>
                <strong className="kpi-val val-loss mono">{audit.summary.lossSkus}</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Below Floor SKUs</span>
                <strong className="kpi-val val-warn mono">{audit.summary.belowFloorSkus}</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Healthy SKUs</span>
                <strong className="kpi-val val-good mono">{audit.summary.healthySkus}</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Est. Monthly Bleed</span>
                <strong className="kpi-val val-loss mono">{fmtWhole(audit.summary.monthlyBleed)}/mo</strong>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Protected Monthly Profit</span>
                <strong className="kpi-val val-good mono">
                  +{fmtWhole(audit.summary.protectedMonthlyProfit)}/mo
                </strong>
              </div>
            </div>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Margin Violations &amp; Reprice Approval Queue</h2>
                  <p className="panel-sub">
                    Test additional tariff, supplier cost, or FX shocks on top of active rules, then snapshot and apply safe prices.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || selectedProposals.length === 0}
                  onClick={() => setDryRunOpen(true)}
                >
                  Dry-Run &amp; Apply ({selectedProposals.length} SKUs)
                </button>
              </div>

              <div className="controls-row" aria-label="What-if shock simulator">
                <div className="field">
                  <label htmlFor="sim-cost">Additional Cost Shock (%)</label>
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
                  <label htmlFor="sim-duty">Extra Tariff / Duty (%)</label>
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
                  <label htmlFor="sim-fx">FX Adverse Shift (%)</label>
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
                  <label htmlFor="sim-freight">Extra Freight ($/unit)</label>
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
              </div>

              <div className="toolbar">
                <div className="pills" role="tablist" aria-label="Filter variants">
                  {(
                    [
                      ['all', `All (${audit.summary.totalSkus})`],
                      ['loss', `Loss (${audit.summary.lossSkus})`],
                      ['below_floor', `Below Floor (${audit.summary.belowFloorSkus})`],
                      ['healthy', `Healthy (${audit.summary.healthySkus})`],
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
                <div className="toolbar-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setSelectedIds(
                        new Set(
                          audit.evaluations
                            .filter((e) => e.recommendedPrice !== null)
                            .map((e) => e.variant.variantId),
                        ),
                      )
                    }
                  >
                    Select All Violators
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedIds(new Set())}
                  >
                    Clear Selection
                  </button>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 38 }}>
                        <span className="sku-sub">Pick</span>
                      </th>
                      <th>SKU &amp; Product</th>
                      <th>Applied Rule</th>
                      <th className="num">Price</th>
                      <th className="num">Landed Cost</th>
                      <th className="num">Net Margin</th>
                      <th className="num">Safe Price</th>
                      <th className="num">Delta</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvaluations.map((ev) => {
                      const canApply = ev.recommendedPrice !== null;
                      const marginClass =
                        ev.status === 'loss'
                          ? 'val-loss'
                          : ev.status === 'below_floor'
                            ? 'val-warn'
                            : 'val-good';
                      return (
                        <tr key={ev.variant.variantId}>
                          <td>
                            <input
                              type="checkbox"
                              disabled={!canApply}
                              checked={canApply && selectedIds.has(ev.variant.variantId)}
                              aria-label={`Select ${ev.variant.sku}`}
                              onChange={() => toggleVariant(ev.variant.variantId)}
                            />
                          </td>
                          <td>
                            <div className="sku-title">
                              <span className="mono">{ev.variant.sku}</span> · {ev.variant.productTitle}
                            </div>
                            <div className="sku-sub">
                              {ev.variant.vendor} · {ev.variant.productType} · Base Cost{' '}
                              {fmtMoney(ev.baseUnitCost)}
                            </div>
                          </td>
                          <td>
                            <div>{ev.appliedRuleName}</div>
                            <div className="sku-sub mono">
                              Duty {ev.dutyPct}% · Floor {ev.targetFloorPct}%
                            </div>
                          </td>
                          <td className="num mono">{fmtMoney(ev.variant.price)}</td>
                          <td className="num mono">{fmtMoney(ev.landedCost)}</td>
                          <td className={`num mono ${marginClass}`}>{ev.netMarginPct.toFixed(1)}%</td>
                          <td className="num mono">
                            {ev.recommendedPrice !== null ? fmtMoney(ev.recommendedPrice) : 'Keep'}
                          </td>
                          <td className="num mono">
                            {ev.priceDelta !== null ? `+${fmtMoney(ev.priceDelta)}` : '—'}
                          </td>
                          <td>
                            <span className={`status-pill status-${ev.status}`}>
                              {statusText(ev.status)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredEvaluations.length === 0 && (
                      <tr>
                        <td colSpan={9} className="empty-state">
                          No SKUs match the current status filter.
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
            busy={busy}
            onPreviewCsv={previewSupplierCsv}
            onApplyProposals={async (params) => {
              setBusy(true);
              setNotice(null);
              try {
                const job = await applyReprice(params);
                setNotice({
                  kind: 'good',
                  text: `Applied supplier CSV job (${job.snapshots.length} SKUs) with rollback snapshot ${job.id}.`,
                });
                await loadAll(shock);
              } catch (err) {
                setNotice({
                  kind: 'loss',
                  text: err instanceof Error ? err.message : 'Supplier apply failed.',
                });
              } finally {
                setBusy(false);
              }
            }}
          />
        )}

        {tab === 'history' && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Snapshot-First Reprice History &amp; 1-Click Rollback</h2>
                <p className="panel-sub">
                  Every price or cost write captures exact prior values before mutating Shopify, including partial mid-flight failures.
                </p>
              </div>
            </div>

            {jobs.length === 0 ? (
              <div className="empty-state">No reprice snapshots recorded yet.</div>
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
                            <span className={`status-pill status-${job.status}`}>{job.status}</span>
                          </div>
                          <div className="job-meta mono">
                            {job.id} · {job.snapshots.length} variants · Created{' '}
                            {new Date(job.createdAt).toLocaleString()}
                            {job.revertedAt
                              ? ` · Reverted ${new Date(job.revertedAt).toLocaleString()}`
                              : ''}
                          </div>
                        </div>
                        <div className="toolbar-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setExpandedJobId(isOpen ? null : job.id)}
                          >
                            {isOpen ? 'Hide Diff' : 'Inspect Snapshot'}
                          </button>
                          {job.status !== 'reverted' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => handleRevertJob(job.id)}
                            >
                              <RotateCcw size={13} />
                              1-Click Rollback
                            </button>
                          )}
                        </div>
                      </div>
                      {isOpen && (
                        <div className="table-scroll">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>SKU</th>
                                <th>Product</th>
                                <th className="num">Prior Price</th>
                                <th className="num">Applied Price</th>
                                <th className="num">Prior Cost</th>
                                <th className="num">Applied Cost</th>
                              </tr>
                            </thead>
                            <tbody>
                              {job.snapshots.map((s) => (
                                <tr key={`${job.id}-${s.variantId}`}>
                                  <td className="mono">{s.sku}</td>
                                  <td>{s.productTitle}</td>
                                  <td className="num mono">{fmtMoney(s.priorPrice)}</td>
                                  <td className="num mono">{fmtMoney(s.nextPrice)}</td>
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
                <h2>Plans &amp; Shopify Billing</h2>
                <p className="panel-sub">
                  14-day free trial on all paid plans. Support:{' '}
                  <a href="mailto:05.hanch.it@gmail.com">05.hanch.it@gmail.com</a>
                </p>
              </div>
              <div className="pills">
                <button
                  type="button"
                  className={`pill ${billingInterval === 'EVERY_30_DAYS' ? 'is-active' : ''}`}
                  onClick={() => setBillingInterval('EVERY_30_DAYS')}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`pill ${billingInterval === 'ANNUAL' ? 'is-active' : ''}`}
                  onClick={() => setBillingInterval('ANNUAL')}
                >
                  Annual (2 months free)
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
                          {isCurrent && <span className="chip chip-brand">Current</span>}
                        </div>
                        <div className="plan-price-row">
                          <span className="mono">{price}</span>
                          <span>/mo</span>
                        </div>
                        <ul className="plan-list">
                          <li>Up to {p.maxVariantsPerJob.toLocaleString()} variants / job</li>
                          <li>Up to {p.maxRules} landed-cost rules</li>
                          <li>{p.snapshotRetentionDays}-day rollback snapshots</li>
                          <li>
                            {p.allowAutoReprice
                              ? 'Scheduled FX & tariff auto-repricing'
                              : 'Manual approval queue repricing'}
                          </li>
                          <li>
                            {p.allowMultiMarket
                              ? 'Multi-market & multi-currency floors'
                              : 'Single primary store market'}
                          </li>
                        </ul>
                      </div>
                      {p.key === 'free' ? (
                        <button type="button" className="btn btn-secondary" disabled>
                          {isCurrent ? 'Active Free Tier' : 'Included Free Tier'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                          disabled={busy || isCurrent}
                          onClick={() => handleSubscribe(p.key as BillingTier)}
                        >
                          {isCurrent ? 'Current Plan' : `Start 14-Day Trial (${p.name})`}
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
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm safe repricing">
          <div className="modal-box">
            <div className="panel-head">
              <div>
                <h2>Dry-Run Approval Queue ({selectedProposals.length} SKUs)</h2>
                <p className="panel-sub">
                  A full rollback snapshot will be persisted before applying these safe prices.
                </p>
              </div>
            </div>
            <div className="modal-body">
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Product</th>
                      <th className="num">Prior Price</th>
                      <th className="num">Safe Price</th>
                      <th className="num">Landed Cost</th>
                      <th className="num">Target Floor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProposals.map((p) => (
                      <tr key={p.variantId}>
                        <td className="mono">{p.sku}</td>
                        <td>{p.productTitle}</td>
                        <td className="num mono">{fmtMoney(p.priorPrice)}</td>
                        <td className="num mono val-good">{fmtMoney(p.nextPrice)}</td>
                        <td className="num mono">{fmtMoney(p.landedCost)}</td>
                        <td className="num mono">{p.nextMarginPct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDryRunOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={handleConfirmApply}
              >
                Snapshot &amp; Apply {selectedProposals.length} Prices
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
