import { useMemo, useState } from 'react';
import { formatCurrencyAmount, formatPct, t, type Lang } from '../lib/i18n';
import {
  applyRounding,
  currencyDecimals,
  defaultPaymentFeeFixed,
  roundCurrency,
  roundMoney,
} from '../lib/landedCost';
import type { CostRule, FxRates, MarginEvaluation, PlanLimits, RoundingMode } from '../types';
import {
  PolarisCombobox,
  PolarisNumberField,
  PolarisSearchField,
  ProductThumbnail,
} from './PolarisPrimitives';

interface MarketConfig {
  code: 'US' | 'EU' | 'UK' | 'JP' | 'CA';
  name: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD';
  symbol: string;
  decimals: 0 | 2;
  vatPct: number;
  dutySurchargePct: number;
  rounding: RoundingMode;
}

const DEFAULT_MARKETS: MarketConfig[] = [
  {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    symbol: '$',
    decimals: 2,
    vatPct: 0,
    dutySurchargePct: 0,
    rounding: '.99',
  },
  {
    code: 'EU',
    name: 'European Union',
    currency: 'EUR',
    symbol: '€',
    decimals: 2,
    vatPct: 20,
    dutySurchargePct: 4,
    rounding: '.99',
  },
  {
    code: 'UK',
    name: 'United Kingdom',
    currency: 'GBP',
    symbol: '£',
    decimals: 2,
    vatPct: 20,
    dutySurchargePct: 3,
    rounding: '.99',
  },
  {
    code: 'JP',
    name: 'Japan',
    currency: 'JPY',
    symbol: '¥',
    decimals: 0,
    vatPct: 10,
    dutySurchargePct: 5,
    rounding: '.00',
  },
  {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    symbol: 'CA$',
    decimals: 2,
    vatPct: 5,
    dutySurchargePct: 3,
    rounding: '.99',
  },
];

const FALLBACK_FX: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  CNY: 7.25,
  JPY: 155.2,
  CAD: 1.38,
  AUD: 1.54,
  KRW: 1395,
  CHF: 0.88,
  MXN: 17.8,
  SEK: 10.6,
  NOK: 10.9,
  DKK: 6.87,
  SGD: 1.34,
  HKD: 7.81,
  NZD: 1.67,
};

interface MarketsPanelProps {
  lang: Lang;
  evaluations: MarginEvaluation[];
  rules: CostRule[];
  fx: FxRates;
  limits: PlanLimits;
  mode: 'demo' | 'live';
  busy: boolean;
  onSwitchToMultiMarket: () => Promise<void>;
  onOpenBilling: () => void;
}

function formatLocalPrice(value: number | null, market: MarketConfig): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return (
    market.symbol +
    value.toLocaleString('en-US', {
      minimumFractionDigits: market.decimals,
      maximumFractionDigits: market.decimals,
    })
  );
}

function computeMarketMarginPct(
  grossUsd: number,
  landedUsd: number,
  vatPct: number,
  feePct: number,
  feeFixed: number,
): number {
  if (!Number.isFinite(grossUsd) || grossUsd <= 0) return -100;
  const exTaxUsd = grossUsd / (1 + vatPct / 100);
  if (exTaxUsd <= 0) return -100;
  const netRevUsd = exTaxUsd - grossUsd * (feePct / 100) - feeFixed;
  return roundMoney(((netRevUsd - landedUsd) / exTaxUsd) * 100);
}

function solveLocalSafePrice(params: {
  landedUsd: number;
  floorPct: number;
  vatPct: number;
  feePct: number;
  feeFixed: number;
  fxRate: number;
  rounding: RoundingMode;
  decimals: 0 | 2;
}): number | null {
  const { landedUsd, floorPct, vatPct, feePct, feeFixed, fxRate, rounding, decimals } = params;
  const denom = (1 - floorPct / 100) / (1 + vatPct / 100) - feePct / 100;
  if (!Number.isFinite(denom) || denom <= 0.01) return null;
  const rawGrossUsd = (landedUsd + feeFixed) / denom;
  const rawLocal = rawGrossUsd * fxRate;
  let roundedLocal = applyRounding(rawLocal, rounding, decimals);

  const checkMargin = computeMarketMarginPct(
    roundedLocal / fxRate,
    landedUsd,
    vatPct,
    feePct,
    feeFixed,
  );
  if (checkMargin + 0.0001 < floorPct) {
    const step = rounding === 'none' ? (decimals === 0 ? 1 : 0.01) : decimals === 0 ? 100 : 1;
    roundedLocal = roundCurrency(roundedLocal + step, decimals);
  }
  return roundedLocal;
}

