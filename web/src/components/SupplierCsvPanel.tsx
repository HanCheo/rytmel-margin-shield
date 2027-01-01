import { FileSpreadsheet, Play, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { SAMPLE_SUPPLIER_CSV } from '../lib/demoData';
import type { RepriceProposalItem, SupplierDiffResponse } from '../types';

interface SupplierCsvPanelProps {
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
      .map((i) => ({
        productId: i.productId!,
        variantId: i.variantId!,
        inventoryItemId: i.inventoryItemId!,
        sku: i.sku,
        productTitle: i.productTitle,
        variantTitle: 'Default Title',
        priorPrice: i.currentPrice!,
        nextPrice: i.recommendedPrice ?? i.currentPrice!,
        priorCompareAtPrice: i.compareAtPrice,
        nextCompareAtPrice: i.compareAtPrice,
        priorUnitCost: i.priorUnitCost ?? i.nextUnitCost,
        nextUnitCost: i.nextUnitCost,
        priorMarginPct: i.priorMarginPct ?? 0,
        nextMarginPct: i.nextMarginPct ?? 0,
        landedCost: i.nextLandedCost ?? i.nextUnitCost,
      }));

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
          <h2>Supplier Cost CSV Diff &amp; Dry-Run</h2>
          <p className="panel-sub">
            Compare incoming vendor cost sheets against your live Shopify SKUs and landed-cost rules before changing prices.
          </p>
        </div>
        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCsvText(SAMPLE_SUPPLIER_CSV)}
          >
            <FileSpreadsheet size={14} />
            Load Sample Cost Hike CSV
          </button>
          <label className="btn btn-secondary btn-sm" style={{ position: 'relative' }}>
            <Upload size={14} />
            <span>Upload CSV</span>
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
          <label htmlFor="supplier-csv-input">Supplier CSV (SKU + New Cost columns)</label>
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
            <span>Also update Shopify product cost per item</span>
          </label>
          <div className="toolbar-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !csvText.trim()}
              onClick={handleRunDiff}
            >
              <Play size={14} />
              Preview Supplier Diff
            </button>
            {diff && actionable.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={handleApplyDiff}
              >
                Snapshot &amp; Apply {actionable.length} Matched SKUs
              </button>
            )}
          </div>
        </div>
      </div>

      {diff && (
        <>
          <div className="fx-strip">
            <span className="chip chip-good">Matched: {diff.matchedCount}</span>
            <span className="chip">Unmatched: {diff.unmatchedCount}</span>
            {diff.errors.length > 0 && (
              <span className="status-pill status-loss">Parse warnings: {diff.errors.length}</span>
            )}
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th className="num">Prior Cost</th>
                  <th className="num">New Cost</th>
                  <th className="num">New Landed</th>
                  <th className="num">Margin Shift</th>
                  <th className="num">Safe Price</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {diff.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="mono">{item.sku}</td>
                    <td>{item.productTitle}</td>
                    <td className="num mono">
                      {item.priorUnitCost !== null ? `$${item.priorUnitCost.toFixed(2)}` : '—'}
                    </td>
                    <td className="num mono">${item.nextUnitCost.toFixed(2)}</td>
                    <td className="num mono">
                      {item.nextLandedCost !== null ? `$${item.nextLandedCost.toFixed(2)}` : '—'}
                    </td>
                    <td className="num mono">
                      {item.priorMarginPct !== null && item.nextMarginPct !== null
                        ? `${item.priorMarginPct.toFixed(1)}% → ${item.nextMarginPct.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="num mono">
                      {item.recommendedPrice !== null ? `$${item.recommendedPrice.toFixed(2)}` : 'Keep'}
                    </td>
                    <td>
                      <span className={`status-pill status-${item.status}`}>
                        {item.status === 'below_floor'
                          ? 'Below Floor'
                          : item.status === 'loss'
                            ? 'Loss'
                            : item.status === 'healthy'
                              ? 'Healthy'
                              : 'Unmatched'}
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
