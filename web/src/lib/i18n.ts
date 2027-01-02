import { currencyDecimals, roundCurrency } from './landedCost';

export type Lang = 'en' | 'ko';

const LANG_STORAGE_KEY = 'inkbevel_lang';
const LEGACY_LANG_STORAGE_KEY = 'inkbevel_site_lang';

function parseLangToken(raw: string | null | undefined): Lang | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower === 'ko' || lower.startsWith('ko-') || lower.startsWith('ko_')) return 'ko';
  if (lower === 'en' || lower.startsWith('en-') || lower.startsWith('en_')) return 'en';
  return null;
}

export function detectInitialLang(): Lang {
  if (typeof window === 'undefined') return 'en';

  const shopifyLang = parseLangToken(window.shopify?.config?.locale);
  if (shopifyLang) return shopifyLang;

  const qs = new URLSearchParams(window.location.search);
  const urlLang = parseLangToken(qs.get('lang') ?? qs.get('locale'));
  if (urlLang) return urlLang;

  try {
    const stored =
      parseLangToken(window.localStorage.getItem(LANG_STORAGE_KEY)) ??
      parseLangToken(window.localStorage.getItem(LEGACY_LANG_STORAGE_KEY));
    if (stored) return stored;
  } catch {
    // Ignore restricted storage contexts
  }

  const navLangs = Array.isArray(navigator.languages) ? navigator.languages : [navigator.language];
  for (const l of navLangs) {
    const parsed = parseLangToken(l);
    if (parsed) return parsed;
  }
  return 'en';
}

export function persistLang(lang: Lang): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    window.localStorage.setItem(LEGACY_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang);
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // Ignore history API restrictions in embedded frames
  }
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CNY: '¥',
  JPY: '¥',
  KRW: '₩',
  CAD: 'CA$',
  AUD: 'A$',
};

export function currencySymbol(currency = 'USD'): string {
  const code = (currency || 'USD').toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? `${code} `;
}

export function formatCurrencyAmount(value: number | null, currency = 'USD'): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const code = (currency || 'USD').toUpperCase();
  const decimals = currencyDecimals(code);
  const rounded = roundCurrency(value, decimals);
  const clean = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  const absFormatted = Math.abs(clean).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const sign = clean < 0 ? '-' : '';
  const sym = CURRENCY_SYMBOLS[code];
  return sym ? `${sign}${sym}${absFormatted}` : `${sign}${code} ${absFormatted}`;
}

export function formatWholeCurrency(value: number, currency = 'USD'): string {
  if (!Number.isFinite(value)) return '—';
  const code = (currency || 'USD').toUpperCase();
  const rounded = Math.round(value);
  const clean = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  const absFormatted = Math.abs(clean).toLocaleString('en-US');
  const sign = clean < 0 ? '-' : '';
  const sym = CURRENCY_SYMBOLS[code];
  return sym ? `${sign}${sym}${absFormatted}` : `${sign}${code} ${absFormatted}`;
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—';
  const threshold = Math.pow(10, -digits) / 2;
  const clean = Math.abs(value) < threshold ? 0 : value;
  return `${clean.toFixed(digits)}%`;
}

