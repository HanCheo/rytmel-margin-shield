import { FileSpreadsheet, Play, Upload } from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { SAMPLE_SUPPLIER_CSV } from '../lib/demoData';
import { formatCurrencyAmount, formatPct, t, type Lang } from '../lib/i18n';
import { currencyDecimals } from '../lib/landedCost';
import type { RepriceProposalItem, SupplierDiffResponse } from '../types';

interface SupplierCsvPanelProps {
  lang: Lang;
  shopCurrency: string;
  busy: boolean;
  onPreviewCsv: (csvText: string) => Promise<SupplierDiffResponse>;
  onApplyProposals: (params: {
    label: string;
    source: 'supplier_csv';
    updateUnitCost: boolean;
    proposals: RepriceProposalItem[];
  }) => Promise<boolean>;
}

export function SupplierCsvPanel({
  lang,
  shopCurrency,
  busy,
  onPreviewCsv,
  onApplyProposals,
}: SupplierCsvPanelProps) {
  const [csvText, setCsvText] = useState(SAMPLE_SUPPLIER_CSV);
  const [diff, setDiff] = useState<SupplierDiffResponse | null>(null);
  const [updateUnitCost, setUpdateUnitCost] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleRunDiff() {
    if (!csvText.trim()) return;
    const res = await onPreviewCsv(csvText);
    setDiff(res);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  }

  const proposals = useMemo<
    Array<RepriceProposalItem & { priorCostCurrency: string; nextCostCurrency: string }>
  >(() => {
    const tol = currencyDecimals(shopCurrency) === 0 ? 0.5 : 0.005;
    const actionable =
      diff?.items.filter(
        (i) =>
          i.matched &&
          i.variantId &&
          i.productId &&
          i.inventoryItemId &&
          i.currentPrice !== null,
      ) ?? [];
    return actionable
      .filter((i) => i.recommendedPrice !== null || updateUnitCost)
      .map((i) => {
        const nextPrice = i.recommendedPrice ?? i.currentPrice!;
        const nextCompareAtPrice =
          i.compareAtPrice !== null && i.compareAtPrice <= nextPrice + tol
            ? null
            : i.compareAtPrice;
        const priorCostCurrency = i.priorUnitCostCurrency ?? i.ruleCurrency ?? shopCurrency;
        return {
          productId: i.productId!,
          variantId: i.variantId!,
          inventoryItemId: i.inventoryItemId!,
          sku: i.sku,
          productTitle: i.productTitle,
          variantTitle: i.variantTitle || 'Default Title',
          priorPrice: i.currentPrice!,
          nextPrice,
          priorCompareAtPrice: i.compareAtPrice,
          nextCompareAtPrice,
          priorUnitCost: i.priorUnitCost ?? i.nextUnitCost,
          nextUnitCost: i.nextUnitCost,
          unitCostCurrency: i.supplierCurrency,
          priorMarginPct: i.priorMarginPct ?? 0,
          nextMarginPct: i.postRepriceMarginPct ?? i.nextMarginPct ?? 0,
          landedCost: i.nextLandedCost ?? i.nextUnitCost,
          priorCostCurrency,
          nextCostCurrency: i.supplierCurrency,
        };
      });
  }, [diff, updateUnitCost, shopCurrency]);

  async function handleConfirmApplyDiff() {
    if (proposals.length === 0) return;
    const payloadProposals: RepriceProposalItem[] = proposals.map(
      ({ priorCostCurrency: _p, nextCostCurrency: _n, ...item }) => item,
    );
    const ok = await onApplyProposals({
      label: t(lang, 'job_label_supplier', { count: payloadProposals.length }),
      source: 'supplier_csv',
      updateUnitCost,
      proposals: payloadProposals,
    });
    if (!ok) return;
    setConfirmOpen(false);
    const refreshed = await onPreviewCsv(csvText);
    setDiff(refreshed);
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{t(lang, 'supplier_title')}</h2>
          <p className="panel-sub">{t(lang, 'supplier_sub')}</p>
        </div>
        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCsvText(SAMPLE_SUPPLIER_CSV)}
          >
            <FileSpreadsheet size={14} />
            {t(lang, 'btn_load_sample_csv')}
          </button>
          <label className="btn btn-secondary btn-sm" style={{ position: 'relative' }}>
            <Upload size={14} />
            <span>{t(lang, 'btn_upload_csv')}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
            />
          </label>
        </div>
      </div>

      <div className="panel-body">
        <div className="field">
          <label htmlFor="supplier-csv-input">{t(lang, 'lbl_supplier_csv')}</label>
          <textarea
            id="supplier-csv-input"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="SKU,New Cost"
          />
        </div>
        <div className="toolbar-actions" style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <label className="check-field">
            <input
              type="checkbox"
              checked={updateUnitCost}
              onChange={(e) => setUpdateUnitCost(e.target.checked)}
            />
            <span>{t(lang, 'lbl_update_unit_cost')}</span>
          </label>
          <div className="toolbar-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !csvText.trim()}
              onClick={handleRunDiff}
            >
              <Play size={14} />
              {t(lang, 'btn_preview_diff')}
            </button>
            {diff && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || proposals.length === 0}
                onClick={() => setConfirmOpen(true)}
              >
                {t(lang, 'btn_apply_matched', { count: proposals.length })}
              </button>
            )}
          </div>
        </div>
      </div>

      {diff && (
        <>
          <div className="fx-strip">
            <span className="chip chip-good">
              {t(lang, 'chip_matched', { count: diff.matchedCount })}
            </span>
            <span className="chip">
              {t(lang, 'chip_unmatched', { count: diff.unmatchedCount })}
            </span>
            {diff.errors.length > 0 && (
              <span className="status-pill status-loss">
                {t(lang, 'chip_parse_warnings', { count: diff.errors.length })}
              </span>
            )}
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t(lang, 'th_sku')}</th>
                  <th>{t(lang, 'th_product')}</th>
                  <th className="num">{t(lang, 'th_prior_cost')}</th>
                  <th className="num">{t(lang, 'th_new_cost')}</th>
                  <th className="num">{t(lang, 'th_new_landed')}</th>
                  <th className="num">{t(lang, 'th_margin_shift')}</th>
                  <th className="num">{t(lang, 'th_safe')}</th>
                  <th>{t(lang, 'th_status')}</th>
                </tr>
              </thead>
              <tbody>
                {diff.items.map((item, idx) => {
                  const priorCurr = item.priorUnitCostCurrency ?? item.ruleCurrency ?? shopCurrency;
                  return (
                  <tr key={`${item.sku}-${idx}`}>
                    <td className="mono">{item.sku}</td>
                    <td>
                      <div>{item.matched ? item.productTitle : t(lang, 'status_unmatched')}</div>
                      {item.currencyMismatch && item.ruleCurrency && (
                        <span className="status-pill status-below_floor" style={{ marginTop: 4 }}>
                          {t(lang, 'chip_currency_mismatch', {
                            csv: item.supplierCurrency,
                            rule: item.ruleCurrency,
                          })}
                        </span>
                      )}
                    </td>
                    <td className="num mono">
                      {item.priorUnitCost !== null
                        ? `${formatCurrencyAmount(item.priorUnitCost, priorCurr)} ${priorCurr}`
                        : '—'}
                    </td>
                    <td className="num mono">
                      {formatCurrencyAmount(item.nextUnitCost, item.supplierCurrency)}{' '}
                      {item.supplierCurrency}
                    </td>
                    <td className="num mono">
                      {item.nextLandedCost !== null
                        ? formatCurrencyAmount(item.nextLandedCost, shopCurrency)
                        : '—'}
                    </td>
                    <td className="num mono">
                      {item.priorMarginPct !== null && item.nextMarginPct !== null
                        ? `${formatPct(item.priorMarginPct)} → ${formatPct(item.nextMarginPct)}`
                        : '—'}
                    </td>
                    <td className="num mono">
                      {item.recommendedPrice !== null
                        ? formatCurrencyAmount(item.recommendedPrice, shopCurrency)
                        : t(lang, 'keep_label')}
                    </td>
                    <td>
                      <span className={`status-pill status-${item.status}`}>
                        {item.status === 'below_floor'
                          ? t(lang, 'status_below_floor')
                          : item.status === 'loss'
                            ? t(lang, 'status_loss')
                            : item.status === 'healthy'
                              ? t(lang, 'status_healthy')
                              : t(lang, 'status_unmatched')}
                      </span>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {confirmOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'supplier_modal_title', { count: proposals.length })}
        >
          <div className="modal-box">
            <div className="panel-head">
              <div>
                <h2>{t(lang, 'supplier_modal_title', { count: proposals.length })}</h2>
                <p className="panel-sub">{t(lang, 'supplier_modal_sub')}</p>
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
                      {updateUnitCost && <th className="num">{t(lang, 'th_cost_change')}</th>}
                      <th className="num">{t(lang, 'th_landed')}</th>
                      <th className="num">{t(lang, 'th_new_margin')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proposals.map((p) => (
                      <tr key={p.variantId}>
                        <td className="mono">{p.sku}</td>
                        <td>{p.productTitle}</td>
                        <td className="num mono">
                          {formatCurrencyAmount(p.priorPrice, shopCurrency)}
                        </td>
                        <td className="num mono val-good">
                          {formatCurrencyAmount(p.nextPrice, shopCurrency)}
                        </td>
                        {updateUnitCost && (
                          <td className="num mono">
                            {formatCurrencyAmount(p.priorUnitCost, p.priorCostCurrency)} →{' '}
                            {formatCurrencyAmount(p.nextUnitCost, p.nextCostCurrency)}
                          </td>
                        )}
                        <td className="num mono">
                          {formatCurrencyAmount(p.landedCost, shopCurrency)}
                        </td>
                        <td className="num mono val-good">{formatPct(p.nextMarginPct)}</td>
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
                onClick={() => setConfirmOpen(false)}
              >
                {t(lang, 'btn_cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || proposals.length === 0}
                onClick={() => void handleConfirmApplyDiff()}
              >
                {t(lang, 'btn_snapshot_apply', { count: proposals.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