function csvEscape(v: string | number): string {
  let s = String(v);
  if (/^\s*[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s.trim())) {
    s = "'" + s;
  }
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function MarketsPanel({
  lang,
  evaluations,
  rules,
  fx,
  limits,
  mode,
  busy,
  onSwitchToMultiMarket,
  onOpenBilling,
}: MarketsPanelProps) {
  const [markets, setMarkets] = useState<MarketConfig[]>(DEFAULT_MARKETS);
  const [activeCode, setActiveCode] = useState<MarketConfig['code']>('EU');
  const [search, setSearch] = useState('');

  const ruleById = useMemo(() => new Map(rules.map((r) => [r.id, r])), [rules]);
  const activeMarket = useMemo(
    () => markets.find((m) => m.code === activeCode) ?? markets[0],
    [markets, activeCode],
  );

  const storeCurrency = (fx.base || 'USD').toUpperCase();
  const storeDecimals = currencyDecimals(storeCurrency);

  function getFxRate(currency: MarketConfig['currency']): number {
    if (currency === storeCurrency) return 1;
    const live = fx.rates[currency];
    if (typeof live === 'number' && Number.isFinite(live) && live > 0) return live;
    const targetUsd = FALLBACK_FX[currency] ?? 1;
    const baseUsd = FALLBACK_FX[storeCurrency] ?? 1;
    return targetUsd / baseUsd;
  }

  function updateActiveMarket(patch: Partial<MarketConfig>) {
    setMarkets((prev) =>
      prev.map((m) => (m.code === activeMarket.code ? { ...m, ...patch } : m)),
    );
  }

  const marketSummaries = useMemo(() => {
    return markets.map((m) => {
      const fxRate = getFxRate(m.currency);
      let needReprice = 0;
      let totalLiftPct = 0;

      for (const ev of evaluations) {
        const rule = ev.appliedRuleId ? ruleById.get(ev.appliedRuleId) : null;
        const feePct = rule?.paymentFeePct ?? 2.9;
        const feeFixed = rule?.paymentFeeFixed ?? defaultPaymentFeeFixed(storeCurrency);
        const marketLandedUsd = roundCurrency(
          ev.landedCost +
            ev.baseUnitCost * ev.fxMultiplier * (1 + ev.fxBufferPct / 100) * (m.dutySurchargePct / 100),
          storeDecimals,
        );
        const currentLocal = roundCurrency(ev.variant.price * fxRate, m.decimals);
        const currentMargin = computeMarketMarginPct(
          ev.variant.price,
          marketLandedUsd,
          m.vatPct,
          feePct,
          feeFixed,
        );
        const safeLocal = solveLocalSafePrice({
          landedUsd: marketLandedUsd,
          floorPct: ev.targetFloorPct,
          vatPct: m.vatPct,
          feePct,
          feeFixed,
          fxRate,
          rounding: m.rounding,
          decimals: m.decimals,
        });
        if (currentMargin < ev.targetFloorPct && safeLocal !== null && safeLocal > currentLocal) {
          needReprice++;
          if (currentLocal > 0) {
            totalLiftPct += ((safeLocal - currentLocal) / currentLocal) * 100;
          }
        }
      }

      return {
        market: m,
        fxRate,
        needReprice,
        avgLiftPct: needReprice > 0 ? totalLiftPct / needReprice : 0,
      };
    });
  }, [markets, evaluations, ruleById, fx, storeCurrency, storeDecimals]);

  const rows = useMemo(() => {
    const fxRate = getFxRate(activeMarket.currency);
    const q = search.trim().toLowerCase();

    return evaluations
      .filter((ev) => {
        if (!q) return true;
        const hay = `${ev.variant.sku} ${ev.variant.productTitle} ${ev.variant.vendor} ${ev.variant.productType}`.toLowerCase();
        return hay.includes(q);
      })
      .map((ev) => {
        const rule = ev.appliedRuleId ? ruleById.get(ev.appliedRuleId) : null;
        const feePct = rule?.paymentFeePct ?? 2.9;
        const feeFixed = rule?.paymentFeeFixed ?? defaultPaymentFeeFixed(storeCurrency);
        const marketLandedUsd = roundCurrency(
          ev.landedCost +
            ev.baseUnitCost *
              ev.fxMultiplier *
              (1 + ev.fxBufferPct / 100) *
              (activeMarket.dutySurchargePct / 100),
          storeDecimals,
        );
        const marketLandedLocal = roundCurrency(marketLandedUsd * fxRate, activeMarket.decimals);
        const currentLocal = roundCurrency(ev.variant.price * fxRate, activeMarket.decimals);
        const currentMarginPct = computeMarketMarginPct(
          ev.variant.price,
          marketLandedUsd,
          activeMarket.vatPct,
          feePct,
          feeFixed,
        );
        const solvedLocal = solveLocalSafePrice({
          landedUsd: marketLandedUsd,
          floorPct: ev.targetFloorPct,
          vatPct: activeMarket.vatPct,
          feePct,
          feeFixed,
          fxRate,
          rounding: activeMarket.rounding,
          decimals: activeMarket.decimals,
        });

        const unsolvable = solvedLocal === null;
        const needsUpdate =
          currentMarginPct < ev.targetFloorPct && solvedLocal !== null && solvedLocal > currentLocal;
        const recommendedLocal = needsUpdate ? solvedLocal : currentLocal;
        const rawCompareAtLocal =
          ev.variant.compareAtPrice !== null
            ? activeMarket.decimals === 0
              ? Math.round(ev.variant.compareAtPrice * fxRate)
              : roundMoney(ev.variant.compareAtPrice * fxRate)
            : null;
        const localTol = activeMarket.decimals === 0 ? 0.5 : 0.005;
        const compareAtLocal =
          rawCompareAtLocal !== null && rawCompareAtLocal > recommendedLocal + localTol
            ? rawCompareAtLocal
            : null;
        const projectedMarginPct = computeMarketMarginPct(
          recommendedLocal / fxRate,
          marketLandedUsd,
          activeMarket.vatPct,
          feePct,
          feeFixed,
        );
        const displayMarginPct = Math.abs(currentMarginPct) < 0.05 ? 0 : currentMarginPct;
        const status: 'loss' | 'below_floor' | 'healthy' =
          displayMarginPct < 0
            ? 'loss'
            : currentMarginPct < ev.targetFloorPct
              ? 'below_floor'
              : 'healthy';

        return {
          ev,
          marketLandedLocal,
          currentLocal,
          currentMarginPct,
          recommendedLocal,
          compareAtLocal,
          projectedMarginPct,
          unsolvable,
          needsUpdate,
          status,
        };
      })
      .sort((a, b) => a.currentMarginPct - b.currentMarginPct);
  }, [evaluations, activeMarket, ruleById, fx, search, storeCurrency, storeDecimals]);

  const activeFxRate = getFxRate(activeMarket.currency);
  const mathImpossible = useMemo(() => rows.some((r) => r.unsolvable), [rows]);

  const roundingOptions = [
    { value: '.99', label: activeMarket.decimals === 0 ? t(lang, 'opt_jpy_99') : '.99' },
    { value: '.95', label: activeMarket.decimals === 0 ? t(lang, 'opt_jpy_95') : '.95' },
    { value: '.00', label: activeMarket.decimals === 0 ? t(lang, 'opt_jpy_00') : '.00' },
    { value: 'none', label: t(lang, 'opt_exact') },
  ];

  function handleExportCsv() {
    if (!limits.allowMultiMarket) return;
    const optionParts = rows.map((r) => {
      const rawTitle = (r.ev.variant.variantTitle || '').trim();
      if (!rawTitle || rawTitle === 'Default Title') return ['Default Title'];
      return rawTitle
        .split(' / ')
        .map((part) => part.trim())
        .filter(Boolean)
        .slice(0, 3);
    });
    const maxOptions = optionParts.reduce((max, parts) => Math.max(max, parts.length), 1);
    const headers = ['Handle', 'Title', 'Option1 Name', 'Option1 Value'];
    if (maxOptions >= 2) headers.push('Option2 Name', 'Option2 Value');
    if (maxOptions >= 3) headers.push('Option3 Name', 'Option3 Value');
    headers.push(
      'Variant SKU',
      'Variant Price',
      'Variant Compare At Price',
      `Price / ${activeMarket.name}`,
      `Compare At Price / ${activeMarket.name}`,
    );
    const lines = [headers.map(csvEscape).join(',')];
    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const parts = optionParts[idx];
      const isDefault = parts.length === 1 && parts[0] === 'Default Title';
      const cols: Array<string | number> = [
        r.ev.variant.handle,
        r.ev.variant.productTitle,
        isDefault ? 'Title' : 'Option 1',
        parts[0] ?? 'Default Title',
      ];
      if (maxOptions >= 2) {
        cols.push(parts[1] ? 'Option 2' : '', parts[1] ?? '');
      }
      if (maxOptions >= 3) {
        cols.push(parts[2] ? 'Option 3' : '', parts[2] ?? '');
      }
      cols.push(
        r.ev.variant.sku,
        r.ev.variant.price.toFixed(storeDecimals),
        r.ev.variant.compareAtPrice !== null
          ? r.ev.variant.compareAtPrice.toFixed(storeDecimals)
          : '',
        r.recommendedLocal.toFixed(activeMarket.decimals),
        r.compareAtLocal !== null ? r.compareAtLocal.toFixed(activeMarket.decimals) : '',
      );
      lines.push(cols.map(csvEscape).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shopify-markets-${activeMarket.code.toLowerCase()}-${activeMarket.currency.toLowerCase()}-pricelist.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page-stack">
      {!limits.allowMultiMarket && (
        <s-banner tone="info" heading={t(lang, 'markets_gate_text')}>
          {mode === 'demo' && (
            <s-button
              slot="secondary-actions"
              variant="secondary"
              icon="globe"
              disabled={busy || undefined}
              onClick={() => void onSwitchToMultiMarket()}
            >
              {t(lang, 'btn_switch_multimarket')}
            </s-button>
          )}
          <s-button slot="secondary-actions" variant="secondary" onClick={onOpenBilling}>
            {t(lang, 'btn_view_billing')}
          </s-button>
        </s-banner>
      )}

      <s-section heading={t(lang, 'markets_title')} subheading={t(lang, 'markets_sub', { date: fx.date })}>
        <s-badge slot="accessory" tone="neutral">
          1 {storeCurrency} = {activeFxRate.toFixed(activeMarket.decimals === 0 ? 2 : 4)}{' '}
          {activeMarket.currency}
        </s-badge>
        <s-button
          slot="primary-action"
          variant="primary"
          icon={limits.allowMultiMarket ? 'download' : 'lock'}
          disabled={!limits.allowMultiMarket || rows.length === 0 || undefined}
          onClick={handleExportCsv}
        >
          {t(lang, 'btn_download_market_csv', { code: activeMarket.code })}
        </s-button>

        <div className="page-stack">
          <div className="market-cards-grid" role="tablist" aria-label={t(lang, 'aria_select_market')}>
            {marketSummaries.map(({ market, fxRate, needReprice, avgLiftPct }) => {
              const isActive = market.code === activeMarket.code;
              const marketLabel = t(
                lang,
                `mkt_${market.code}` as 'mkt_US' | 'mkt_EU' | 'mkt_UK' | 'mkt_JP' | 'mkt_CA',
              );
              return (
                <button
                  key={market.code}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`market-card-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveCode(market.code)}
                >
                  <div className="market-card-top">
                    <span className="market-card-name">{marketLabel}</span>
                    <s-badge tone={isActive ? 'info' : 'neutral'}>{market.currency}</s-badge>
                  </div>
                  <div className="market-card-meta">
                    {t(lang, 'fx_short')} {fxRate.toFixed(market.decimals === 0 ? 1 : 3)} · VAT{' '}
                    {market.vatPct}% · +{market.dutySurchargePct}% {t(lang, 'duty_meta')}
                  </div>
                  <div className="market-card-foot">
                    <span className={needReprice > 0 ? 'tone-warning' : 'tone-success'}>
                      {t(lang, 'market_need_lift', { count: needReprice })}
                    </span>
                    {needReprice > 0 && (
                      <span className="tone-subdued">
                        {t(lang, 'market_avg_lift', { pct: avgLiftPct.toFixed(1) })}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="market-params-grid" aria-label={t(lang, 'aria_market_params')}>
            <PolarisNumberField
              id="mkt-vat"
              label={t(lang, 'lbl_vat')}
              min={0}
              max={40}
              step={0.5}
              value={String(activeMarket.vatPct)}
              onChange={(v) => updateActiveMarket({ vatPct: Math.max(0, Number(v) || 0) })}
            />
            <PolarisNumberField
              id="mkt-duty"
              label={t(lang, 'lbl_duty_surcharge')}
              min={0}
              max={100}
              step={0.5}
              value={String(activeMarket.dutySurchargePct)}
              onChange={(v) =>
                updateActiveMarket({ dutySurchargePct: Math.max(0, Number(v) || 0) })
              }
            />
            <PolarisCombobox
              id="mkt-rounding"
              label={t(lang, 'lbl_local_rounding', { currency: activeMarket.currency })}
              value={activeMarket.rounding}
              options={roundingOptions}
              placeholder={t(lang, 'ph_search_options')}
              emptyText={t(lang, 'combobox_no_matches')}
              onChange={(v) => updateActiveMarket({ rounding: v as RoundingMode })}
            />
          </div>

          {mathImpossible && (
            <s-banner tone="critical">{t(lang, 'markets_math_impossible')}</s-banner>
          )}
        </div>
      </s-section>

      <s-section padding="none" accessibilityLabel={t(lang, 'aria_markets_table')}>
        <s-table>
          <div slot="filters" className="table-filters-bar">
            <PolarisSearchField
              id="mkt-search"
              label={t(lang, 'lbl_filter_skus')}
              placeholder={t(lang, 'ph_filter_skus')}
              value={search}
              onChange={setSearch}
            />
          </div>
          <s-table-header-row>
            <s-table-header listSlot="primary">{t(lang, 'th_sku_product')}</s-table-header>
            <s-table-header format="currency">{t(lang, 'th_local_landed')}</s-table-header>
            <s-table-header format="currency">{t(lang, 'th_current_local')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_market_margin')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_target_floor')}</s-table-header>
            <s-table-header format="currency">{t(lang, 'th_market_safe')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_new_margin')}</s-table-header>
            <s-table-header>{t(lang, 'th_status')}</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {rows.map((r) => {
              const marginTone =
                r.status === 'loss'
                  ? 'tone-critical'
                  : r.status === 'below_floor'
                    ? 'tone-warning'
                    : 'tone-success';
              const badgeTone =
                r.status === 'loss'
                  ? 'critical'
                  : r.status === 'below_floor'
                    ? 'warning'
                    : 'success';
              return (
                <s-table-row key={`${activeMarket.code}-${r.ev.variant.variantId}`}>
                  <s-table-cell>
                    <div className="sku-cell">
                      <ProductThumbnail
                        src={r.ev.variant.imageUrl}
                        alt={r.ev.variant.productTitle}
                      />
                      <div className="sku-identity">
                        <span className="sku-primary">
                          <span className="tabular">{r.ev.variant.sku}</span> ·{' '}
                          {r.ev.variant.productTitle}
                        </span>
                        <span className="sku-secondary">
                          {r.ev.variant.vendor} · {r.ev.variant.productType} ·{' '}
                          {t(lang, 'base_store_meta', {
                            price: formatCurrencyAmount(r.ev.variant.price, storeCurrency),
                            currency: storeCurrency,
                          })}
                        </span>
                      </div>
                    </div>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{formatLocalPrice(r.marketLandedLocal, activeMarket)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{formatLocalPrice(r.currentLocal, activeMarket)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className={`tabular ${marginTone}`}>{formatPct(r.currentMarginPct)}</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{r.ev.targetFloorPct.toFixed(0)}%</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span
                      className={`tabular ${r.unsolvable ? 'tone-critical' : r.needsUpdate ? 'tone-success' : ''}`}
                    >
                      {r.unsolvable
                        ? t(lang, 'impossible_label')
                        : r.needsUpdate
                          ? formatLocalPrice(r.recommendedLocal, activeMarket)
                          : t(lang, 'keep_label')}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">
                      {r.unsolvable
                        ? '—'
                        : r.needsUpdate
                          ? formatPct(r.projectedMarginPct)
                          : formatPct(r.currentMarginPct)}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <s-badge tone={badgeTone}>
                      {r.status === 'loss'
                        ? t(lang, 'status_loss')
                        : r.status === 'below_floor'
                          ? t(lang, 'status_below_floor')
                          : t(lang, 'status_healthy')}
                    </s-badge>
                  </s-table-cell>
                </s-table-row>
              );
            })}
            {rows.length === 0 && (
              <s-table-row>
                <s-table-cell>
                  <div className="empty-cell-msg">{t(lang, 'markets_empty', { q: search })}</div>
                </s-table-cell>
              </s-table-row>
            )}
          </s-table-body>
        </s-table>
      </s-section>
    </div>
  );
}