const DICT = {
  en: {
    connecting_store: 'Connecting store...',
    mode_demo: 'Interactive Demo',
    mode_live: 'Shopify Live Store',
    btn_reset_demo: 'Reset Demo Data',
    btn_home: 'Home',
    btn_free_audit: 'Free CSV Audit',
    nav_views_aria: 'Console views',
    tab_audit: 'Guardrail Queue',
    tab_rules: 'Cost Rules & FX',
    tab_supplier: 'Supplier CSV Diff',
    tab_markets: 'Markets & FX',
    tab_history: 'Rollback History',
    tab_billing: 'Plans & Billing',
    banner_demo:
      'Running in interactive demo mode with 24 cross-border SKUs, daily exchange rates, EU Omnibus 30-day checks, and 1-click rollback.',
    btn_dismiss: 'Dismiss',
    btn_refresh: 'Refresh',
    kpi_loss: 'Loss-Making SKUs',
    kpi_below: 'Below Floor SKUs',
    kpi_healthy: 'Healthy SKUs',
    kpi_omnibus: 'EU Omnibus Risks',
    kpi_bleed: 'Est. Monthly Bleed',
    kpi_protected: 'Protected Monthly Profit',
    kpi_impossible_sub: '{count} unsolvable (fee + floor >= 99%)',
    per_mo_suffix: '/mo',
    queue_title: 'Margin Violations & Reprice Approval Queue',
    queue_sub:
      'Model tariff, supplier cost, and FX shocks on top of active rules, verify EU Omnibus 30-day lowest compare-at limits, then snapshot and apply.',
    btn_clamp_omnibus: 'Clamp Compare-at to 30d Low ({count})',
    btn_unclamp_omnibus: 'Clear Omnibus Clamp ({count})',
    btn_dry_run: 'Dry-Run & Apply ({count} SKUs)',
    presets_label: 'Scenario Presets',
    preset_baseline: 'Baseline (0%)',
    preset_china: 'China Tariff +25%',
    preset_fx: 'EUR/FX Spike +8% (+3% Buf)',
    preset_supplier: 'Supplier +12% & Freight +{sym}4',
    sim_cost: 'Additional Cost Shock (%)',
    sim_duty: 'Extra Tariff / Duty (%)',
    sim_fx: 'FX Adverse Shift (%)',
    sim_freight: 'Extra Freight ({sym}/unit)',
    sim_fx_buf: 'Extra FX Buffer (%)',
    pill_all: 'All ({count})',
    pill_loss: 'Loss ({count})',
    pill_below: 'Below Floor ({count})',
    pill_omnibus: 'Omnibus Risk ({count})',
    pill_healthy: 'Healthy ({count})',
    search_placeholder: 'Search SKU, product, vendor, collection…',
    all_vendors: 'All Vendors',
    btn_select_filtered: 'Select Filtered Violators ({count})',
    btn_select_all: 'Select All Violators ({count})',
    btn_clear_selection: 'Clear Selection',
    th_pick: 'Pick',
    th_sku_product: 'SKU & Product',
    th_rule: 'Applied Rule',
    th_price: 'Price',
    th_landed: 'Landed Cost',
    th_margin: 'Net Margin',
    th_safe: 'Safe Price',
    th_delta: 'Delta',
    th_status: 'Status',
    cost_meta: 'Cost',
    duty_meta: 'Duty',
    fx_buf_meta: 'FX Buf',
    floor_meta: 'Floor',
    was_meta: 'Was',
    low30d_meta: '30d',
    break_even_meta: 'Break-even',
    new_margin_meta: 'New',
    below_floor_inline: 'Below {pct}%',
    keep_label: 'Keep',
    impossible_label: 'Impossible',
    fx_unavailable_label: 'FX Unavailable',
    status_loss: 'Loss',
    status_below_floor: 'Below Floor',
    status_healthy: 'Healthy',
    status_unmatched: 'Unmatched',
    status_applied: 'Applied',
    status_partial: 'Partial',
    status_reverted: 'Reverted',
    omnibus_badge: 'Omnibus +{delta}',
    clamp_to: 'Clamp → {price}',
    clear_compare_at: 'Clear compare-at',
    clear_short: 'Clear',
    empty_audit: 'No SKUs match the current search and filter criteria.',
    math_impossible_banner:
      '{count} SKU(s) have Payment Fee % + Target Floor % >= 99%. Lower the rule margin floor or payment fee to calculate a valid safe price.',

    // History
    history_title: 'Snapshot-First Reprice History & 1-Click Rollback',
    history_sub:
      'Every price or cost update saves exact prior values before updating Shopify, including partial mid-flight failures.',
    history_empty: 'No reprice snapshots recorded yet.',
    history_variants: '{count} variants',
    history_created: 'Created',
    history_reverted: 'Reverted',
    btn_hide_diff: 'Hide Diff',
    btn_inspect_snapshot: 'Inspect Snapshot',
    btn_rollback: '1-Click Rollback',
    th_sku: 'SKU',
    th_product: 'Product',
    th_prior_price: 'Prior Price',
    th_applied_price: 'Applied Price',
    th_compare_at: 'Compare-At',
    th_prior_cost: 'Prior Cost',
    th_applied_cost: 'Applied Cost',

    // Billing
    billing_title: 'Plans & Shopify Billing',
    billing_sub: '14-day free trial on all paid plans. Support:',
    bill_monthly: 'Monthly',
    bill_annual: 'Annual (Save 20%)',
    plan_current_chip: 'Current',
    plan_free_note: 'Free forever · Zero catalog snapshots stored',
    plan_annual_note: 'Billed ${price}/yr (20% off)',
    plan_monthly_note: '14-day free trial · ${price}/yr annually',
    plan_f_1: '100% browser-side CSV Margin & Omnibus audit',
    plan_f_2: 'Up to {maxRules} landed-cost rules (preview only)',
    plan_f_3: 'Zero catalog data or snapshots stored ($0 forever)',
    plan_f_4: 'Read-only dry-run preview (upgrade to apply prices)',
    plan_f_5: 'Live Multi-Market preview',
    plan_p_1: 'Up to {maxVariants} variants / reprice batch',
    plan_p_2: 'Up to {maxRules} landed-cost & FX buffer rules',
    plan_p_3: '{days}-day rollback snapshots + 30d Omnibus tracking',
    plan_p_4_auto: 'Scheduled FX & tariff auto-repricing',
    plan_p_4_manual: 'Manual dry-run queue + per-SKU overrides',
    plan_p_5_mm: 'Multi-market VAT/GST, local FX floors & Price List CSV',
    plan_p_5_single: 'Single primary store market (live Multi-Market preview)',
    btn_free_active: 'Active Free Tier',
    btn_free_included: 'Included Free Tier',
    btn_current_plan: 'Current Plan',
    btn_start_trial: 'Start 14-Day Trial ({name})',

    // Dry-run modal
    modal_title: 'Dry-Run Approval Queue ({count} SKUs)',
    modal_sub: 'A full rollback snapshot will be persisted before applying these safe prices.',
    th_new_price: 'New Price',
    th_new_margin: 'New Margin %',
    chip_custom: 'Custom',
    chip_omnibus_clamp: 'Omnibus Clamp',
    modal_free_warn:
      'Free Audit is preview-only with zero catalog storage. Upgrade to Shield ($49/mo) to apply live Shopify updates with 1-click rollback.',
    btn_cancel: 'Cancel',
    btn_snapshot_apply: 'Snapshot & Apply {count} Updates',

    // Notices
    notice_omnibus_queued:
      'Queued EU Omnibus compare-at clamps to 30-day lowest prices for {count} SKUs. Open Dry-Run & Apply to commit with 1-click rollback.',
    notice_applied: 'Applied {count} updates with rollback snapshot ({jobId}).',
    notice_applied_clamped:
      'Applied {count} updates (including {clamped} Omnibus compare-at clamps) with rollback snapshot ({jobId}).',
    notice_rule_saved: 'Saved cost rule "{name}".',
    notice_rule_deleted: 'Deleted cost rule.',
    notice_rolled_back: 'Rolled back {count} variants to exact pre-change prices and costs.',
    notice_rollback_partial:
      'Rollback partially completed. Some variants remain pending — review the job alert and retry.',
    notice_billing_synced: 'Subscription synced: {plan}.',
    notice_demo_reset: 'Reset interactive demo catalog, rules, and snapshots.',
    notice_supplier_applied: 'Applied supplier CSV job ({count} SKUs) with rollback snapshot {jobId}.',

    // Rules panel
    rules_title: 'Scoped Landed-Cost & FX Rules',
    rules_sub: 'Precedence: Tag → Product Type → Vendor → Global. Using {used} of {max} rules on {plan}.',
    fx_live: 'FX: Live Daily FX ({date})',
    fx_fallback: 'FX: Fallback ({date})',
    fx_base: 'Base',
    th_rule_name: 'Rule Name',
    th_scope: 'Scope',
    th_currency_fx: 'Currency / FX',
    th_duty_pct: 'Duty %',
    th_freight: 'Freight',
    th_floor_pct: 'Floor %',
    th_rounding: 'Rounding',
    th_auto_reprice: 'Auto-Reprice',
    th_actions: 'Actions',
    rule_disabled_tag: '(Disabled)',
    rule_live_tag: '(Live)',
    rule_buf_tag: 'buf',
    rule_scheduled: 'Scheduled',
    rule_manual_queue: 'Manual Queue',
    btn_edit: 'Edit',
    btn_disable: 'Disable',
    btn_enable: 'Enable',
    rules_empty: 'No custom rules configured. Default 35% margin floor applies globally.',
    rule_form_edit_title: 'Edit Landed-Cost Rule',
    rule_form_add_title: 'Add Landed-Cost Rule',
    rule_form_edit_sub: 'Updating "{name}" in place. Preserves existing enabled state ({state}).',
    rule_form_add_sub: 'Define supplier currency, customs duty, inbound freight, payment fee, and target floor.',
    state_enabled: 'Enabled',
    state_disabled: 'Disabled',
    btn_cancel_edit: 'Cancel Edit',
    lbl_rule_name: 'Rule Name',
    ph_rule_name: 'e.g. UK Apparel Tariff',
    lbl_scope_type: 'Scope Type',
    opt_vendor: 'Vendor',
    opt_product_type: 'Product Type',
    opt_tag: 'Tag',
    opt_global: 'Global Catalog',
    lbl_scope_val: 'Scope Value',
    ph_scope_val: 'Exact match value',
    lbl_supplier_currency: 'Supplier Currency',
    lbl_fx_override: 'FX Multiplier Override (optional)',
    ph_live_fx: 'Live FX',
    lbl_fx_buffer: 'FX Volatility Buffer (%)',
    lbl_duty: 'Customs Duty (%)',
    lbl_freight_fixed: 'Freight Fixed ({sym}/unit)',
    lbl_freight_pct: 'Freight (%)',
    lbl_fee_pct: 'Payment Fee (%)',
    lbl_fee_fixed: 'Payment Fixed ({sym})',
    lbl_floor: 'Target Margin Floor (%)',
    lbl_rounding: 'Rounding',
    opt_exact: 'Exact',
    lbl_auto_apply: 'Enable scheduled auto-repricing',
    lbl_auto_apply_gate: ' (Automation plan or higher)',
    btn_save_changes: 'Save Changes',
    btn_save_rule: 'Save Cost Rule',

    // Supplier CSV panel
    supplier_title: 'Supplier Cost CSV Diff & Dry-Run',
    supplier_sub:
      'Compare incoming vendor cost sheets against your live Shopify SKUs and landed-cost rules before changing prices.',
    btn_load_sample_csv: 'Load Sample Cost Hike CSV',
    btn_upload_csv: 'Upload CSV',
    lbl_supplier_csv: 'Supplier CSV (SKU + New Cost columns; optional Currency)',
    lbl_update_unit_cost: 'Also update Shopify product cost per item',
    btn_preview_diff: 'Preview Supplier Diff',
    btn_apply_matched: 'Snapshot & Apply {count} Matched SKUs',
    chip_matched: 'Matched: {count}',
    chip_unmatched: 'Unmatched: {count}',
    chip_parse_warnings: 'Parse warnings: {count}',
    th_new_cost: 'New Cost',
    th_cost_change: 'Unit Cost',
    th_new_landed: 'New Landed',
    th_margin_shift: 'Margin Shift',
    supplier_modal_title: 'Confirm Supplier CSV Update ({count} SKUs)',
    supplier_modal_sub:
      'Review matched price and unit-cost changes before saving a pre-change rollback snapshot.',
    chip_currency_mismatch: 'CSV {csv} ≠ Rule {rule}',
    scope_all: 'All',
    scope_vendor: 'Vendor',
    scope_productType: 'Type',
    scope_tag: 'Tag',
    aria_delete_rule: 'Delete {name}',
    aria_fx_rates: 'Reference exchange rates',
    aria_select_sku: 'Select {sku}',
    aria_safe_price_sku: 'Safe price for {sku}',
    aria_reset_safe_price: 'Reset safe price for {sku}',
    title_reset_safe_price: 'Reset to auto-calculated safe price',
    title_omnibus_excess: 'Compare-at exceeds 30-day lowest ({low}) by {delta}',
    aria_confirm_reprice: 'Confirm safe repricing',
    aria_language: 'Language',
    aria_kpi_summary: 'Catalog margin summary',
    aria_shock_simulator: 'What-if shock simulator',
    aria_audit_queue: 'Margin audit table',
    aria_history_list: 'Rollback job history',
    aria_billing_toolbar: 'Billing cycle and support links',
    aria_markets_table: 'Market local price breakdown',
    aria_rules_table: 'Configured cost rules and exchange rates',
    aria_supplier_diff: 'Supplier CSV cost comparison',
    aria_filter_variants: 'Filter variants',
    aria_filter_vendor: 'Filter by vendor',
    aria_filter_collections: 'Filter by collections',
    ph_search_vendor: 'Filter vendor…',
    ph_search_collections: 'Collections (multi-select)…',
    ph_search_options: 'Search options…',
    combobox_no_matches: 'No matching options',
    aria_remove_collection: 'Remove {name} collection filter',
    btn_clear_collections: 'Clear collections',
    aria_selected_count: '{count} selected',
    aria_select_market: 'Select Shopify Market',
    aria_market_params: 'Active market tax and rounding parameters',
    fx_short: 'FX',
    notice_omnibus_cleared: 'Cleared EU Omnibus compare-at clamp selection.',
    notice_plan_switched: 'Switched interactive demo to {plan} ({interval}).',
    job_label_reprice: 'Inkbevel Margin Reprice ({count} SKUs)',
    job_label_reprice_omnibus: 'Inkbevel Margin & Omnibus Reprice ({count} SKUs)',
    job_label_supplier: 'Supplier CSV Update ({count} SKUs)',
    err_load_audit: 'Failed to load margin audit.',
    err_sync_billing: 'Failed to sync subscription.',
    err_apply_reprice: 'Reprice apply failed.',
    err_save_rule: 'Failed to save rule.',
    err_delete_rule: 'Failed to delete rule.',
    err_rollback: 'Rollback failed.',
    err_billing: 'Billing request failed.',
    err_supplier_apply: 'Supplier apply failed.',
    base_store_meta: 'Base {price} {currency}',

    // Markets panel
    markets_title: 'Multi-Market Margin Floors & Local FX Pricing',
    markets_sub:
      'Preview VAT/GST-inclusive local prices and market duty surcharges across international Shopify Markets using daily exchange rates ({date}).',
    btn_download_market_csv: 'Download {code} Price List CSV',
    markets_gate_text:
      'Live Multi-Market preview is unlocked below. Exporting Shopify Markets Price List CSVs requires the Multi-Market ($129/mo) plan.',
    btn_switch_multimarket: 'Switch Demo to Multi-Market',
    btn_view_billing: 'View Plans & Billing',
    market_need_lift: '{count} SKUs need lift',
    market_avg_lift: 'avg +{pct}%',
    lbl_vat: 'VAT / GST Included (%)',
    lbl_duty_surcharge: 'Market Duty Surcharge (%)',
    lbl_local_rounding: 'Local Rounding ({currency})',
    opt_jpy_99: 'Ends in 90 (e.g. ¥14,990)',
    opt_jpy_95: 'Nearest 50',
    opt_jpy_00: 'Nearest 100',
    lbl_filter_skus: 'Filter SKUs',
    ph_filter_skus: 'SKU, product, vendor…',
    markets_math_impossible:
      'VAT/GST % plus payment fees leave too little room to reach the target margin floor for one or more SKUs. Lower VAT % or adjust rule floor.',
    th_local_landed: 'Local Landed Cost',
    th_current_local: 'Current Local Price',
    th_market_margin: 'Market Margin %',
    th_target_floor: 'Target Floor',
    th_market_safe: 'Market Safe Price',
    base_usd_meta: 'Base ${price} USD',
    markets_empty: 'No SKUs match "{q}".',
    mkt_US: 'United States',
    mkt_EU: 'European Union',
    mkt_UK: 'United Kingdom',
    mkt_JP: 'Japan',
    mkt_CA: 'Canada',
  },
  ko: {
    connecting_store: '스토어 연결 중...',
    mode_demo: '인터랙티브 데모',
    mode_live: 'Shopify 라이브 스토어',
    btn_reset_demo: '데모 데이터 초기화',
    btn_home: '홈',
    btn_free_audit: '무료 CSV 진단',
    nav_views_aria: '콘솔 메뉴',
    tab_audit: '마진 보호 큐',
    tab_rules: '원가 규칙 & 환율',
    tab_supplier: '공급사 CSV 비교',
    tab_markets: '멀티마켓 & 환율',
    tab_history: '롤백 이력',
    tab_billing: '요금제 & 결제',
    banner_demo:
      '24개 크로스보더 SKU, 일일 환율, EU Omnibus 30일 최저가 검사, 원클릭 롤백이 포함된 인터랙티브 데모 모드입니다.',
    btn_dismiss: '닫기',
    btn_refresh: '새로고침',
    kpi_loss: '적자 SKU',
    kpi_below: '마진 하한 미달 SKU',
    kpi_healthy: '정상 SKU',
    kpi_omnibus: 'EU Omnibus 위험',
    kpi_bleed: '예상 월 마진 손실',
    kpi_protected: '보호 가능한 월 수익',
    kpi_impossible_sub: '계산 불가 {count}개 (수수료+하한 ≥ 99%)',
    per_mo_suffix: '/월',
    queue_title: '마진 위반 및 가격 조정 승인 큐',
    queue_sub:
      '활성 원가 규칙 위에 관세·공급가·환율 충격을 시뮬레이션하고, EU Omnibus 30일 최저가 정가 한도를 검증한 뒤 스냅샷 저장 후 반영하세요.',
    btn_clamp_omnibus: '정가를 30일 최저가로 제한 ({count})',
    btn_unclamp_omnibus: 'Omnibus 제한 해제 ({count})',
    btn_dry_run: '사전 검토 및 반영 ({count}개 SKU)',
    presets_label: '시나리오 프리셋',
    preset_baseline: '기준선 (0%)',
    preset_china: '대중 관세 +25%',
    preset_fx: 'EUR/환율 급등 +8% (+3% 버퍼)',
    preset_supplier: '공급가 +12% & 운임 +{sym}4',
    sim_cost: '추가 원가 충격 (%)',
    sim_duty: '추가 관세 (%)',
    sim_fx: '환율 불리 변동 (%)',
    sim_freight: '추가 운임 ({sym}/개)',
    sim_fx_buf: '추가 환율 버퍼 (%)',
    pill_all: '전체 ({count})',
    pill_loss: '적자 ({count})',
    pill_below: '하한 미달 ({count})',
    pill_omnibus: 'Omnibus 위험 ({count})',
    pill_healthy: '정상 ({count})',
    search_placeholder: 'SKU, 상품명, 공급사, 컬렉션 검색…',
    all_vendors: '전체 공급사',
    btn_select_filtered: '필터된 위반 SKU 선택 ({count})',
    btn_select_all: '위반 SKU 전체 선택 ({count})',
    btn_clear_selection: '선택 해제',
    th_pick: '선택',
    th_sku_product: 'SKU 및 상품',
    th_rule: '적용 규칙',
    th_price: '판매가',
    th_landed: '랜디드 원가',
    th_margin: '순마진',
    th_safe: '안전 판매가',
    th_delta: '조정폭',
    th_status: '상태',
    cost_meta: '원가',
    duty_meta: '관세',
    fx_buf_meta: '환율버퍼',
    floor_meta: '하한',
    was_meta: '정가',
    low30d_meta: '30일 최저',
    break_even_meta: '손익분기',
    new_margin_meta: '조정 후',
    below_floor_inline: '{pct}% 미만',
    keep_label: '유지',
    impossible_label: '계산 불가',
    fx_unavailable_label: '환율 불가',
    status_loss: '적자',
    status_below_floor: '하한 미달',
    status_healthy: '정상',
    status_unmatched: '미일치',
    status_applied: '적용됨',
    status_partial: '부분 적용',
    status_reverted: '롤백됨',
    omnibus_badge: 'Omnibus +{delta}',
    clamp_to: '제한 → {price}',
    clear_compare_at: '정가 해제',
    clear_short: '해제',
    empty_audit: '현재 검색어와 필터 조건에 맞는 SKU가 없습니다.',
    math_impossible_banner:
      '{count}개 SKU의 결제 수수료(%) + 목표 마진 하한(%) 합계가 99% 이상입니다. 규칙의 마진 하한 또는 수수료를 낮춰야 안전 판매가를 계산할 수 있습니다.',

    // History
    history_title: '스냅샷 우선 가격 조정 이력 & 원클릭 롤백',
    history_sub:
      '모든 가격·원가 변경 전에 기존 값을 먼저 저장합니다. 중간 실패(부분 적용) 시에도 즉시 원복할 수 있습니다.',
    history_empty: '아직 기록된 가격 조정 스냅샷이 없습니다.',
    history_variants: '{count}개 옵션',
    history_created: '생성',
    history_reverted: '원복',
    btn_hide_diff: '상세 접기',
    btn_inspect_snapshot: '스냅샷 보기',
    btn_rollback: '원클릭 롤백',
    th_sku: 'SKU',
    th_product: '상품',
    th_prior_price: '변경 전 판매가',
    th_applied_price: '적용 판매가',
    th_compare_at: '할인 전 정가',
    th_prior_cost: '변경 전 원가',
    th_applied_cost: '적용 원가',

    // Billing
    billing_title: '요금제 및 Shopify 결제',
    billing_sub: '모든 유료 플랜에 14일 무료 체험이 제공됩니다. 문의:',
    bill_monthly: '월간 결제',
    bill_annual: '연간 결제 (20% 할인)',
    plan_current_chip: '사용 중',
    plan_free_note: '영구 무료 · 카탈로그 스냅샷 저장 없음',
    plan_annual_note: '연간 ${price} 청구 (20% 할인)',
    plan_monthly_note: '14일 무료 체험 · 연간 결제 시 ${price}/년',
    plan_f_1: '100% 브라우저 기반 CSV 마진 & EU Omnibus 진단',
    plan_f_2: '랜디드 원가 규칙 최대 {maxRules}개 (미리보기 전용)',
    plan_f_3: '카탈로그·스냅샷 서버 저장 없음 ($0 영구 무료)',
    plan_f_4: '읽기 전용 사전 검토 (실제 반영은 유료 플랜)',
    plan_f_5: '멀티마켓 현지 가격 실시간 미리보기',
    plan_p_1: '일괄 조정당 최대 {maxVariants}개 옵션',
    plan_p_2: '랜디드 원가 & 환율 버퍼 규칙 최대 {maxRules}개',
    plan_p_3: '{days}일 롤백 스냅샷 + 30일 Omnibus 최저가 추적',
    plan_p_4_auto: '환율·관세 변동 자동 가격 조정 스케줄',
    plan_p_4_manual: '수동 승인 큐 + SKU별 개별 가격 조정',
    plan_p_5_mm: '멀티마켓 VAT/GST, 현지 통화 하한 & 가격표 CSV 내보내기',
    plan_p_5_single: '단일 기본 마켓 (멀티마켓 실시간 미리보기 포함)',
    btn_free_active: '무료 플랜 사용 중',
    btn_free_included: '기본 무료 플랜',
    btn_current_plan: '현재 플랜',
    btn_start_trial: '14일 무료 체험 시작 ({name})',

    // Dry-run modal
    modal_title: '가격 조정 사전 검토 ({count}개 SKU)',
    modal_sub: '안전 판매가를 반영하기 전에 전체 원복용 스냅샷을 먼저 저장합니다.',
    th_new_price: '새 판매가',
    th_new_margin: '조정 후 마진 %',
    chip_custom: '수동 조정',
    chip_omnibus_clamp: 'Omnibus 제한',
    modal_free_warn:
      'Free Audit은 카탈로그 저장 없는 미리보기 전용입니다. 실제 반영과 원클릭 롤백은 Shield ($49/월) 이상에서 가능합니다.',
    btn_cancel: '취소',
    btn_snapshot_apply: '스냅샷 저장 후 {count}건 반영',

    // Notices
    notice_omnibus_queued:
      '{count}개 SKU의 할인 전 정가를 30일 최저가로 제한 대기열에 추가했습니다. 사전 검토 및 반영에서 원클릭 롤백과 함께 적용하세요.',
    notice_applied: '{count}건 반영 완료 (롤백 스냅샷: {jobId}).',
    notice_applied_clamped:
      '{count}건 반영 완료 (Omnibus 정가 제한 {clamped}건 포함 · 스냅샷: {jobId}).',
    notice_rule_saved: '원가 규칙 "{name}"을 저장했습니다.',
    notice_rule_deleted: '원가 규칙을 삭제했습니다.',
    notice_rolled_back: '{count}개 옵션의 판매가와 원가를 변경 전 값으로 원복했습니다.',
    notice_rollback_partial:
      '롤백이 부분 완료되었습니다. 일부 옵션이 아직 복원되지 않았습니다. 작업 알림을 확인한 뒤 다시 시도하세요.',
    notice_billing_synced: '구독 상태 동기화 완료: {plan}.',
    notice_demo_reset: '인터랙티브 데모 카탈로그, 규칙, 스냅샷을 초기화했습니다.',
    notice_supplier_applied: '공급사 CSV 변경 {count}건 반영 완료 (롤백 스냅샷: {jobId}).',

    // Rules panel
    rules_title: '범위별 랜디드 원가 및 환율 규칙',
    rules_sub: '적용 우선순위: 태그 → 상품 유형 → 공급사 → 전체 카탈로그. {plan} 기준 {used}/{max}개 사용 중.',
    fx_live: '환율: 일일 실시간 ({date})',
    fx_fallback: '환율: 기준 백업 ({date})',
    fx_base: '기준 통화',
    th_rule_name: '규칙 이름',
    th_scope: '적용 범위',
    th_currency_fx: '통화 / 환율',
    th_duty_pct: '관세 %',
    th_freight: '운임',
    th_floor_pct: '마진 하한 %',
    th_rounding: '끝수 처리',
    th_auto_reprice: '자동 조정',
    th_actions: '작업',
    rule_disabled_tag: '(비활성)',
    rule_live_tag: '(실시간)',
    rule_buf_tag: '버퍼',
    rule_scheduled: '자동 스케줄',
    rule_manual_queue: '수동 승인',
    btn_edit: '수정',
    btn_disable: '비활성화',
    btn_enable: '활성화',
    rules_empty: '등록된 사용자 규칙이 없습니다. 전역 기본 마진 하한 35%가 적용됩니다.',
    rule_form_edit_title: '랜디드 원가 규칙 수정',
    rule_form_add_title: '랜디드 원가 규칙 추가',
    rule_form_edit_sub: '"{name}" 규칙을 수정합니다. 현재 활성 상태({state})가 유지됩니다.',
    rule_form_add_sub: '공급사 통화, 관세, 입고 운임, 결제 수수료, 목표 마진 하한을 설정하세요.',
    state_enabled: '활성',
    state_disabled: '비활성',
    btn_cancel_edit: '수정 취소',
    lbl_rule_name: '규칙 이름',
    ph_rule_name: '예: 유럽 가죽 관세 규칙',
    lbl_scope_type: '적용 대상 유형',
    opt_vendor: '공급사 (Vendor)',
    opt_product_type: '상품 유형 (Product Type)',
    opt_tag: '태그 (Tag)',
    opt_global: '전체 카탈로그',
    lbl_scope_val: '적용 대상 값',
    ph_scope_val: '정확히 일치하는 값 입력',
    lbl_supplier_currency: '공급사 통화',
    lbl_fx_override: '환율 배수 수동 지정 (선택)',
    ph_live_fx: '실시간 환율 사용',
    lbl_fx_buffer: '환율 변동성 버퍼 (%)',
    lbl_duty: '관세율 (%)',
    lbl_freight_fixed: '고정 운임 ({sym}/개)',
    lbl_freight_pct: '비율 운임 (%)',
    lbl_fee_pct: '결제 수수료 (%)',
    lbl_fee_fixed: '고정 결제 수수료 ({sym})',
    lbl_floor: '목표 마진 하한 (%)',
    lbl_rounding: '끝수 처리',
    opt_exact: '정확값',
    lbl_auto_apply: '정기 자동 가격 조정 활성화',
    lbl_auto_apply_gate: ' (Automation 플랜 이상)',
    btn_save_changes: '변경 사항 저장',
    btn_save_rule: '원가 규칙 저장',

    // Supplier CSV panel
    supplier_title: '공급사 원가 CSV 비교 및 사전 검토',
    supplier_sub:
      '공급사 신규 원가표를 현재 Shopify SKU와 랜디드 원가 규칙에 대조해 가격 변경 전에 미리 확인하세요.',
    btn_load_sample_csv: '샘플 원가 인상 CSV 불러오기',
    btn_upload_csv: 'CSV 업로드',
    lbl_supplier_csv: '공급사 CSV (SKU + 신규 원가 컬럼, 선택: 통화)',
    lbl_update_unit_cost: 'Shopify 상품 단가(Cost per item)도 함께 업데이트',
    btn_preview_diff: '공급사 변경 미리보기',
    btn_apply_matched: '일치한 {count}개 SKU 스냅샷 저장 및 반영',
    chip_matched: '일치: {count}',
    chip_unmatched: '미일치: {count}',
    chip_parse_warnings: '파싱 경고: {count}',
    th_new_cost: '신규 원가',
    th_cost_change: '상품 단가',
    th_new_landed: '신규 랜디드 원가',
    th_margin_shift: '마진 변화',
    supplier_modal_title: '공급사 CSV 변경 반영 확인 ({count}개 SKU)',
    supplier_modal_sub:
      '변경 전 롤백 스냅샷을 저장하기 전에 일치한 판매가·단가 변경 내역을 최종 확인하세요.',
    chip_currency_mismatch: 'CSV {csv} ≠ 규칙 {rule}',
    scope_all: '전체',
    scope_vendor: '공급사',
    scope_productType: '상품 유형',
    scope_tag: '태그',
    aria_delete_rule: '{name} 삭제',
    aria_fx_rates: '기준 환율',
    aria_select_sku: '{sku} 선택',
    aria_safe_price_sku: '{sku} 안전 판매가',
    aria_reset_safe_price: '{sku} 안전 판매가 초기화',
    title_reset_safe_price: '자동 계산된 안전 판매가로 복원',
    title_omnibus_excess: '정가가 30일 최저가({low})를 {delta} 초과합니다',
    aria_confirm_reprice: '안전 가격 반영 확인',
    aria_language: '언어 선택',
    aria_kpi_summary: '카탈로그 마진 요약',
    aria_shock_simulator: '시나리오 충격 시뮬레이터',
    aria_audit_queue: '마진 감사 테이블',
    aria_history_list: '롤백 작업 이력',
    aria_billing_toolbar: '결제 주기 및 지원 링크',
    aria_markets_table: '마켓별 현지 가격 표',
    aria_rules_table: '설정된 원가 규칙 및 환율',
    aria_supplier_diff: '공급사 CSV 원가 비교',
    aria_filter_variants: '옵션 상태 필터',
    aria_filter_vendor: '공급사 필터',
    aria_filter_collections: '컬렉션 필터',
    ph_search_vendor: '공급사 검색…',
    ph_search_collections: '컬렉션 선택 (복수)…',
    ph_search_options: '옵션 검색…',
    combobox_no_matches: '일치하는 옵션이 없습니다',
    aria_remove_collection: '{name} 컬렉션 필터 제거',
    btn_clear_collections: '컬렉션 초기화',
    aria_selected_count: '{count}개 선택됨',
    aria_select_market: 'Shopify 마켓 선택',
    aria_market_params: '선택 마켓 세금 및 끝수 설정',
    fx_short: '환율',
    notice_omnibus_cleared: 'EU Omnibus 정가 제한 선택을 해제했습니다.',
    notice_plan_switched: '인터랙티브 데모를 {plan} ({interval}) 플랜으로 전환했습니다.',
    job_label_reprice: 'Inkbevel 마진 가격 조정 ({count}개 SKU)',
    job_label_reprice_omnibus: 'Inkbevel 마진·Omnibus 가격 조정 ({count}개 SKU)',
    job_label_supplier: '공급사 CSV 업데이트 ({count}개 SKU)',
    err_load_audit: '마진 진단을 불러오지 못했습니다.',
    err_sync_billing: '구독 상태를 동기화하지 못했습니다.',
    err_apply_reprice: '가격 조정 반영에 실패했습니다.',
    err_save_rule: '규칙 저장에 실패했습니다.',
    err_delete_rule: '규칙 삭제에 실패했습니다.',
    err_rollback: '롤백에 실패했습니다.',
    err_billing: '결제 요청에 실패했습니다.',
    err_supplier_apply: '공급사 CSV 반영에 실패했습니다.',
    base_store_meta: '기본 {price} {currency}',

    // Markets panel
    markets_title: '멀티마켓 마진 하한 & 현지 통화 가격',
    markets_sub:
      '일일 환율({date}) 기준으로 해외 Shopify 마켓별 VAT/GST 포함 현지 가격과 추가 관세를 미리 계산하세요.',
    btn_download_market_csv: '{code} 마켓 가격표 CSV 다운로드',
    markets_gate_text:
      '아래에서 멀티마켓 실시간 미리보기를 확인할 수 있습니다. Shopify Markets 가격표 CSV 내보내기는 Multi-Market ($129/월) 플랜에서 제공됩니다.',
    btn_switch_multimarket: '데모를 Multi-Market으로 전환',
    btn_view_billing: '요금제 및 결제 보기',
    market_need_lift: '인상 필요 {count}개',
    market_avg_lift: '평균 +{pct}%',
    lbl_vat: '포함 VAT / GST (%)',
    lbl_duty_surcharge: '마켓 추가 관세 (%)',
    lbl_local_rounding: '현지 끝수 처리 ({currency})',
    opt_jpy_99: '90 단위 끝수 (예: ¥14,990)',
    opt_jpy_95: '50 단위 올림',
    opt_jpy_00: '100 단위 올림',
    lbl_filter_skus: 'SKU 검색',
    ph_filter_skus: 'SKU, 상품명, 공급사…',
    markets_math_impossible:
      '일부 SKU에서 VAT/GST(%)와 결제 수수료로 인해 목표 마진 하한을 달성할 수 없습니다. VAT 비율 또는 규칙 마진 하한을 조정하세요.',
    th_local_landed: '현지 랜디드 원가',
    th_current_local: '현재 현지 가격',
    th_market_margin: '마켓 마진 %',
    th_target_floor: '목표 하한',
    th_market_safe: '마켓 안전 가격',
    base_usd_meta: '기본 ${price} USD',
    markets_empty: '"{q}"에 일치하는 SKU가 없습니다.',
    mkt_US: '미국',
    mkt_EU: '유럽연합',
    mkt_UK: '영국',
    mkt_JP: '일본',
    mkt_CA: '캐나다',
  },
} as const;

export type I18nKey = keyof typeof DICT.en;

export function t(lang: Lang, key: I18nKey, vars?: Record<string, string | number>): string {
  const table = DICT[lang] ?? DICT.en;
  let text: string = table[key] ?? DICT.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}
