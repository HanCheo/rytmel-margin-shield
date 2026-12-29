import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CostRule, CostRuleScope, FxRates, PlanLimits, RoundingMode } from '../types';

interface RulesPanelProps {
  rules: CostRule[];
  fx: FxRates;
  limits: PlanLimits;
  busy: boolean;
  onSaveRule: (rule: Omit<CostRule, 'id' | 'shop' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
}

const KEY_CURRENCIES = ['EUR', 'GBP', 'CNY', 'JPY', 'CAD', 'AUD'];

export function RulesPanel({
  rules,
  fx,
  limits,
  busy,
  onSaveRule,
  onDeleteRule,
}: RulesPanelProps) {
  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState<CostRuleScope>('vendor');
  const [scopeValue, setScopeValue] = useState('');
  const [supplierCurrency, setSupplierCurrency] = useState('EUR');
  const [fxRateOverride, setFxRateOverride] = useState('');
  const [dutyPct, setDutyPct] = useState('15');
  const [freightFixed, setFreightFixed] = useState('4.00');
  const [freightPct, setFreightPct] = useState('0');
  const [paymentFeePct, setPaymentFeePct] = useState('2.9');
  const [paymentFeeFixed, setPaymentFeeFixed] = useState('0.30');
  const [targetMarginFloorPct, setTargetMarginFloorPct] = useState('35');
  const [rounding, setRounding] = useState<RoundingMode>('.99');
  const [autoApply, setAutoApply] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const overrideNum = fxRateOverride.trim() ? Number(fxRateOverride) : null;
    await onSaveRule({
      name: name.trim(),
      scopeType,
      scopeValue: scopeType === 'all' ? '*' : scopeValue.trim() || '*',
      supplierCurrency,
      fxRateOverride: overrideNum !== null && Number.isFinite(overrideNum) && overrideNum > 0 ? overrideNum : null,
      dutyPct: Number(dutyPct) || 0,
      freightFixed: Number(freightFixed) || 0,
      freightPct: Number(freightPct) || 0,
      paymentFeePct: Number(paymentFeePct) || 0,
      paymentFeeFixed: Number(paymentFeeFixed) || 0,
      targetMarginFloorPct: Number(targetMarginFloorPct) || 30,
      rounding,
      autoApply: limits.allowAutoReprice ? autoApply : false,
      enabled: true,
    });
    setName('');
    setScopeValue('');
    setFxRateOverride('');
  }

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Scoped Landed-Cost &amp; FX Rules</h2>
            <p className="panel-sub">
              Precedence: Tag &rarr; Product Type &rarr; Vendor &rarr; Global. Using {rules.length} of{' '}
              {limits.maxRules} rules on {limits.name}.
            </p>
          </div>
          <span className="chip">
            FX: {fx.source === 'frankfurter' ? `Live Frankfurter (${fx.date})` : `Fallback (${fx.date})`}
          </span>
        </div>

        <div className="fx-strip" aria-label="Reference exchange rates">
          <span className="fx-item">
            Base <strong>{fx.base}</strong>
          </span>
          {KEY_CURRENCIES.map((code) => (
            <span key={code} className="fx-item mono">
              {code}: <strong>{fx.rates[code] ? fx.rates[code].toFixed(3) : '—'}</strong>
            </span>
          ))}
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule Name</th>
                <th>Scope</th>
                <th>Currency / FX</th>
                <th className="num">Duty %</th>
                <th className="num">Freight</th>
                <th className="num">Floor %</th>
                <th>Rounding</th>
                <th>Auto-Reprice</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td>
                    <div className="sku-title">{rule.name}</div>
                  </td>
                  <td>
                    <span className="chip">
                      {rule.scopeType}: {rule.scopeValue}
                    </span>
                  </td>
                  <td className="mono">
                    {rule.supplierCurrency}
                    {rule.fxRateOverride !== null ? ` (×${rule.fxRateOverride.toFixed(2)})` : ' (Live)'}
                  </td>
                  <td className="num mono">{rule.dutyPct.toFixed(1)}%</td>
                  <td className="num mono">
                    ${rule.freightFixed.toFixed(2)}
                    {rule.freightPct > 0 ? ` + ${rule.freightPct}%` : ''}
                  </td>
                  <td className="num mono">{rule.targetMarginFloorPct.toFixed(1)}%</td>
                  <td className="mono">{rule.rounding}</td>
                  <td>
                    <span className={`status-pill ${rule.autoApply ? 'status-applied' : 'status-reverted'}`}>
                      {rule.autoApply ? 'Scheduled' : 'Manual Queue'}
                    </span>
                  </td>
                  <td className="num">
                    <div className="toolbar-actions" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        onClick={() =>
                          onSaveRule({
                            ...rule,
                            enabled: !rule.enabled,
                          })
                        }
                      >
                        {rule.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busy}
                        aria-label={`Delete ${rule.name}`}
                        onClick={() => onDeleteRule(rule.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rules.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No custom rules configured. Default 35% margin floor applies globally.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Add Landed-Cost Rule</h2>
            <p className="panel-sub">
              Define supplier currency, customs duty, inbound freight, payment fee, and target floor.
            </p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="panel-body">
          <div className="controls-row" style={{ padding: 0, border: 0, background: 'transparent' }}>
            <div className="field">
              <label htmlFor="rule-name">Rule Name</label>
              <input
                id="rule-name"
                required
                placeholder="e.g. UK Apparel Tariff"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-scope-type">Scope Type</label>
              <select
                id="rule-scope-type"
                value={scopeType}
                onChange={(e) => setScopeType(e.target.value as CostRuleScope)}
              >
                <option value="vendor">Vendor</option>
                <option value="productType">Product Type</option>
                <option value="tag">Tag</option>
                <option value="all">Global Catalog</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rule-scope-val">Scope Value</label>
              <input
                id="rule-scope-val"
                disabled={scopeType === 'all'}
                placeholder={scopeType === 'all' ? '*' : 'Exact match value'}
                value={scopeType === 'all' ? '*' : scopeValue}
                onChange={(e) => setScopeValue(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-currency">Supplier Currency</label>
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
              </select>
            </div>
            <div className="field">
              <label htmlFor="rule-fx">FX Multiplier Override (optional)</label>
              <input
                id="rule-fx"
                type="number"
                step="0.01"
                min="0.1"
                placeholder="Live FX"
                value={fxRateOverride}
                onChange={(e) => setFxRateOverride(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-duty">Customs Duty (%)</label>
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
              <label htmlFor="rule-freight">Freight Fixed ($/unit)</label>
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
              <label htmlFor="rule-freight-pct">Freight (%)</label>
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
              <label htmlFor="rule-fee-pct">Payment Fee (%)</label>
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
              <label htmlFor="rule-fee-fixed">Payment Fixed ($)</label>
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
              <label htmlFor="rule-floor">Target Margin Floor (%)</label>
              <input
                id="rule-floor"
                type="number"
                step="1"
                min="5"
                max="90"
                value={targetMarginFloorPct}
                onChange={(e) => setTargetMarginFloorPct(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="rule-rounding">Rounding</label>
              <select
                id="rule-rounding"
                value={rounding}
                onChange={(e) => setRounding(e.target.value as RoundingMode)}
              >
                <option value=".99">.99</option>
                <option value=".95">.95</option>
                <option value=".00">.00</option>
                <option value="none">Exact</option>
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
                Enable scheduled auto-repricing
                {!limits.allowAutoReprice ? ' (Automation plan or higher)' : ''}
              </span>
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
              <Plus size={15} />
              Save Cost Rule
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
