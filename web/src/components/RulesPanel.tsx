import { useRef, useState, type FormEvent } from 'react';
import { currencySymbol, formatCurrencyAmount, t, type Lang } from '../lib/i18n';
import { defaultPaymentFeeFixed } from '../lib/landedCost';
import type { CostRule, CostRuleScope, FxRates, PlanLimits, RoundingMode } from '../types';
import {
  PolarisCheckbox,
  PolarisCombobox,
  PolarisNumberField,
  PolarisTextField,
} from './PolarisPrimitives';

interface RulesPanelProps {
  lang: Lang;
  rules: CostRule[];
  fx: FxRates;
  limits: PlanLimits;
  busy: boolean;
  onSaveRule: (rule: Omit<CostRule, 'id' | 'shop' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
}

const KEY_CURRENCIES = ['USD', 'EUR', 'GBP', 'CNY', 'JPY', 'CAD', 'AUD'];
const SUPPLIER_CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'CNY', 'JPY', 'CAD', 'KRW', 'AUD'].map(
  (code) => ({ value: code, label: code }),
);

export function RulesPanel({
  lang,
  rules,
  fx,
  limits,
  busy,
  onSaveRule,
  onDeleteRule,
}: RulesPanelProps) {
  const formPanelRef = useRef<HTMLDivElement | null>(null);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingEnabled, setEditingEnabled] = useState(true);

  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState<CostRuleScope>('vendor');
  const [scopeValue, setScopeValue] = useState('');
  const [supplierCurrency, setSupplierCurrency] = useState('EUR');
  const [fxRateOverride, setFxRateOverride] = useState('');
  const [fxBufferPct, setFxBufferPct] = useState('2');
  const [dutyPct, setDutyPct] = useState('15');
  const [freightFixed, setFreightFixed] = useState('4.00');
  const [freightPct, setFreightPct] = useState('0');
  const defaultFeeStr = defaultPaymentFeeFixed(fx.base).toFixed(
    defaultPaymentFeeFixed(fx.base) === 0 ? 0 : 2,
  );
  const [paymentFeePct, setPaymentFeePct] = useState('2.9');
  const [paymentFeeFixed, setPaymentFeeFixed] = useState(defaultFeeStr);
  const [targetMarginFloorPct, setTargetMarginFloorPct] = useState('35');
  const [rounding, setRounding] = useState<RoundingMode>('.99');
  const [autoApply, setAutoApply] = useState(false);

  const scopeOptions = [
    { value: 'vendor', label: t(lang, 'opt_vendor') },
    { value: 'productType', label: t(lang, 'opt_product_type') },
    { value: 'tag', label: t(lang, 'opt_tag') },
    { value: 'all', label: t(lang, 'opt_global') },
  ];

  const roundingOptions = [
    { value: '.99', label: '.99' },
    { value: '.95', label: '.95' },
    { value: '.00', label: '.00' },
    { value: 'none', label: t(lang, 'opt_exact') },
  ];

  function resetForm() {
    setEditingRuleId(null);
    setEditingEnabled(true);
    setName('');
    setScopeType('vendor');
    setScopeValue('');
    setSupplierCurrency('EUR');
    setFxRateOverride('');
    setFxBufferPct('2');
    setDutyPct('15');
    setFreightFixed('4.00');
    setFreightPct('0');
    setPaymentFeePct('2.9');
    setPaymentFeeFixed(defaultFeeStr);
    setTargetMarginFloorPct('35');
    setRounding('.99');
    setAutoApply(false);
  }

  function startEdit(rule: CostRule) {
    setEditingRuleId(rule.id);
    setEditingEnabled(rule.enabled);
    setName(rule.name);
    setScopeType(rule.scopeType);
    setScopeValue(rule.scopeType === 'all' ? '' : rule.scopeValue);
    setSupplierCurrency(rule.supplierCurrency);
    setFxRateOverride(rule.fxRateOverride !== null ? String(rule.fxRateOverride) : '');
    setFxBufferPct(String(rule.fxBufferPct ?? 0));
    setDutyPct(String(rule.dutyPct));
    setFreightFixed(String(rule.freightFixed));
    setFreightPct(String(rule.freightPct));
    setPaymentFeePct(String(rule.paymentFeePct));
    setPaymentFeeFixed(String(rule.paymentFeeFixed));
    setTargetMarginFloorPct(String(rule.targetMarginFloorPct));
    setRounding(rule.rounding);
    setAutoApply(rule.autoApply);
    formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function submitRule() {
    if (!name.trim() || busy) return;
    const overrideNum = fxRateOverride.trim() ? Number(fxRateOverride) : null;
    await onSaveRule({
      ...(editingRuleId ? { id: editingRuleId } : {}),
      name: name.trim(),
      scopeType,
      scopeValue: scopeType === 'all' ? '*' : scopeValue.trim() || '*',
      supplierCurrency,
      fxRateOverride:
        overrideNum !== null && Number.isFinite(overrideNum) && overrideNum > 0
          ? overrideNum
          : null,
      fxBufferPct: Math.max(0, Number(fxBufferPct) || 0),
      dutyPct: Math.max(0, Number(dutyPct) || 0),
      freightFixed: Number(freightFixed) || 0,
      freightPct: Number(freightPct) || 0,
      paymentFeePct: Math.max(0, Number(paymentFeePct) || 0),
      paymentFeeFixed: Math.max(0, Number(paymentFeeFixed) || 0),
      targetMarginFloorPct: Number.isFinite(Number(targetMarginFloorPct))
        ? Math.max(0, Number(targetMarginFloorPct))
        : 30,
      rounding,
      autoApply: limits.allowAutoReprice ? autoApply : false,
      enabled: editingRuleId ? editingEnabled : true,
    });
    resetForm();
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitRule();
  }

  async function handleDelete(ruleId: string) {
    if (editingRuleId === ruleId) {
      resetForm();
    }
    await onDeleteRule(ruleId);
  }

  return (
    <div className="page-stack">
      <s-section padding="none" accessibilityLabel={t(lang, 'aria_rules_table')}>
        <div className="fx-bar" aria-label={t(lang, 'aria_fx_rates')}>
          <div className="fx-rates-list">
            <span>
              {t(lang, 'rules_sub', {
                used: rules.length,
                max: limits.maxRules,
                plan: limits.name,
              })}
            </span>
            <span>
              {t(lang, 'fx_base')} <strong>{fx.base}</strong>
            </span>
            {KEY_CURRENCIES.filter((code) => code !== fx.base.toUpperCase())
              .slice(0, 6)
              .map((code) => (
                <span key={code}>
                  {code}: <strong>{fx.rates[code] ? fx.rates[code].toFixed(3) : '—'}</strong>
                </span>
              ))}
          </div>
          <s-badge tone={fx.source === 'frankfurter' ? 'success' : 'neutral'}>
            {fx.source === 'frankfurter'
              ? t(lang, 'fx_live', { date: fx.date })
              : t(lang, 'fx_fallback', { date: fx.date })}
          </s-badge>
        </div>

        <s-table>
          <s-table-header-row>
            <s-table-header listSlot="primary">{t(lang, 'th_rule_name')}</s-table-header>
            <s-table-header>{t(lang, 'th_scope')}</s-table-header>
            <s-table-header>{t(lang, 'th_currency_fx')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_duty_pct')}</s-table-header>
            <s-table-header format="currency">{t(lang, 'th_freight')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_floor_pct')}</s-table-header>
            <s-table-header>{t(lang, 'th_rounding')}</s-table-header>
            <s-table-header>{t(lang, 'th_auto_reprice')}</s-table-header>
            <s-table-header format="numeric">{t(lang, 'th_actions')}</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {rules.map((rule) => {
              const isEditing = editingRuleId === rule.id;
              return (
                <s-table-row key={rule.id}>
                  <s-table-cell>
                    <div className="cell-stack">
                      <span className="cell-primary">{rule.name}</span>
                      {!rule.enabled && (
                        <span className="cell-sub">{t(lang, 'rule_disabled_tag')}</span>
                      )}
                    </div>
                  </s-table-cell>
                  <s-table-cell>
                    <s-badge tone="neutral">
                      {t(
                        lang,
                        `scope_${rule.scopeType}` as
                          | 'scope_all'
                          | 'scope_vendor'
                          | 'scope_productType'
                          | 'scope_tag',
                      )}
                      : {rule.scopeValue}
                    </s-badge>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">
                      {rule.supplierCurrency}
                      {rule.fxRateOverride !== null
                        ? ` (×${rule.fxRateOverride.toFixed(2)})`
                        : ` ${t(lang, 'rule_live_tag')}`}
                      {rule.fxBufferPct > 0
                        ? ` +${rule.fxBufferPct}% ${t(lang, 'rule_buf_tag')}`
                        : ''}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{rule.dutyPct.toFixed(1)}%</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">
                      {formatCurrencyAmount(rule.freightFixed, fx.base)}
                      {rule.freightPct > 0 ? ` + ${rule.freightPct}%` : ''}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">{rule.targetMarginFloorPct.toFixed(1)}%</span>
                  </s-table-cell>
                  <s-table-cell>
                    <span className="tabular">
                      {rule.rounding === 'none' ? t(lang, 'opt_exact') : rule.rounding}
                    </span>
                  </s-table-cell>
                  <s-table-cell>
                    <s-badge tone={rule.autoApply ? 'success' : 'neutral'}>
                      {rule.autoApply
                        ? t(lang, 'rule_scheduled')
                        : t(lang, 'rule_manual_queue')}
                    </s-badge>
                  </s-table-cell>
                  <s-table-cell>
                    <div className="filter-actions-row">
                      <s-button
                        variant={isEditing ? 'primary' : 'secondary'}
                        icon="edit"
                        disabled={busy || undefined}
                        onClick={() => startEdit(rule)}
                      >
                        {t(lang, 'btn_edit')}
                      </s-button>
                      <s-button
                        variant="secondary"
                        disabled={busy || undefined}
                        onClick={() => {
                          const nextEnabled = !rule.enabled;
                          if (editingRuleId === rule.id) {
                            setEditingEnabled(nextEnabled);
                          }
                          void onSaveRule({
                            ...rule,
                            enabled: nextEnabled,
                          });
                        }}
                      >
                        {rule.enabled ? t(lang, 'btn_disable') : t(lang, 'btn_enable')}
                      </s-button>
                      <s-button
                        variant="secondary"
                        tone="critical"
                        icon="delete"
                        disabled={busy || undefined}
                        accessibilityLabel={t(lang, 'aria_delete_rule', { name: rule.name })}
                        onClick={() => void handleDelete(rule.id)}
                      />
                    </div>
                  </s-table-cell>
                </s-table-row>
              );
            })}
            {rules.length === 0 && (
              <s-table-row>
                <s-table-cell>
                  <div className="empty-cell-msg">{t(lang, 'rules_empty')}</div>
                </s-table-cell>
              </s-table-row>
            )}
          </s-table-body>
        </s-table>
      </s-section>

      <div ref={formPanelRef}>
        <s-section
          heading={
            editingRuleId ? t(lang, 'rule_form_edit_title') : t(lang, 'rule_form_add_title')
          }
          subheading={
            editingRuleId
              ? t(lang, 'rule_form_edit_sub', {
                  name: name || 'rule',
                  state: editingEnabled ? t(lang, 'state_enabled') : t(lang, 'state_disabled'),
                })
              : t(lang, 'rule_form_add_sub')
          }
        >
          {editingRuleId && (
            <s-button
              slot="secondary-actions"
              variant="secondary"
              icon="x-circle"
              onClick={resetForm}
            >
              {t(lang, 'btn_cancel_edit')}
            </s-button>
          )}
          <form onSubmit={handleFormSubmit} className="page-stack">
            <div className="form-grid">
              <PolarisTextField
                id="rule-name"
                label={t(lang, 'lbl_rule_name')}
                required
                placeholder={t(lang, 'ph_rule_name')}
                value={name}
                onChange={setName}
              />
              <PolarisCombobox
                id="rule-scope-type"
                label={t(lang, 'lbl_scope_type')}
                value={scopeType}
                options={scopeOptions}
                placeholder={t(lang, 'ph_search_options')}
                emptyText={t(lang, 'combobox_no_matches')}
                onChange={(v) => setScopeType(v as CostRuleScope)}
              />
              <PolarisTextField
                id="rule-scope-val"
                label={t(lang, 'lbl_scope_val')}
                disabled={scopeType === 'all'}
                placeholder={scopeType === 'all' ? '*' : t(lang, 'ph_scope_val')}
                value={scopeType === 'all' ? '*' : scopeValue}
                onChange={setScopeValue}
              />
              <PolarisCombobox
                id="rule-currency"
                label={t(lang, 'lbl_supplier_currency')}
                value={supplierCurrency}
                options={SUPPLIER_CURRENCY_OPTIONS}
                placeholder={t(lang, 'ph_search_options')}
                emptyText={t(lang, 'combobox_no_matches')}
                onChange={setSupplierCurrency}
              />
              <PolarisNumberField
                id="rule-fx"
                label={t(lang, 'lbl_fx_override')}
                min={0.000001}
                step={0.01}
                placeholder={t(lang, 'ph_live_fx')}
                value={fxRateOverride}
                onChange={setFxRateOverride}
              />
              <PolarisNumberField
                id="rule-fx-buffer"
                label={t(lang, 'lbl_fx_buffer')}
                min={0}
                max={50}
                step={0.5}
                value={fxBufferPct}
                onChange={setFxBufferPct}
              />
              <PolarisNumberField
                id="rule-duty"
                label={t(lang, 'lbl_duty')}
                min={0}
                max={200}
                step={0.5}
                value={dutyPct}
                onChange={setDutyPct}
              />
              <PolarisNumberField
                id="rule-freight"
                label={t(lang, 'lbl_freight_fixed', { sym: currencySymbol(fx.base) })}
                min={0}
                step={0.25}
                value={freightFixed}
                onChange={setFreightFixed}
              />
              <PolarisNumberField
                id="rule-freight-pct"
                label={t(lang, 'lbl_freight_pct')}
                min={0}
                step={0.5}
                value={freightPct}
                onChange={setFreightPct}
              />
              <PolarisNumberField
                id="rule-fee-pct"
                label={t(lang, 'lbl_fee_pct')}
                min={0}
                max={25}
                step={0.1}
                value={paymentFeePct}
                onChange={setPaymentFeePct}
              />
              <PolarisNumberField
                id="rule-fee-fixed"
                label={t(lang, 'lbl_fee_fixed', { sym: currencySymbol(fx.base) })}
                min={0}
                step={0.05}
                value={paymentFeeFixed}
                onChange={setPaymentFeeFixed}
              />
              <PolarisNumberField
                id="rule-floor"
                label={t(lang, 'lbl_floor')}
                min={0}
                max={90}
                step={1}
                value={targetMarginFloorPct}
                onChange={setTargetMarginFloorPct}
              />
              <PolarisCombobox
                id="rule-rounding"
                label={t(lang, 'lbl_rounding')}
                value={rounding}
                options={roundingOptions}
                placeholder={t(lang, 'ph_search_options')}
                emptyText={t(lang, 'combobox_no_matches')}
                onChange={(v) => setRounding(v as RoundingMode)}
              />
            </div>

            <div className="table-filters-bottom">
              <PolarisCheckbox
                id="rule-auto-apply"
                label={`${t(lang, 'lbl_auto_apply')}${!limits.allowAutoReprice ? t(lang, 'lbl_auto_apply_gate') : ''}`}
                checked={autoApply}
                disabled={!limits.allowAutoReprice}
                onChange={setAutoApply}
              />
              <div className="filter-actions-row">
                {editingRuleId && (
                  <s-button variant="secondary" onClick={resetForm}>
                    {t(lang, 'btn_cancel_edit')}
                  </s-button>
                )}
                <s-button
                  variant="primary"
                  icon={editingRuleId ? 'save' : 'plus'}
                  disabled={busy || !name.trim() || undefined}
                  onClick={() => void submitRule()}
                >
                  {editingRuleId ? t(lang, 'btn_save_changes') : t(lang, 'btn_save_rule')}
                </s-button>
              </div>
            </div>
          </form>
        </s-section>
      </div>
    </div>
  );
}
