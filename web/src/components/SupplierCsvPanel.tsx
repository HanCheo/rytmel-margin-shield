import { useMemo, useState, type ChangeEvent } from 'react';
import { SAMPLE_SUPPLIER_CSV } from '../lib/demoData';
import { formatCurrencyAmount, formatPct, t, type Lang } from '../lib/i18n';
import { currencyDecimals } from '../lib/landedCost';
import type { MarginEvaluation, RepriceProposalItem, SupplierDiffResponse } from '../types';
import {
  PolarisCheckbox,
  PolarisModal,
  PolarisTextArea,
  ProductThumbnail,
} from './PolarisPrimitives';

interface SupplierCsvPanelProps {
  lang: Lang;
  shopCurrency: string;
  evaluations?: MarginEvaluation[];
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
  evaluations = [],
  busy,
  onPreviewCsv,
  onApplyProposals,
}: SupplierCsvPanelProps) {
  const [csvText, setCsvText] = useState(SAMPLE_SUPPLIER_CSV);
  const [diff, setDiff] = useState<SupplierDiffResponse | null>(null);
  const [updateUnitCost, setUpdateUnitCost] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const imageByVariantId = useMemo(
    () => new Map(evaluations.map((e) => [e.variant.variantId, e.variant.imageUrl ?? null])),
    [evaluations],
  );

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
    <div className="page-stack">
      <s-section heading={t(lang, 'supplier_title')} subheading={t(lang, 'supplier_sub')}>
        <s-button
          slot="secondary-actions"
          variant="secondary"
          icon="file"
          onClick={() => setCsvText(SAMPLE_SUPPLIER_CSV)}
        >
          {t(lang, 'btn_load_sample_csv')}
        </s-button>
        <div className="page-stack">
          <div className="table-filters-bottom">
            <span className="file-upload-wrap">
              <s-button variant="secondary" icon="upload">
                {t(lang, 'btn_upload_csv')}
              </s-button>
              <input
                type="file"
                accept=".csv,text/csv"
                aria-label={t(lang, 'btn_upload_csv')}
                className="file-upload-input"
                onChange={handleFileChange}
              />
            </span>
            <PolarisCheckbox
              id="supplier-update-unit-cost"
              label={t(lang, 'lbl_update_unit_cost')}
              checked={updateUnitCost}
              onChange={setUpdateUnitCost}
            />
          </div>

          <PolarisTextArea
            id="supplier-csv-input"
            label={t(lang, 'lbl_supplier_csv')}
            value={csvText}
            placeholder="SKU,New Cost"
            rows={7}
            onChange={setCsvText}
          />

          <div className="filter-actions-row">
            <s-button
              variant="primary"
              icon="play"
              disabled={busy || !csvText.trim() || undefined}
              onClick={() => void handleRunDiff()}
            >
              {t(lang, 'btn_preview_diff')}
            </s-button>
            {diff && (
              <s-button
                variant="secondary"
                disabled={busy || proposals.length === 0 || undefined}
                onClick={() => setConfirmOpen(true)}
              >
                {t(lang, 'btn_apply_matched', { count: proposals.length })}
              </s-button>
            )}
          </div>
        </div>
      </s-section>

      {diff && (
        <s-section padding="none" accessibilityLabel={t(lang, 'aria_supplier_diff')}>
          <div className="fx-bar">
            <div className="filter-pills-row">
              <s-badge tone="success">
                {t(lang, 'chip_matched', { count: diff.matchedCount })}
              </s-badge>
              <s-badge tone="neutral">
                {t(lang, 'chip_unmatched', { count: diff.unmatchedCount })}
              </s-badge>
              {diff.errors.length > 0 && (
                <s-badge tone="critical">
                  {t(lang, 'chip_parse_warnings', { count: diff.errors.length })}
                </s-badge>
              )}
            </div>
          </div>

          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">{t(lang, 'th_sku_product')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_prior_cost')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_new_cost')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_new_landed')}</s-table-header>
              <s-table-header format="numeric">{t(lang, 'th_margin_shift')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_safe')}</s-table-header>
              <s-table-header>{t(lang, 'th_status')}</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {diff.items.map((item, idx) => {
                const priorCurr = item.priorUnitCostCurrency ?? item.ruleCurrency ?? shopCurrency;
                const thumbSrc = item.variantId ? imageByVariantId.get(item.variantId) : null;
                const badgeTone =
                  item.status === 'loss'
                    ? 'critical'
                    : item.status === 'below_floor'
                      ? 'warning'
                      : item.status === 'healthy'
                        ? 'success'
                        : 'neutral';
                return (
                  <s-table-row key={`${item.sku}-${idx}`}>
                    <s-table-cell>
                      <div className="sku-cell">
                        <ProductThumbnail
                          src={thumbSrc}
                          alt={item.matched ? item.productTitle : item.sku}
                        />
                        <div className="sku-identity">
                          <span className="sku-primary">
                            <span className="tabular">{item.sku}</span> ·{' '}
                            {item.matched ? item.productTitle : t(lang, 'status_unmatched')}
                          </span>
                          {item.currencyMismatch && item.ruleCurrency && (
                            <span className="sku-secondary">
                              <s-badge tone="warning">
                                {t(lang, 'chip_currency_mismatch', {
                                  csv: item.supplierCurrency,
                                  rule: item.ruleCurrency,
                                })}
                              </s-badge>
                            </span>
                          )}
                        </div>
                      </div>
                    </s-table-cell>
                    <s-table-cell>
                      <span className="tabular">
                        {item.priorUnitCost !== null
                          ? `${formatCurrencyAmount(item.priorUnitCost, priorCurr)} ${priorCurr}`
                          : '—'}
                      </span>
                    </s-table-cell>
                    <s-table-cell>
                      <span className="tabular">
                        {formatCurrencyAmount(item.nextUnitCost, item.supplierCurrency)}{' '}
                        {item.supplierCurrency}
                      </span>
                    </s-table-cell>
                    <s-table-cell>
                      <span className="tabular">
                        {item.nextLandedCost !== null
                          ? formatCurrencyAmount(item.nextLandedCost, shopCurrency)
                          : '—'}
                      </span>
                    </s-table-cell>
                    <s-table-cell>
                      <span className="tabular">
                        {item.priorMarginPct !== null && item.nextMarginPct !== null
                          ? `${formatPct(item.priorMarginPct)} → ${formatPct(item.nextMarginPct)}`
                          : '—'}
                      </span>
                    </s-table-cell>
                    <s-table-cell>
                      <span className="tabular">
                        {item.recommendedPrice !== null
                          ? formatCurrencyAmount(item.recommendedPrice, shopCurrency)
                          : t(lang, 'keep_label')}
                      </span>
                    </s-table-cell>
                    <s-table-cell>
                      <s-badge tone={badgeTone}>
                        {item.status === 'below_floor'
                          ? t(lang, 'status_below_floor')
                          : item.status === 'loss'
                            ? t(lang, 'status_loss')
                            : item.status === 'healthy'
                              ? t(lang, 'status_healthy')
                              : t(lang, 'status_unmatched')}
                      </s-badge>
                    </s-table-cell>
                  </s-table-row>
                );
              })}
            </s-table-body>
          </s-table>
        </s-section>
      )}

      <PolarisModal
        open={confirmOpen}
        heading={t(lang, 'supplier_modal_title', { count: proposals.length })}
        size="large"
        onClose={() => setConfirmOpen(false)}
        secondaryActions={
          <s-button
            slot="secondary-actions"
            variant="secondary"
            onClick={() => setConfirmOpen(false)}
          >
            {t(lang, 'btn_cancel')}
          </s-button>
        }
        primaryAction={
          <s-button
            slot="primary-action"
            variant="primary"
            disabled={busy || proposals.length === 0 || undefined}
            onClick={() => void handleConfirmApplyDiff()}
          >
            {t(lang, 'btn_snapshot_apply', { count: proposals.length })}
          </s-button>
        }
      >
        <div className="page-stack">
          <s-text color="subdued">{t(lang, 'supplier_modal_sub')}</s-text>
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">{t(lang, 'th_sku')}</s-table-header>
              <s-table-header>{t(lang, 'th_product')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_prior_price')}</s-table-header>
              <s-table-header format="currency">{t(lang, 'th_new_price')}</s-table-header>
              {updateUnitCost && (
                <s-table-header format="currency">{t(lang, 'th_cost_change')}</s-table-header>
              )}
              <s-table-header format="currency">{t(lang, 'th_landed')}</s-table-header>
              <s-table-header format="numeric">{t(lang, 'th_new_margin')}</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {proposals.map((p) => (
                <s-table-row key={p.variantId}>
                  <s-table-cell>
                    <span className="tabular">{p.sku}</span>
                  </s-table-cell>
                  <s-table-cell>{p.productTitle}</s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{formatCurrencyAmount(p.priorPrice, shopCurrency)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular tone-success">
                      {formatCurrencyAmount(p.nextPrice, shopCurrency)}
                    </span>
                  </s-table-cell>
                  {updateUnitCost && (
                    <s-table-cell>
                      <span className="tabular">
                        {formatCurrencyAmount(p.priorUnitCost, p.priorCostCurrency)} →{' '}
                        {formatCurrencyAmount(p.nextUnitCost, p.nextCostCurrency)}
                      </span>
                    </s-table-cell>
                  )}
                  <s-table-cell>
                    <span className="tabular">{formatCurrencyAmount(p.landedCost, shopCurrency)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular tone-success">{formatPct(p.nextMarginPct)}</span>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </div>
      </PolarisModal>
    </div>
  );
}
