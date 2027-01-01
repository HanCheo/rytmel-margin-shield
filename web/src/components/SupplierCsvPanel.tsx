import { FileSpreadsheet, Play, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { SAMPLE_SUPPLIER_CSV } from '../lib/demoData';
import { formatCurrencyAmount, t, type Lang } from '../lib/i18n';
import type { RepriceProposalItem, SupplierDiffResponse } from '../types';

interface SupplierCsvPanelProps {
  lang: Lang;
  busy: boolean;
  onPreviewCsv: (csvText: string) => Promise<SupplierDiffResponse>;
  onApplyProposals: (params: {
    label: string;
    source: 'supplier_csv';
    updateUnitCost: boolean;
    proposals: RepriceProposalItem[];
  }) => Promise<void>;
}

export function SupplierCsvPanel({
  lang,
  busy,
  onPreviewCsv,
  onApplyProposals,
}: SupplierCsvPanelProps) {
  const [csvText, setCsvText] = useState(SAMPLE_SUPPLIER_CSV);
  const [diff, setDiff] = useState<SupplierDiffResponse | null>(null);
  const [updateUnitCost, setUpdateUnitCost] = useState(true);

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

  const actionable =
    diff?.items.filter(
      (i) => i.matched && i.variantId && i.productId && i.inventoryItemId && i.currentPrice !== null,
    ) ?? [];

  async function handleApplyDiff() {
    const proposals: RepriceProposalItem[] = actionable
      .filter((i) => i.recommendedPrice !== null || updateUnitCost)
      .map((i) => {
        const nextPrice = i.recommendedPrice ?? i.currentPrice!;
        const nextCompareAtPrice =
          i.compareAtPrice !== null && i.compareAtPrice <= nextPrice + 0.005
            ? null
            : i.compareAtPrice;
        return {
          productId: i.productId!,
          variantId: i.variantId!,
          inventoryItemId: i.inventoryItemId!,
          sku: i.sku,
          productTitle: i.productTitle,
          variantTitle: 'Default Title',
          priorPrice: i.currentPrice!,
          nextPrice,
          priorCompareAtPrice: i.compareAtPrice,
          nextCompareAtPrice,
          priorUnitCost: i.priorUnitCost ?? i.nextUnitCost,
          nextUnitCost: i.nextUnitCost,
          priorMarginPct: i.priorMarginPct ?? 0,
          nextMarginPct: i.nextMarginPct ?? 0,
          landedCost: i.nextLandedCost ?? i.nextUnitCost,
        };
      });

    if (proposals.length === 0) return;
    await onApplyProposals({
      label: `Supplier CSV Update (${proposals.length} SKUs)`,
      source: 'supplier_csv',
      updateUnitCost,
      proposals,
    });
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
            {diff && actionable.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={handleApplyDiff}
              >
                {t(lang, 'btn_apply_matched', { count: actionable.length })}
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
                {diff.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="mono">{item.sku}</td>
                    <td>{item.productTitle}</td>
                    <td className="num mono">
                      {item.priorUnitCost !== null
                        ? `${formatCurrencyAmount(item.priorUnitCost, item.supplierCurrency)} ${item.supplierCurrency}`
                        : '—'}
                    </td>
                    <td className="num mono">
                      {formatCurrencyAmount(item.nextUnitCost, item.supplierCurrency)}{' '}
                      {item.supplierCurrency}
                    </td>
                    <td className="num mono">
                      {item.nextLandedCost !== null ? `$${item.nextLandedCost.toFixed(2)}` : '—'}
                    </td>
                    <td className="num mono">
                      {item.priorMarginPct !== null && item.nextMarginPct !== null
                        ? `${item.priorMarginPct.toFixed(1)}% → ${item.nextMarginPct.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="num mono">
                      {item.recommendedPrice !== null
                        ? `$${item.recommendedPrice.toFixed(2)}`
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
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
