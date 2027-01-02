import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { currencySymbol, formatCurrencyAmount, t, type Lang } from '../lib/i18n';
import { defaultPaymentFeeFixed } from '../lib/landedCost';
import type { CostRule, CostRuleScope, FxRates, PlanLimits, RoundingMode } from '../types';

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

export function RulesPanel({
  lang,
  rules,
  fx,
  limits,
  busy,
  onSaveRule,
  onDeleteRule,
}: RulesPanelProps) {
  const formPanelRef = useRef<HTMLElement | null>(null);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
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

  async function handleDelete(ruleId: string) {
    if (editingRuleId === ruleId) {
      resetForm();
    }
    await onDeleteRule(ruleId);
  }

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t(lang, 'rules_title')}</h2>
            <p className="panel-sub">
              {t(lang, 'rules_sub', {
                used: rules.length,
                max: limits.maxRules,
                plan: limits.name,
              })}
            </p>
          </div>
          <span className="chip">
            {fx.source === 'frankfurter'
              ? t(lang, 'fx_live', { date: fx.date })
              : t(lang, 'fx_fallback', { date: fx.date })}
          </span>
        </div>

        <div className="fx-strip" aria-label={t(lang, 'aria_fx_rates')}>
          <span className="fx-item">
            {t(lang, 'fx_base')} <strong>{fx.base}</strong>
          </span>
          {KEY_CURRENCIES.filter((code) => code !== fx.base.toUpperCase())
            .slice(0, 6)
            .map((code) => (
              <span key={code} className="fx-item mono">
                {code}: <strong>{fx.rates[code] ? fx.rates[code].toFixed(3) : '—'}</strong>
              </span>
            ))}
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t(lang, 'th_rule_name')}</th>
                <th>{t(lang, 'th_scope')}</th>
                <th>{t(lang, 'th_currency_fx')}</th>
                <th className="num">{t(lang, 'th_duty_pct')}</th>
                <th className="num">{t(lang, 'th_freight')}</th>
                <th className="num">{t(lang, 'th_floor_pct')}</th>
                <th>{t(lang, 'th_rounding')}</th>
                <th>{t(lang, 'th_auto_reprice')}</th>
                <th className="num">{t(lang, 'th_actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => {
                const isEditing = editingRuleId === rule.id;
                return (
                  <tr key={rule.id} className={isEditing ? 'row-editing' : undefined}>
                    <td>
                      <div className="sku-title">
                        {rule.name}
                        {!rule.enabled && (
                          <span className="sku-sub"> {t(lang, 'rule_disabled_tag')}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="chip">
                        {t(
                          lang,
                          `scope_${rule.scopeType}` as
                            | 'scope_all'
                            | 'scope_vendor'
                            | 'scope_productType'
                            | 'scope_tag',
                        )}
                        : {rule.scopeValue}
                      </span>
                    </td>
                    <td className="mono">
                      {rule.supplierCurrency}
                      {rule.fxRateOverride !== null
                        ? ` (×${rule.fxRateOverride.toFixed(2)})`
                        : ` ${t(lang, 'rule_live_tag')}`}
                      {rule.fxBufferPct > 0
                        ? ` +${rule.fxBufferPct}% ${t(lang, 'rule_buf_tag')}`
                        : ''}
                    </td>
                    <td className="num mono">{rule.dutyPct.toFixed(1)}%</td>
                    <td className="num mono">
                      {formatCurrencyAmount(rule.freightFixed, fx.base)}
                      {rule.freightPct > 0 ? ` + ${rule.freightPct}%` : ''}
                    </td>
                    <td className="num mono">{rule.targetMarginFloorPct.toFixed(1)}%</td>
                    <td className="mono">
                      {rule.rounding === 'none' ? t(lang, 'opt_exact') : rule.rounding}
                    </td>
                    <td>
                      <span className={`status-pill ${rule.autoApply ? 'status-applied' : 'status-reverted'}`}>
                        {rule.autoApply
                          ? t(lang, 'rule_scheduled')
                          : t(lang, 'rule_manual_queue')}
                      </span>
                    </td>
                    <td className="num">
                      <div className="toolbar-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={busy}
                          onClick={() => startEdit(rule)}
                        >
                          <Pencil size={13} />
                          {t(lang, 'btn_edit')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busy}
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
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={busy}
                          aria-label={t(lang, 'aria_delete_rule', { name: rule.name })}
                          onClick={() => void handleDelete(rule.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rules.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-state">
                    {t(lang, 'rules_empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section ref={formPanelRef} className={`panel ${editingRuleId ? 'panel-editing' : ''}`}>
        <div className="panel-head">
          <div>
            <h2>
              {editingRuleId
                ? t(lang, 'rule_form_edit_title')
                : t(lang, 'rule_form_add_title')}
            </h2>
            <p className="panel-sub">
              {editingRuleId
                ? t(lang, 'rule_form_edit_sub', {
                    name: name || 'rule',
                    state: editingEnabled
                      ? t(lang, 'state_enabled')
                      : t(lang, 'state_disabled'),
                  })
                : t(lang, 'rule_form_add_sub')}
            </p>
          </div>
          {editingRuleId && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>
              <X size={14} />
              {t(lang, 'btn_cancel_edit')}
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="panel-body">
          <div className="controls-row" style={{ padding: 0, border: 0, background: 'transparent' }}>
            <div className="field">
              <label htmlFor="rule-name">{t(lang, 'lbl_rule_name')}</label>
              <input
                id="rule-name"
                required
                placeholder={t(lang, 'ph_rule_name')}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-scope-type">{t(lang, 'lbl_scope_type')}</label>
              <select
                id="rule-scope-type"
                value={scopeType}
                onChange={(e) => setScopeType(e.target.value as CostRuleScope)}
              >
                <option value="vendor">{t(lang, 'opt_vendor')}</option>
                <option value="productType">{t(lang, 'opt_product_type')}</option>
                <option value="tag">{t(lang, 'opt_tag')}</option>
                <option value="all">{t(lang, 'opt_global')}</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rule-scope-val">{t(lang, 'lbl_scope_val')}</label>
              <input
                id="rule-scope-val"
                disabled={scopeType === 'all'}
                placeholder={scopeType === 'all' ? '*' : t(lang, 'ph_scope_val')}
                value={scopeType === 'all' ? '*' : scopeValue}
                onChange={(e) => setScopeValue(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-currency">{t(lang, 'lbl_supplier_currency')}</label>
              <select
                id="rule-currency"
                value={supplierCurrency}
                onChange={(e) => setSupplierCurrency(e.target.value)}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="CNY">CNY</option>
                <option value="JPY">JPY</option>
                <option value="CAD">CAD</option>
                <option value="KRW">KRW</option>
                <option value="AUD">AUD</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rule-fx">{t(lang, 'lbl_fx_override')}</label>
              <input
                id="rule-fx"
                type="number"
                step="any"
                min="0.000001"
                placeholder={t(lang, 'ph_live_fx')}
                value={fxRateOverride}
                onChange={(e) => setFxRateOverride(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-fx-buffer">{t(lang, 'lbl_fx_buffer')}</label>
              <input
                id="rule-fx-buffer"
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={fxBufferPct}
                onChange={(e) => setFxBufferPct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-duty">{t(lang, 'lbl_duty')}</label>
              <input
                id="rule-duty"
                type="number"
                step="0.5"
                min="0"
                max="200"
                value={dutyPct}
                onChange={(e) => setDutyPct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-freight">
                {t(lang, 'lbl_freight_fixed', { sym: currencySymbol(fx.base) })}
              </label>
              <input
                id="rule-freight"
                type="number"
                step="0.25"
                min="0"
                value={freightFixed}
                onChange={(e) => setFreightFixed(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-freight-pct">{t(lang, 'lbl_freight_pct')}</label>
              <input
                id="rule-freight-pct"
                type="number"
                step="0.5"
                min="0"
                value={freightPct}
                onChange={(e) => setFreightPct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-fee-pct">{t(lang, 'lbl_fee_pct')}</label>
              <input
                id="rule-fee-pct"
                type="number"
                step="0.1"
                min="0"
                max="25"
                value={paymentFeePct}
                onChange={(e) => setPaymentFeePct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-fee-fixed">
                {t(lang, 'lbl_fee_fixed', { sym: currencySymbol(fx.base) })}
              </label>
              <input
                id="rule-fee-fixed"
                type="number"
                step="0.05"
                min="0"
                value={paymentFeeFixed}
                onChange={(e) => setPaymentFeeFixed(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-floor">{t(lang, 'lbl_floor')}</label>
              <input
                id="rule-floor"
                type="number"
                step="1"
                min="0"
                max="90"
                value={targetMarginFloorPct}
                onChange={(e) => setTargetMarginFloorPct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-rounding">{t(lang, 'lbl_rounding')}</label>
              <select
                id="rule-rounding"
                value={rounding}
                onChange={(e) => setRounding(e.target.value as RoundingMode)}
              >
                <option value=".99">.99</option>
                <option value=".95">.95</option>
                <option value=".00">.00</option>
                <option value="none">{t(lang, 'opt_exact')}</option>
              </select>
            </div>
          </div>

          <div
            className="toolbar-actions"
            style={{ justifyContent: 'space-between', marginTop: 14 }}
          >
            <label className="check-field">
              <input
                type="checkbox"
                checked={autoApply}
                disabled={!limits.allowAutoReprice}
                onChange={(e) => setAutoApply(e.target.checked)}
              />
              <span>
                {t(lang, 'lbl_auto_apply')}
                {!limits.allowAutoReprice ? t(lang, 'lbl_auto_apply_gate') : ''}
              </span>
            </label>
            <div className="toolbar-actions">
              {editingRuleId && (
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  {t(lang, 'btn_cancel_edit')}
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
                {editingRuleId ? <Save size={15} /> : <Plus size={15} />}
                {editingRuleId ? t(lang, 'btn_save_changes') : t(lang, 'btn_save_rule')}
              </button>
            </div>
          </div>
        </form>
      </section>
    </>
  );
}
