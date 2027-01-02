(function () {
  'use strict';

  const SAMPLE_SKUS = [
    { handle: 'arcstudio-anc-over-ear-headphones', title: 'ArcStudio ANC Over-Ear Headphones', sku: 'ARC-ANC-01', price: 129.99, compareAt: 149.99, lowest30d: 129.99, cost: 86.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'pocket-usb-c-hi-res-dac-amp', title: 'Pocket USB-C Hi-Res DAC Amp', sku: 'ARC-DAC-02', price: 54.99, compareAt: 64.99, lowest30d: 64.99, cost: 38.5, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'broadcast-cardioid-usb-microphone', title: 'Broadcast Cardioid USB Microphone', sku: 'ARC-MIC-03', price: 89.99, compareAt: 109.99, lowest30d: 89.99, cost: 58.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'true-wireless-studio-earbuds-gen-3', title: 'True Wireless Studio Earbuds Gen 3', sku: 'ARC-POD-04', price: 79.99, compareAt: 99.99, lowest30d: 79.99, cost: 44.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: '10-port-thunderbolt-4-desk-dock', title: '10-Port Thunderbolt 4 Desk Dock', sku: 'ARC-HUB-05', price: 159.99, compareAt: 189.99, lowest30d: 189.99, cost: 98.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'braided-240w-usb-c-cable-2m', title: 'Braided 240W USB-C Cable 2m', sku: 'ARC-CBL-06', price: 24.99, compareAt: null, lowest30d: 24.99, cost: 7.2, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 5 },
    { handle: 'pebbled-calfskin-work-tote-15', title: 'Pebbled Calfskin Work Tote 15"', sku: 'MIL-TOT-07', price: 245.0, compareAt: 280.0, lowest30d: 245.0, cost: 145.65, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'full-grain-bridle-dress-belt', title: 'Full-Grain Bridle Dress Belt', sku: 'MIL-BLT-08', price: 78.0, compareAt: 92.0, lowest30d: 92.0, cost: 46.74, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'slim-bifold-cardholder', title: 'Slim Bifold Cardholder', sku: 'MIL-WLT-09', price: 62.0, compareAt: null, lowest30d: 62.0, cost: 26.63, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'structured-14-laptop-folio', title: 'Structured 14" Laptop Folio', sku: 'MIL-SLV-10', price: 138.0, compareAt: 160.0, lowest30d: 138.0, cost: 80.43, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'rfid-travel-passport-sleeve', title: 'RFID Travel Passport Sleeve', sku: 'MIL-PAS-11', price: 58.0, compareAt: null, lowest30d: 58.0, cost: 22.83, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'brass-clasp-leather-key-fob', title: 'Brass Clasp Leather Key Fob', sku: 'MIL-KEY-12', price: 36.0, compareAt: null, lowest30d: 36.0, cost: 12.17, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 4 },
    { handle: 'stoneware-pour-over-carafe-set', title: 'Stoneware Pour-Over Carafe Set', sku: 'GZH-MUG-13', price: 46.95, compareAt: 54.95, lowest30d: 54.95, cost: 30.94, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'hand-glazed-ramen-bowl-set-4pc', title: 'Hand-Glazed Ramen Bowl Set (4pc)', sku: 'GZH-BOW-14', price: 58.95, compareAt: 69.95, lowest30d: 69.95, cost: 39.78, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'matte-dinnerware-plate-set-6pc', title: 'Matte Dinnerware Plate Set (6pc)', sku: 'GZH-PLT-15', price: 74.95, compareAt: 89.95, lowest30d: 74.95, cost: 47.65, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'fluted-architectural-ceramic-vase', title: 'Fluted Architectural Ceramic Vase', sku: 'GZH-VAS-16', price: 42.95, compareAt: null, lowest30d: 42.95, cost: 19.61, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 6 },
    { handle: 'cast-iron-clay-tea-infuser-pot', title: 'Cast-Iron & Clay Tea Infuser Pot', sku: 'GZH-TEA-17', price: 52.95, compareAt: 62.95, lowest30d: 62.95, cost: 30.11, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'stackable-espresso-cup-duo', title: 'Stackable Espresso Cup Duo', sku: 'GZH-TRY-18', price: 32.95, compareAt: null, lowest30d: 32.95, cost: 12.15, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 6 },
    { handle: '3-layer-alpine-shell-jacket', title: '3-Layer Alpine Shell Jacket', sku: 'NRD-JKT-19', price: 189.99, compareAt: 229.99, lowest30d: 189.99, cost: 108.0, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 4 },
    { handle: 'merino-grid-midlayer-half-zip', title: 'Merino Grid Midlayer Half-Zip', sku: 'NRD-FLC-20', price: 112.99, compareAt: 129.99, lowest30d: 129.99, cost: 58.5, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 4 },
    { handle: 'waterproof-28l-commuter-daypack', title: 'Waterproof 28L Commuter Daypack', sku: 'NRD-PCK-21', price: 124.99, compareAt: 149.99, lowest30d: 124.99, cost: 64.0, vendor: 'Nordic Trail Outfitters', type: 'Gear', currency: 'USD', baseDuty: 4 },
    { handle: 'vacuum-insulated-titanium-flask', title: 'Vacuum-Insulated Titanium Flask', sku: 'NRD-BTL-22', price: 54.99, compareAt: null, lowest30d: 54.99, cost: 20.5, vendor: 'Nordic Trail Outfitters', type: 'Gear', currency: 'USD', baseDuty: 3 },
    { handle: 'ripstop-5-panel-trail-cap', title: 'Ripstop 5-Panel Trail Cap', sku: 'NRD-CAP-23', price: 34.99, compareAt: null, lowest30d: 34.99, cost: 9.8, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 3 },
    { handle: 'cushioned-merino-hiking-socks-3pk', title: 'Cushioned Merino Hiking Socks 3pk', sku: 'NRD-SCK-24', price: 42.99, compareAt: null, lowest30d: 42.99, cost: 13.4, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 3 }
  ];

  const PRESETS = {
    baseline: { costPct: 0, dutyPct: 0, fxPct: 0, fxBufPct: 0, freightVal: 0, freightMode: 'fixed' },
    china_tariff: { costPct: 0, dutyPct: 25, fxPct: 0, fxBufPct: 0, freightVal: 3.5, freightMode: 'fixed' },
    eur_fx: { costPct: 0, dutyPct: 0, fxPct: 8, fxBufPct: 3, freightVal: 3.5, freightMode: 'fixed' },
    supplier_freight: { costPct: 12, dutyPct: 0, fxPct: 0, fxBufPct: 0, freightVal: 4, freightMode: 'fixed' }
  };

  const ANNUAL_NOTES = {
    shield: { en: '$470/yr billed annually · 14-day free trial', ko: '연 $470 청구 · 14일 무료 체험' },
    automation: { en: '$758/yr billed annually · 14-day free trial', ko: '연 $758 청구 · 14일 무료 체험' },
    multi_market: { en: '$1,238/yr billed annually · 14-day free trial', ko: '연 $1,238 청구 · 14일 무료 체험' }
  };

  const LANG_STORAGE_KEY = 'inkbevel_lang';
  const LEGACY_LANG_STORAGE_KEY = 'inkbevel_site_lang';

  const I18N = {
    en: {
      nav_audit: 'CSV Audit Tool',
      nav_how: 'How It Works',
      nav_pricing: 'Pricing',
      nav_support: 'Support',
      cta_sandbox: 'Launch Demo',
      hero_title: 'Protect Shopify margins and EU Omnibus compliance before costs shift.',
      hero_lead: 'Simulate customs duty spikes, supplier price increases, FX volatility buffers, and EU 30-day lowest-price compare-at rules—then download a Shopify price update CSV or automate repricing with 1-click rollback.',
      hero_cta_audit: 'Run Free CSV Audit',
      hero_cta_demo: 'Open Shopify App Demo',
      hero_privacy: 'Runs 100% inside your browser. Zero CSV files leave your device. No signup required.',
      formula_title: 'Landed Cost, Break-Even & Omnibus Model',
      formula_badge: 'Verified Math',
      formula_landed_dt: 'Landed Cost + FX Buffer',
      formula_rev_dt: 'Break-Even Price',
      formula_floor_dt: 'Safe Price Floor',
      formula_floor_dd: '(Landed Cost + Fixed Fee) ÷ (1 − Fee% − Floor%) + .99/.95/.00',
      formula_omnibus_dt: 'EU Omnibus 30d Rule',
      formula_omnibus_dd: 'Compare-At Price ≤ Lowest Price in Prior 30 Days',
      audit_title: 'Free CSV Margin & EU Omnibus Risk Audit',
      audit_sub: 'Drop a Shopify Product Export CSV (including optional 30d Lowest Price column) or inspect the preloaded 24-SKU cross-border store below.',
      btn_reset_sample: 'Reset 24-SKU Sample',
      btn_upload_csv: 'Upload CSV',
      dropzone_hint: 'Drop Shopify export CSV (Handle, Title, Variant SKU, Variant Price, Cost per item, optional 30d Lowest Price) or click Upload CSV',
      presets_label: 'Scenario Presets',
      preset_baseline: 'Baseline (0%)',
      preset_china: 'China Tariff +25%',
      preset_fx: 'EUR/FX Spike +8% (+3% Buf)',
      preset_supplier: 'Supplier +12% & Freight +{freight}',
      ctrl_cost: 'Supplier Cost Shift (%)',
      ctrl_duty: 'Customs Duty / Tariff (%)',
      ctrl_fx: 'FX Shift (%)',
      ctrl_fx_buf: 'FX Volatility Buffer (%)',
      ctrl_floor: 'Target Margin Floor (%)',
      advanced_title: 'Advanced: Currency, freight, payment fees, rounding & volume',
      ctrl_currency: 'Store Currency',
      ctrl_freight: 'Inbound Freight',
      opt_fixed: 'Fixed/unit',
      opt_pct: '% cost',
      ctrl_fee_pct: 'Payment Fee (%)',
      ctrl_fee_fixed: 'Payment Fixed Fee',
      ctrl_rounding: 'Psych Rounding',
      opt_exact: 'Exact',
      ctrl_units: 'Est. Monthly Units / SKU',
      kpi_loss_label: 'Loss-Making SKUs (<0%)',
      kpi_below_label: 'Below Floor SKUs',
      kpi_omnibus_label: 'EU Omnibus Risks',
      kpi_bleed_label: 'Est. Monthly Margin Bleed',
      kpi_protected_label: 'Protected Monthly Profit',
      pill_all: 'All',
      pill_loss: 'Loss',
      pill_below: 'Below Floor',
      pill_omnibus: 'Omnibus Risk',
      pill_healthy: 'Healthy',
      search_placeholder: 'Search SKU, product, vendor, type…',
      sort_label: 'Sort',
      sort_bleed: 'Highest Bleed',
      sort_margin: 'Lowest Margin %',
      sort_delta: 'Largest Price Delta',
      sort_sku: 'SKU (A–Z)',
      export_cost_toggle: 'Update Cost per item (shifted unit cost)',
      btn_clamp_omnibus: 'Clamp Compare-at to 30-day lowest',
      btn_clamp_omnibus_on: 'Omnibus Clamped ({count} SKUs)',
      btn_export_shopify: 'Download Shopify Price Update CSV',
      btn_export_report: 'Download Margin Risk Report CSV',
      th_sku: 'SKU',
      th_product: 'Product',
      th_price: 'Current Price',
      th_landed: 'Landed Cost',
      th_margin: 'Shocked Margin',
      th_safe: 'Safe Price',
      th_delta: 'Delta',
      th_status: 'Status',
      arch_title: 'Built for Cross-Border Shopify Teams',
      arch_sub: 'Go beyond manual spreadsheets. Run Inkbevel Margin inside Shopify Admin for continuous duty, FX buffer, and EU Omnibus price governance.',
      arch_cta: 'Inspect Embedded App Demo',
      ledger_1_h: 'Landed-Cost & FX Buffer Rules',
      ledger_1_p: 'Assign customs duty, inbound freight, payment fees, FX volatility buffers, and target margin floors by Vendor, Product Type, Tag, or Global catalog using daily exchange rates or custom overrides.',
      ledger_2_h: 'EU Omnibus 30-Day Lowest Price Guard',
      ledger_2_p: 'Track each product\'s 30-day lowest selling price, highlight non-compliant compare-at discounts with exact excess amounts, and clamp compare-at prices in one click before publishing promotions.',
      ledger_3_h: 'Dry-Run Queue & 1-Click Rollback',
      ledger_3_p: 'Review supplier cost sheets and proposed prices before updating live Shopify products. Every batch saves prior price, compare-at price, and unit cost for instant 1-click rollback.',
      pricing_title: 'Transparent Pricing for Margin Protection',
      pricing_sub: 'Start free with the in-browser CSV Margin & EU Omnibus Audit ($0 forever). All paid plans include a 14-day free trial via Shopify Billing.',
      bill_monthly: 'Monthly',
      bill_annual: 'Annual (Save 20%)',
      per_mo: '/mo',
      plan_f_name: 'Free Audit',
      plan_f_sub: 'Free forever · 100% local browser audit',
      plan_f_1: '100% in-browser CSV Margin & EU Omnibus audit',
      plan_f_2: 'FX Volatility Buffer & Break-Even Price modeling',
      plan_f_3: '1-click compare-at clamping & Shopify CSV export',
      plan_f_4: 'Read-only Shopify catalog preview (up to 3 rules)',
      plan_f_cta: 'Run Free CSV Audit',
      plan_trial: '14-day free trial · Billed via Shopify',
      plan_popular: 'Most Popular',
      plan_s_1: 'Up to 1,000 variants per reprice batch',
      plan_s_2: '15 landed-cost & FX buffer rules',
      plan_s_3: 'Supplier CSV diff, custom overrides & 30d Omnibus guard',
      plan_s_4: '30-day verified 1-click rollback snapshots',
      plan_s_cta: 'Try Interactive Demo',
      plan_a_1: 'Up to 2,500 variants per reprice batch',
      plan_a_2: '50 landed-cost & FX buffer rules',
      plan_a_3: 'Scheduled FX & margin-floor auto-repricing',
      plan_a_4: '60-day verified 1-click rollback snapshots',
      plan_a_cta: 'Launch Automation Demo',
      plan_m_1: 'Up to 5,000 variants per reprice batch',
      plan_m_2: '200 rules across multi-currency suppliers',
      plan_m_3: 'Multi-market VAT/GST, local FX floors & Price List CSV',
      plan_m_4: '90-day rollback history & 30d Omnibus history',
      plan_m_cta: 'Explore Multi-Market Demo',
      footer_audit: 'Free CSV Audit',
      footer_demo: 'Embedded App Demo',
      footer_privacy: 'Privacy Policy',
      // Dynamic strings
      all_vendors: 'All Vendors',
      status_loss: 'Loss',
      status_below_floor: 'Below Floor',
      status_healthy: 'Healthy',
      keep_label: 'Keep',
      impossible_label: 'Impossible',
      break_even_label: 'Break-even',
      was_label: 'Was',
      low30d_label: '30d low',
      omnibus_badge: 'Omnibus +{delta}',
      clamped_to: 'Clamped → {price}',
      clamped_clear: 'Clamped → Clear compare-at',
      empty_filter: 'No SKUs match the current search and filter criteria.',
      sample_loaded: 'Loaded sample: 24-SKU Cross-Border Store (USD, EUR, CNY supplier costs · 8 EU Omnibus risks)',
      math_warn: 'Target Margin Floor % + Payment Fee % must stay below 99% to calculate a valid Safe Price.',
      math_warn_fee: 'Payment Fee % must stay below 99% to calculate valid Break-Even and Safe Prices.',
      csv_err_empty: 'CSV file needs a header row and at least one product row.',
      csv_err_cols: 'Could not detect required columns. Include Shopify columns ("Variant Price" and "Cost per item") or generic "price" and "cost" headers.',
      csv_err_rows: 'No rows with valid numeric Price and Cost values were found in "{file}".',
      csv_loaded: 'Loaded "{file}": {count} SKUs parsed locally (0 bytes uploaded)',
      csv_loaded_aux: 'Loaded "{file}": {count} SKUs parsed locally ({aux} auxiliary image rows preserved · 0 bytes uploaded)',
      csv_loaded_skipped: 'Loaded "{file}": {count} SKUs parsed locally ({skipped} invalid rows skipped · 0 bytes uploaded)',
      csv_loaded_aux_skipped: 'Loaded "{file}": {count} SKUs parsed locally ({aux} image rows preserved · {skipped} invalid rows skipped · 0 bytes uploaded)',
      badge_sample: 'Shopify multi-variant format (8 columns)',
      badge_preserved: 'Preserves all {count} uploaded columns',
      per_month_suffix: '/mo',
      adv_freight: 'Freight',
      adv_fee: 'Fee',
      adv_units: '{n} u/mo',
      aria_home: 'Inkbevel Margin home',
      aria_primary_nav: 'Primary navigation',
      aria_language: 'Language',
      aria_formula: 'Landed cost and EU Omnibus calculation model',
      aria_dropzone: 'Drop Shopify Product Export or supplier cost CSV here',
      aria_presets: 'Scenario presets',
      aria_shock_form: 'Landed cost and margin shock controls',
      aria_freight_mode: 'Inbound freight unit',
      aria_summary: 'Financial impact summary',
      aria_filter_pills: 'Filter SKUs by margin health',
      aria_search: 'Search SKUs by SKU, product, vendor, or type',
      aria_vendor: 'Filter by vendor',
      aria_billing: 'Billing interval'
    },
    ko: {
      nav_audit: 'CSV 마진 진단',
      nav_how: '작동 방식',
      nav_pricing: '요금제',
      nav_support: '문의',
      cta_sandbox: '데모 열기',
      hero_title: '원가와 환율이 변하기 전에 Shopify 마진과 EU Omnibus 규정을 지키세요.',
      hero_lead: '관세 인상, 공급가 상승, 환율 변동성 버퍼, EU 30일 최저가 정가 기준을 카탈로그 전체에 즉시 시뮬레이션하고 Shopify 가격 CSV를 받거나 원클릭 롤백으로 자동 조정하세요.',
      hero_cta_audit: '무료 CSV 마진 진단',
      hero_cta_demo: 'Shopify 앱 데모 열기',
      hero_privacy: '100% 브라우저 내부에서만 처리됩니다. CSV 파일은 외부로 전송되지 않으며 회원가입이 필요 없습니다.',
      formula_title: '랜디드 원가 · 손익분기 · EU Omnibus 모델',
      formula_badge: '검증된 수식',
      formula_landed_dt: '랜디드 원가 + 환율 버퍼',
      formula_rev_dt: '손익분기 판매가',
      formula_floor_dt: '안전 판매가 하한',
      formula_floor_dd: '(랜디드 원가 + 고정 수수료) ÷ (1 − 수수료% − 마진하한%) + .99/.95/.00',
      formula_omnibus_dt: 'EU Omnibus 30일 규정',
      formula_omnibus_dd: '할인 전 정가(Compare-At) ≤ 직전 30일 최저 판매가',
      audit_title: '무료 CSV 마진 · EU Omnibus 리스크 진단',
      audit_sub: 'Shopify 상품 내보내기 CSV(선택: 30d Lowest Price 컬럼 포함)를 놓거나 아래 24개 크로스보더 SKU 샘플로 바로 시뮬레이션하세요.',
      btn_reset_sample: '24개 샘플 초기화',
      btn_upload_csv: 'CSV 업로드',
      dropzone_hint: 'Shopify 내보내기 CSV (Handle, Title, Variant SKU, Variant Price, Cost per item, 선택 30d Lowest Price)를 놓거나 업로드를 클릭하세요',
      presets_label: '시나리오 프리셋',
      preset_baseline: '기준선 (0%)',
      preset_china: '대중 관세 +25%',
      preset_fx: 'EUR/환율 급등 +8% (+3% 버퍼)',
      preset_supplier: '공급가 +12% & 운임 +{freight}',
      ctrl_cost: '공급가 변동 (%)',
      ctrl_duty: '관세율 추가 (%)',
      ctrl_fx: '환율 변동 (%)',
      ctrl_fx_buf: '환율 변동성 버퍼 (%)',
      ctrl_floor: '목표 마진 하한 (%)',
      advanced_title: '고급 설정: 통화, 운임, 결제 수수료, 끝수 처리 및 월 판매량',
      ctrl_currency: '스토어 통화',
      ctrl_freight: '입고 운임',
      opt_fixed: '고정/개',
      opt_pct: '원가 %',
      ctrl_fee_pct: '결제 수수료 (%)',
      ctrl_fee_fixed: '고정 결제 수수료',
      ctrl_rounding: '심리적 끝수',
      opt_exact: '정확값',
      ctrl_units: 'SKU당 예상 월 판매량',
      kpi_loss_label: '적자 SKU (<0%)',
      kpi_below_label: '마진 하한 미달 SKU',
      kpi_omnibus_label: 'EU Omnibus 위반 위험',
      kpi_bleed_label: '예상 월 마진 손실',
      kpi_protected_label: '보호 가능한 월 수익',
      pill_all: '전체',
      pill_loss: '적자',
      pill_below: '하한 미달',
      pill_omnibus: 'Omnibus 위험',
      pill_healthy: '정상',
      search_placeholder: 'SKU, 상품명, 공급사, 분류 검색…',
      sort_label: '정렬',
      sort_bleed: '손실 큰 순',
      sort_margin: '마진 낮은 순',
      sort_delta: '가격 조정폭 큰 순',
      sort_sku: 'SKU (가나다/A–Z)',
      export_cost_toggle: 'Cost per item 컬럼에 조정 단가 반영',
      btn_clamp_omnibus: '정가를 30일 최저가로 일괄 제한',
      btn_clamp_omnibus_on: 'Omnibus 제한 적용됨 ({count}개 SKU)',
      btn_export_shopify: 'Shopify 가격 업데이트 CSV 다운로드',
      btn_export_report: '마진 리스크 리포트 CSV 다운로드',
      th_sku: 'SKU',
      th_product: '상품',
      th_price: '현재 판매가',
      th_landed: '랜디드 원가',
      th_margin: '충격 후 마진',
      th_safe: '안전 판매가',
      th_delta: '조정폭',
      th_status: '상태',
      arch_title: '크로스보더 Shopify 운영팀을 위한 설계',
      arch_sub: '일회성 스프레드시트를 넘어, Shopify Admin 안의 Inkbevel Margin으로 관세·환율 버퍼·EU Omnibus 정가 기준을 상시 통제하세요.',
      arch_cta: '임베디드 앱 데모 보기',
      ledger_1_h: '랜디드 원가 & 환율 변동성 버퍼 규칙',
      ledger_1_p: '공급사, 상품 유형, 태그, 전체 카탈로그 단위로 관세율, 운임, 결제 수수료, 환율 버퍼, 마진 하한을 지정합니다. 일일 실시간 환율과 수동 환율 오버라이드를 함께 지원합니다.',
      ledger_2_h: 'EU Omnibus 30일 최저가 자동 감시',
      ledger_2_p: '상품별 직전 30일 최저 판매가를 추적해 규정을 초과한 할인 전 정가(Compare-At)와 초과 금액을 표시하고, 프로모션 반영 전에 원클릭으로 안전 정가로 제한합니다.',
      ledger_3_h: '사전 승인 큐 & 원클릭 롤백',
      ledger_3_p: '공급사 원가표와 제안 가격을 라이브 스토어 반영 전에 미리 검토합니다. 모든 일괄 변경 전 기존 판매가, 정가, 원가를 저장해 즉시 원복할 수 있습니다.',
      pricing_title: '투명한 마진 보호 요금제',
      pricing_sub: '브라우저 무료 CSV 마진·Omnibus 진단은 영구 무료($0)입니다. 모든 유료 플랜은 Shopify Billing 14일 무료 체험을 제공합니다.',
      bill_monthly: '월간 결제',
      bill_annual: '연간 결제 (20% 할인)',
      per_mo: '/월',
      plan_f_name: 'Free Audit',
      plan_f_sub: '영구 무료 · 100% 브라우저 로컬 진단',
      plan_f_1: '100% 브라우저 CSV 마진 & EU Omnibus 진단',
      plan_f_2: '환율 변동성 버퍼 & 손익분기 판매가 계산',
      plan_f_3: '원클릭 30일 최저가 정가 제한 & Shopify CSV 내보내기',
      plan_f_4: 'Shopify 읽기 전용 미리보기 (규칙 3개)',
      plan_f_cta: '무료 CSV 마진 진단',
      plan_trial: '14일 무료 체험 · Shopify 청구',
      plan_popular: '추천 플랜',
      plan_s_1: '일괄 가격 조정당 최대 1,000개 옵션',
      plan_s_2: '랜디드 원가 & 환율 버퍼 규칙 15개',
      plan_s_3: '공급사 CSV 비교, 수동 가격 조정 & 30일 Omnibus 감시',
      plan_s_4: '30일 검증된 원클릭 롤백 스냅샷',
      plan_s_cta: '인터랙티브 데모 체험',
      plan_a_1: '일괄 가격 조정당 최대 2,500개 옵션',
      plan_a_2: '랜디드 원가 & 환율 버퍼 규칙 50개',
      plan_a_3: '환율·마진 하한 자동 가격 조정 스케줄',
      plan_a_4: '60일 검증된 원클릭 롤백 스냅샷',
      plan_a_cta: 'Automation 데모 열기',
      plan_m_1: '일괄 가격 조정당 최대 5,000개 옵션',
      plan_m_2: '다통화 공급사 규칙 최대 200개',
      plan_m_3: '멀티마켓 VAT/GST, 현지 통화 하한 & 가격표 CSV',
      plan_m_4: '90일 롤백 히스토리 & 30일 Omnibus 이력',
      plan_m_cta: 'Multi-Market 데모 보기',
      footer_audit: '무료 CSV 진단',
      footer_demo: '임베디드 앱 데모',
      footer_privacy: '개인정보 처리방침',
      // Dynamic strings
      all_vendors: '전체 공급사',
      status_loss: '적자',
      status_below_floor: '하한 미달',
      status_healthy: '정상',
      keep_label: '유지',
      impossible_label: '계산 불가',
      break_even_label: '손익분기',
      was_label: '정가',
      low30d_label: '30일 최저',
      omnibus_badge: 'Omnibus +{delta}',
      clamped_to: '제한 → {price}',
      clamped_clear: '제한 → 정가 해제',
      empty_filter: '현재 검색어와 필터 조건에 일치하는 SKU가 없습니다.',
      sample_loaded: '기본 샘플 로드됨: 24개 크로스보더 SKU (USD, EUR, CNY 공급 원가 · EU Omnibus 위반 8건)',
      math_warn: '유효한 안전 판매가를 계산하려면 목표 마진 하한(%) + 결제 수수료(%) 합계가 99% 미만이어야 합니다.',
      math_warn_fee: '유효한 손익분기 및 안전 판매가를 계산하려면 결제 수수료(%)가 99% 미만이어야 합니다.',
      csv_err_empty: 'CSV 파일에는 헤더 행과 최소 1개 이상의 상품 행이 필요합니다.',
      csv_err_cols: '필수 컬럼을 찾을 수 없습니다. Shopify 컬럼("Variant Price", "Cost per item") 또는 "price", "cost" 헤더를 포함해 주세요.',
      csv_err_rows: '"{file}"에서 유효한 숫자 Price/Cost 행을 찾지 못했습니다.',
      csv_loaded: '"{file}" 로드 완료: {count}개 SKU 로컬 파싱 (서버 업로드 0바이트)',
      csv_loaded_aux: '"{file}" 로드 완료: {count}개 SKU 로컬 파싱 (보조 이미지 {aux}행 보존 · 서버 업로드 0바이트)',
      csv_loaded_skipped: '"{file}" 로드 완료: {count}개 SKU 로컬 파싱 (유효하지 않은 {skipped}행 제외 · 서버 업로드 0바이트)',
      csv_loaded_aux_skipped: '"{file}" 로드 완료: {count}개 SKU 로컬 파싱 (보조 이미지 {aux}행 보존 · 유효하지 않은 {skipped}행 제외 · 서버 업로드 0바이트)',
      badge_sample: 'Shopify 다중 옵션 표준 형식 (8개 컬럼)',
      badge_preserved: '업로드된 원본 {count}개 컬럼 전체 보존',
      per_month_suffix: '/월',
      adv_freight: '운임',
      adv_fee: '수수료',
      adv_units: '월 {n}개',
      aria_home: 'Inkbevel Margin 홈',
      aria_primary_nav: '주요 탐색',
      aria_language: '언어 선택',
      aria_formula: '랜디드 원가 및 EU Omnibus 계산 모델',
      aria_dropzone: 'Shopify 상품 내보내기 CSV 또는 공급사 원가 CSV를 여기에 놓으세요',
      aria_presets: '시나리오 프리셋',
      aria_shock_form: '랜디드 원가 및 마진 충격 시뮬레이션 설정',
      aria_freight_mode: '입고 운임 단위',
      aria_summary: '재무 영향 요약',
      aria_filter_pills: '마진 상태별 SKU 필터',
      aria_search: 'SKU, 상품명, 공급사, 분류 검색',
      aria_vendor: '공급사 필터',
      aria_billing: '결제 주기 선택'
    }
  };

  function detectInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = (params.get('lang') || params.get('locale') || '').toLowerCase();
      if (q.startsWith('ko')) return 'ko';
      if (q.startsWith('en')) return 'en';
    } catch (_) {
      // Ignore URL errors
    }
    try {
      const saved =
        localStorage.getItem(LANG_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
      if (saved === 'ko' || saved === 'en') return saved;
    } catch (_) {
      // Ignore storage errors
    }
    const navLangs = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || ''];
    for (const loc of navLangs) {
      if (String(loc).toLowerCase().startsWith('ko')) return 'ko';
    }
    return 'en';
  }

  const ZERO_DECIMAL_CURRENCIES = {
    BIF: true, CLP: true, DJF: true, GNF: true, ISK: true, JPY: true, KMF: true,
    KRW: true, MGA: true, PYG: true, RWF: true, UGX: true, VND: true, VUV: true,
    XAF: true, XOF: true, XPF: true
  };

  const CURRENCY_SYMBOLS = {
    USD: '$', EUR: '€', GBP: '£', KRW: '₩', JPY: '¥', CAD: 'CA$', AUD: 'A$'
  };

  const CURRENCY_SCALE = {
    USD: 1, EUR: 0.92, GBP: 0.79, KRW: 1395, JPY: 155.2, CAD: 1.38, AUD: 1.54
  };

  let activeLang = detectInitialLang();
  let activeCurrency = 'USD';

  let dataset = SAMPLE_SKUS.slice();
  let uploadedCsv = null;
  let activeFilter = 'all';
  let activeVendor = '';
  let searchQuery = '';
  let clampOmnibusActive = false;
  let billingInterval = 'monthly';
  let lastAudit = [];
  let lastCsvError = null;

  const $ = (id) => document.getElementById(id);

  function currencyDecimals(code) {
    const key = String(code || activeCurrency || 'USD').trim().toUpperCase();
    return ZERO_DECIMAL_CURRENCIES[key] ? 0 : 2;
  }

  function currencySymbol(code) {
    const key = String(code || activeCurrency || 'USD').trim().toUpperCase();
    return CURRENCY_SYMBOLS[key] || (key + ' ');
  }

  function defaultFixedFee(code) {
    return currencyDecimals(code) === 0 ? 0 : 0.3;
  }

  function buildScaledSample(code) {
    const target = String(code || 'USD').trim().toUpperCase();
    const scale = CURRENCY_SCALE[target] || 1;
    const dec = currencyDecimals(target);
    return SAMPLE_SKUS.map((item) => ({
      ...item,
      price: roundCurrency(item.price * scale, dec),
      compareAt: item.compareAt !== null ? roundCurrency(item.compareAt * scale, dec) : null,
      lowest30d: item.lowest30d !== null ? roundCurrency(item.lowest30d * scale, dec) : null,
      cost: roundCurrency(item.cost * scale, dec),
      currency: target
    }));
  }

  function t(key, vars) {
    const dict = I18N[activeLang] || I18N.en;
    let text = dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
    if (vars) {
      for (const k of Object.keys(vars)) {
        text = text.replace('{' + k + '}', String(vars[k]));
      }
    }
    return text;
  }

  function roundMoney(v) {
    if (!Number.isFinite(v)) return 0;
    return Math.round((v + Number.EPSILON) * 100) / 100;
  }

  function roundCurrency(v, decimals) {
    if (!Number.isFinite(v)) return 0;
    const dec = decimals !== undefined ? decimals : currencyDecimals(activeCurrency);
    return dec === 0 ? Math.round(v) : roundMoney(v);
  }

  function formatMoney(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const dec = currencyDecimals(activeCurrency);
    const rounded = roundCurrency(v, dec);
    const clean = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
    const sign = clean < 0 ? '-' : '';
    const absStr = Math.abs(clean).toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
    return sign + currencySymbol(activeCurrency) + absStr;
  }

  function formatWholeMoney(v) {
    if (!Number.isFinite(v)) return currencySymbol(activeCurrency) + '0';
    const rounded = Math.round(v);
    const clean = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
    const sign = clean < 0 ? '-' : '';
    return sign + currencySymbol(activeCurrency) + Math.abs(clean).toLocaleString('en-US');
  }

  function formatPct(v, digits) {
    if (!Number.isFinite(v)) return '—';
    const d = digits !== undefined ? digits : 1;
    const threshold = Math.pow(10, -d) / 2;
    const clean = Math.abs(v) < threshold ? 0 : v;
    return clean.toFixed(d) + '%';
  }

  function applyRounding(price, mode, decimals) {
    if (!Number.isFinite(price) || price <= 0) return 0;
    const dec = decimals !== undefined ? decimals : currencyDecimals(activeCurrency);
    if (dec === 0) {
      if (mode === 'none') return Math.ceil(price - 1e-9);
      if (mode === '.00') return Math.ceil(price / 100) * 100;
      if (mode === '.95') return Math.ceil(price / 50) * 50;
      const ceilHundred = Math.ceil((price + 10) / 100) * 100;
      const candidate = ceilHundred - 10;
      return candidate >= price ? candidate : candidate + 100;
    }
    if (mode === 'none') return Math.ceil((price - 1e-9) * 100) / 100;
    const whole = Math.floor(price);
    if (mode === '.00') return Math.ceil(price);
    const suffix = mode === '.99' ? 0.99 : 0.95;
    const candidate = roundMoney(whole + suffix);
    return candidate >= price ? candidate : roundMoney(whole + 1 + suffix);
  }

  function computeBreakEvenPrice(landedCost, feePct, feeFixed, decimals) {
    const denom = 1 - feePct / 100;
    if (!Number.isFinite(landedCost) || landedCost < 0 || !Number.isFinite(denom) || denom <= 0.01) {
      return null;
    }
    const fixed = Math.max(0, feeFixed);
    if (landedCost === 0 && fixed === 0) return 0;
    const raw = (landedCost + fixed) / denom;
    return Number.isFinite(raw) && raw > 0 ? roundCurrency(raw, decimals) : null;
  }

  function solveSafePrice(landedCost, floorPct, feePct, feeFixed, rounding, decimals) {
    const denom = 1 - feePct / 100 - floorPct / 100;
    if (!Number.isFinite(landedCost) || landedCost < 0 || !Number.isFinite(denom) || denom <= 0.01) {
      return null;
    }
    const fixed = Math.max(0, feeFixed);
    if (landedCost === 0 && fixed === 0) return 0;
    const raw = (landedCost + fixed) / denom;
    if (!Number.isFinite(raw) || raw <= 0) return null;
    const dec = decimals !== undefined ? decimals : currencyDecimals(activeCurrency);
    let rounded = applyRounding(raw, rounding, dec);
    if (!Number.isFinite(rounded) || rounded <= 0) return null;
    const resultingMargin = ((rounded * (1 - feePct / 100) - fixed - landedCost) / rounded) * 100;
    if (resultingMargin + 0.0001 < floorPct) {
      const step = rounding === 'none' ? (dec === 0 ? 1 : 0.01) : (dec === 0 ? 100 : 1);
      rounded = roundCurrency(rounded + step, dec);
    }
    return rounded;
  }

  function computeOmnibus(price, compareAt, lowest30d, effectivePrice, decimals) {
    const dec = decimals !== undefined ? decimals : currencyDecimals(activeCurrency);
    const tol = dec === 0 ? 0.5 : 0.005;
    const hasCompareAt = compareAt !== null && compareAt !== undefined && Number.isFinite(compareAt) && compareAt > 0;
    const hasLowest = lowest30d !== null && lowest30d !== undefined && Number.isFinite(lowest30d) && lowest30d > 0;
    const roundedCompareAt = hasCompareAt ? roundCurrency(compareAt, dec) : null;
    const roundedLowest = hasLowest ? roundCurrency(lowest30d, dec) : null;
    const roundedPrice = roundCurrency(price, dec);
    const isDiscounted = roundedCompareAt !== null && roundedCompareAt > roundedPrice + tol;
    if (!isDiscounted || roundedLowest === null || roundedLowest <= 0) {
      return {
        omnibusViolation: false,
        omnibusExcessDelta: 0,
        omnibusSafeCompareAt: roundedCompareAt
      };
    }
    const excess = roundCurrency(roundedCompareAt - roundedLowest, dec);
    if (excess <= tol) {
      return {
        omnibusViolation: false,
        omnibusExcessDelta: 0,
        omnibusSafeCompareAt: roundedCompareAt
      };
    }
    const targetPrice = effectivePrice !== null && Number.isFinite(effectivePrice)
      ? roundCurrency(effectivePrice, dec)
      : roundedPrice;
    const safeCompareAt = roundedLowest > targetPrice + tol ? roundedLowest : null;
    return {
      omnibusViolation: true,
      omnibusExcessDelta: excess,
      omnibusSafeCompareAt: safeCompareAt
    };
  }

  function getControls() {
    return {
      costPct: Number($('ctrl-cost-pct').value) || 0,
      dutyPct: Math.max(0, Number($('ctrl-duty-pct').value) || 0),
      freightVal: Math.max(0, Number($('ctrl-freight-val').value) || 0),
      freightMode: $('ctrl-freight-mode').value,
      fxPct: Number($('ctrl-fx-pct').value) || 0,
      fxBufPct: Math.max(0, Number($('ctrl-fx-buf').value) || 0),
      feePct: Math.max(0, Number($('ctrl-fee-pct').value) || 0),
      feeFixed: Math.max(0, Number($('ctrl-fee-fixed').value) || 0),
      floorPct: Math.max(0, Number($('ctrl-floor-pct').value) || 0),
      rounding: $('ctrl-rounding').value,
      units: Math.max(1, Number($('ctrl-units').value) || 1),
      sort: $('ctrl-sort').value
    };
  }

  function scaledPresetFreight(p) {
    if (!p) return 0;
    if (p.freightMode !== 'fixed') return p.freightVal;
    const scale = CURRENCY_SCALE[activeCurrency] || 1;
    return roundCurrency(p.freightVal * scale, currencyDecimals(activeCurrency));
  }

  function formatPresetFreight(val) {
    const dec = currencyDecimals(activeCurrency);
    if (dec > 0 && Math.abs(val - Math.round(val)) < 0.001) {
      return formatWholeMoney(val);
    }
    return formatMoney(val);
  }

  function updatePresetLabels() {
    const supplierBtn = document.querySelector('.preset-chip[data-preset="supplier_freight"]');
    if (supplierBtn) {
      const freightText = formatPresetFreight(scaledPresetFreight(PRESETS.supplier_freight));
      supplierBtn.textContent = t('preset_supplier', { freight: freightText });
    }
  }

  function syncPresetHighlight(c) {
    const freightTol = currencyDecimals(activeCurrency) === 0 ? 0.5 : 0.01;
    document.querySelectorAll('.preset-chip[data-preset]').forEach((btn) => {
      const p = PRESETS[btn.dataset.preset];
      const expectedFreight = scaledPresetFreight(p);
      const matches = Boolean(
        p &&
        Math.abs(c.costPct - p.costPct) < 0.001 &&
        Math.abs(c.dutyPct - p.dutyPct) < 0.001 &&
        Math.abs(c.fxPct - p.fxPct) < 0.001 &&
        Math.abs(c.fxBufPct - p.fxBufPct) < 0.001 &&
        Math.abs(c.freightVal - expectedFreight) < freightTol &&
        c.freightMode === p.freightMode
      );
      btn.classList.toggle('is-active', matches);
      btn.setAttribute('aria-pressed', matches ? 'true' : 'false');
    });
  }

  function updateAdvancedSummary(c) {
    const freightStr =
      c.freightMode === 'pct'
        ? c.freightVal.toFixed(1) + '%'
        : formatMoney(c.freightVal);
    const roundStr = c.rounding === 'none' ? t('opt_exact') : c.rounding;
    const summaryEl = $('advanced-summary-text');
    if (summaryEl) {
      summaryEl.textContent =
        activeCurrency +
        ' · ' + t('adv_freight') + ' ' + freightStr +
        ' · ' + t('adv_fee') + ' ' + c.feePct.toFixed(1) + '%+' + formatMoney(c.feeFixed) +
        ' · ' + roundStr +
        ' · ' + t('adv_units', { n: Math.round(c.units) });
    }
  }

  function updateDatasetMetaUi() {
    const statusEl = $('dataset-status');
    const badgeEl = $('export-preserve-badge');
    if (uploadedCsv) {
      const aux = uploadedCsv.auxImageCount || 0;
      const skipped = uploadedCsv.skippedCount || 0;
      if (aux > 0 && skipped > 0) {
        statusEl.textContent = t('csv_loaded_aux_skipped', {
          file: uploadedCsv.filename,
          count: dataset.length,
          aux,
          skipped
        });
      } else if (aux > 0) {
        statusEl.textContent = t('csv_loaded_aux', {
          file: uploadedCsv.filename,
          count: dataset.length,
          aux
        });
      } else if (skipped > 0) {
        statusEl.textContent = t('csv_loaded_skipped', {
          file: uploadedCsv.filename,
          count: dataset.length,
          skipped
        });
      } else {
        statusEl.textContent = t('csv_loaded', {
          file: uploadedCsv.filename,
          count: dataset.length
        });
      }
      if (uploadedCsv.isShopifyFormat) {
        badgeEl.textContent = t('badge_preserved', { count: uploadedCsv.headers.length });
      } else {
        badgeEl.textContent = t('badge_sample');
      }
    } else {
      statusEl.textContent = t('sample_loaded');
      badgeEl.textContent = t('badge_sample');
    }

    const errBox = $('csv-error');
    if (lastCsvError) {
      errBox.textContent = t(lastCsvError.key, lastCsvError.vars);
      errBox.hidden = false;
    } else {
      errBox.hidden = true;
    }
  }

  function updatePricingUi() {
    document.querySelectorAll('.billing-toggle [data-billing]').forEach((btn) => {
      const active = btn.dataset.billing === billingInterval;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('[data-price-monthly][data-price-annual]').forEach((el) => {
      el.textContent = billingInterval === 'annual' ? el.dataset.priceAnnual : el.dataset.priceMonthly;
    });
    document.querySelectorAll('[data-plan-note]').forEach((el) => {
      const key = el.dataset.planNote;
      if (billingInterval === 'annual' && ANNUAL_NOTES[key]) {
        el.textContent = ANNUAL_NOTES[key][activeLang] || ANNUAL_NOTES[key].en;
      } else {
        el.textContent = t('plan_trial');
      }
    });
  }

  function updateClampButton(omnibusCount) {
    const btn = $('btn-clamp-omnibus');
    if (!btn) return;
    btn.disabled = omnibusCount === 0;
    btn.classList.toggle('btn-clamp-active', clampOmnibusActive && omnibusCount > 0);
    btn.setAttribute('aria-pressed', clampOmnibusActive && omnibusCount > 0 ? 'true' : 'false');
    if (clampOmnibusActive && omnibusCount > 0) {
      btn.textContent = t('btn_clamp_omnibus_on', { count: omnibusCount });
    } else {
      btn.textContent = t('btn_clamp_omnibus') + (omnibusCount > 0 ? ' (' + omnibusCount + ')' : '');
    }
  }

  function populateVendorSelect() {
    const select = $('ctrl-vendor');
    if (!select) return;
    const vendors = Array.from(
      new Set(dataset.map((item) => (item.vendor || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    if (activeVendor && !vendors.includes(activeVendor)) {
      activeVendor = '';
    }

    select.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = t('all_vendors');
    select.appendChild(allOpt);

    for (const v of vendors) {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = v;
      select.appendChild(opt);
    }
    select.value = activeVendor;
  }

  function matchesSearchAndVendor(row) {
    if (activeVendor && (row.vendor || '').trim() !== activeVendor) {
      return false;
    }
    if (searchQuery) {
      const haystack = (
        row.sku + ' ' + row.title + ' ' + (row.vendor || '') + ' ' + (row.type || '')
      ).toLowerCase();
      if (!haystack.includes(searchQuery)) return false;
    }
    return true;
  }

  function computeAudit() {
    const c = getControls();
    syncPresetHighlight(c);
    updateAdvancedSummary(c);

    const mathWarn = $('math-warning');
    const feeImpossible = c.feePct >= 99;
    const safeImpossible = 1 - c.feePct / 100 - c.floorPct / 100 <= 0.01;
    if (feeImpossible) {
      mathWarn.textContent = t('math_warn_fee');
      mathWarn.hidden = false;
    } else if (safeImpossible) {
      mathWarn.textContent = t('math_warn');
      mathWarn.hidden = false;
    } else {
      mathWarn.hidden = true;
    }

    const dec = currencyDecimals(activeCurrency);
    const rows = dataset.map((item) => {
      const shockedBase = Math.max(0, item.cost * (1 + c.costPct / 100));
      const fxAdjusted = shockedBase * Math.max(0, 1 + c.fxPct / 100) * (1 + c.fxBufPct / 100);
      const totalDutyPct = Math.max(0, (item.baseDuty || 0) + c.dutyPct);
      const freightFixed = c.freightMode === 'fixed' ? c.freightVal : 0;
      const freightPct = c.freightMode === 'pct' ? c.freightVal : 0;
      const landedCost = roundCurrency(
        Math.max(0, fxAdjusted * (1 + totalDutyPct / 100) + freightFixed + fxAdjusted * (freightPct / 100)),
        dec
      );
      const tol = dec === 0 ? 0.5 : 0.005;
      const netRevenue = item.price * (1 - c.feePct / 100) - c.feeFixed;
      const marginPct = item.price > 0 ? roundMoney(((netRevenue - landedCost) / item.price) * 100) : -100;
      const displayMarginPct = Math.abs(marginPct) < 0.05 ? 0 : marginPct;
      const status = displayMarginPct < 0 ? 'loss' : marginPct < c.floorPct ? 'below_floor' : 'healthy';
      const breakEvenPrice = computeBreakEvenPrice(landedCost, c.feePct, c.feeFixed, dec);
      const solved = solveSafePrice(landedCost, c.floorPct, c.feePct, c.feeFixed, c.rounding, dec);
      const mathImpossible = solved === null;
      const safePrice = solved !== null && status !== 'healthy' && solved > item.price ? solved : null;
      const delta = safePrice !== null ? roundCurrency(safePrice - item.price, dec) : null;
      const effectivePrice = safePrice !== null ? safePrice : item.price;

      const omnibus = computeOmnibus(item.price, item.compareAt, item.lowest30d, effectivePrice, dec);
      const rawCompareAt =
        clampOmnibusActive && omnibus.omnibusViolation ? omnibus.omnibusSafeCompareAt : item.compareAt;
      const exportedCompareAt =
        rawCompareAt !== null && rawCompareAt !== undefined && rawCompareAt <= effectivePrice + tol
          ? null
          : rawCompareAt;

      const currentUnitProfit = netRevenue - landedCost;
      const targetUnitProfit = safePrice !== null
        ? (safePrice * (1 - c.feePct / 100) - c.feeFixed) - landedCost
        : currentUnitProfit;
      const operatingLossBleed = currentUnitProfit < 0 ? -currentUnitProfit * c.units : 0;
      const monthlyBleed =
        status === 'healthy'
          ? 0
          : roundCurrency(Math.max(operatingLossBleed, (targetUnitProfit - currentUnitProfit) * c.units), dec);
      const protectedProfit = safePrice !== null ? roundCurrency(Math.max(0, (targetUnitProfit - currentUnitProfit) * c.units), dec) : 0;

      return {
        ...item,
        shockedBase: roundCurrency(shockedBase, dec),
        landedCost,
        breakEvenPrice,
        marginPct,
        safePrice,
        mathImpossible,
        delta,
        status,
        monthlyBleed,
        protectedProfit,
        floorPct: c.floorPct,
        omnibusViolation: omnibus.omnibusViolation,
        omnibusExcessDelta: omnibus.omnibusExcessDelta,
        omnibusSafeCompareAt: omnibus.omnibusSafeCompareAt,
        exportedCompareAt
      };
    });

    lastAudit = rows;
    renderSummary(rows);
    renderTable(rows, c.sort);
  }

  function renderSummary(rows) {
    let loss = 0;
    let below = 0;
    let omnibus = 0;
    let bleed = 0;
    let protectedProfit = 0;

    for (const r of rows) {
      if (r.status === 'loss') loss++;
      else if (r.status === 'below_floor') below++;
      if (r.omnibusViolation) omnibus++;
      bleed += r.monthlyBleed;
      protectedProfit += r.protectedProfit;
    }

    const moSuffix = t('per_month_suffix');
    $('kpi-loss').textContent = String(loss);
    $('kpi-below').textContent = String(below);
    const omnibusEl = $('kpi-omnibus');
    if (omnibusEl) {
      omnibusEl.textContent = String(omnibus);
      omnibusEl.classList.toggle('val-warn', omnibus > 0);
      omnibusEl.classList.toggle('val-good', omnibus === 0);
    }
    $('kpi-bleed').textContent = formatWholeMoney(bleed) + moSuffix;
    $('kpi-protected').textContent = '+' + formatWholeMoney(protectedProfit) + moSuffix;
    updateClampButton(omnibus);

    const scoped = rows.filter(matchesSearchAndVendor);
    let scopedLoss = 0;
    let scopedBelow = 0;
    let scopedHealthy = 0;
    let scopedOmnibus = 0;
    for (const r of scoped) {
      if (r.status === 'loss') scopedLoss++;
      else if (r.status === 'below_floor') scopedBelow++;
      else scopedHealthy++;
      if (r.omnibusViolation) scopedOmnibus++;
    }

    $('count-all').textContent = String(scoped.length);
    $('count-loss').textContent = String(scopedLoss);
    $('count-below').textContent = String(scopedBelow);
    const countOmnibus = $('count-omnibus');
    if (countOmnibus) countOmnibus.textContent = String(scopedOmnibus);
    $('count-healthy').textContent = String(scopedHealthy);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function statusLabel(status) {
    if (status === 'loss') return t('status_loss');
    if (status === 'below_floor') return t('status_below_floor');
    return t('status_healthy');
  }

  function renderTable(rows, sortBy) {
    const scoped = rows.filter(matchesSearchAndVendor);
    const filtered =
      activeFilter === 'all'
        ? scoped
        : activeFilter === 'omnibus'
          ? scoped.filter((r) => r.omnibusViolation)
          : scoped.filter((r) => r.status === activeFilter);

    filtered.sort((a, b) => {
      if (sortBy === 'margin') return a.marginPct - b.marginPct;
      if (sortBy === 'delta') return (b.delta || 0) - (a.delta || 0);
      if (sortBy === 'sku') return a.sku.localeCompare(b.sku);
      return b.monthlyBleed - a.monthlyBleed || b.omnibusExcessDelta - a.omnibusExcessDelta;
    });

    const tbody = $('audit-tbody');
    if (filtered.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="text-align:center;color:var(--ink-subtle);padding:24px;">' +
        escapeHtml(t('empty_filter')) +
        '</td></tr>';
      return;
    }

    const keepLabel = escapeHtml(t('keep_label'));
    const beLabel = escapeHtml(t('break_even_label'));
    const wasLabel = escapeHtml(t('was_label'));
    const lowLabel = escapeHtml(t('low30d_label'));

    tbody.innerHTML = filtered
      .map((r) => {
        const marginClass = r.status === 'loss' ? 'val-loss' : r.status === 'below_floor' ? 'val-warn' : 'val-good';
        const deltaStr = r.delta !== null ? '+' + formatMoney(r.delta) : '—';
        const meta = [r.vendor, r.type].filter(Boolean).join(' · ');
        const priceSub = r.compareAt !== null && r.compareAt !== undefined
          ? '<span class="cell-sub">' +
            wasLabel + ' ' + formatMoney(r.compareAt) +
            (r.lowest30d !== null && r.lowest30d !== undefined ? ' · ' + lowLabel + ' ' + formatMoney(r.lowest30d) : '') +
            '</span>'
          : '';
        const landedSub =
          '<span class="cell-sub">' +
          beLabel + ' ' + (r.breakEvenPrice !== null ? formatMoney(r.breakEvenPrice) : 'N/A') +
          '</span>';
        const omnibusBadge = r.omnibusViolation
          ? '<span class="status-badge status-omnibus mono">' +
            escapeHtml(t('omnibus_badge', { delta: formatMoney(r.omnibusExcessDelta) })) +
            '</span>'
          : '';
        const clampNote =
          clampOmnibusActive && r.omnibusViolation
            ? '<span class="cell-sub mono">' +
              escapeHtml(
                r.omnibusSafeCompareAt !== null
                  ? t('clamped_to', { price: formatMoney(r.omnibusSafeCompareAt) })
                  : t('clamped_clear')
              ) +
              '</span>'
            : '';

        return (
          '<tr>' +
          '<td class="mono">' + escapeHtml(r.sku) + '</td>' +
          '<td><div class="product-cell"><span class="product-name">' + escapeHtml(r.title) + '</span>' +
          (meta ? '<span class="product-meta">' + escapeHtml(meta) + '</span>' : '') +
          '</div></td>' +
          '<td class="num mono">' + formatMoney(r.price) + priceSub + '</td>' +
          '<td class="num mono">' + formatMoney(r.landedCost) + landedSub + '</td>' +
          '<td class="num mono ' + marginClass + '">' + formatPct(r.marginPct) + '</td>' +
          '<td class="num mono">' +
            (r.safePrice !== null
              ? formatMoney(r.safePrice)
              : r.mathImpossible
                ? '<span class="val-loss">' + escapeHtml(t('impossible_label')) + '</span>'
                : keepLabel) +
          '</td>' +
          '<td class="num mono">' + deltaStr + '</td>' +
          '<td><div class="status-stack"><span class="status-badge status-' + r.status + '">' +
          escapeHtml(statusLabel(r.status)) +
          '</span>' + omnibusBadge + clampNote + '</div></td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function applyLanguage(lang) {
    activeLang = lang === 'ko' ? 'ko' : 'en';
    document.documentElement.lang = activeLang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, activeLang);
      localStorage.setItem(LEGACY_LANG_STORAGE_KEY, activeLang);
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }

    document.querySelectorAll('a[href*="./demo"], a[href*="./privacy"]').forEach((link) => {
      const href = link.getAttribute('href');
      if (!href) return;
      try {
        const u = new URL(href, window.location.href);
        u.searchParams.set('lang', activeLang);
        const relPath = href.split('?')[0];
        link.setAttribute('href', relPath + '?' + u.searchParams.toString());
      } catch (_) {
        // Ignore malformed links
      }
    });

    document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
      const isCurrent = btn.dataset.lang === activeLang;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) el.setAttribute('aria-label', t(key));
    });

    populateVendorSelect();
    updateDatasetMetaUi();
    updatePricingUi();
    updatePresetLabels();
    computeAudit();
  }

  // RFC 4180 CSV parser preserving exact cell strings
  function parseCsvMatrix(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        row.push(field);
        if (row.some((c) => c.trim().length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    row.push(field);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
    return rows;
  }

  function parseNumber(val) {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(String(val).replace(/(?:CA\$|A\$|USD|EUR|GBP|KRW|JPY|CAD|AUD|[$,%\s€£¥₩])/gi, '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function detectCurrencyFromCell(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    if (!s) return null;
    if (s.includes('₩') || /\bKRW\b/i.test(s)) return 'KRW';
    if (s.includes('¥') || /\bJPY\b/i.test(s)) return 'JPY';
    if (s.includes('€') || /\bEUR\b/i.test(s)) return 'EUR';
    if (s.includes('£') || /\bGBP\b/i.test(s)) return 'GBP';
    if (/CA\$/i.test(s) || /\bCAD\b/i.test(s)) return 'CAD';
    if (/A\$/i.test(s) || /\bAUD\b/i.test(s)) return 'AUD';
    if (s.includes('$') || /\bUSD\b/i.test(s)) return 'USD';
    return null;
  }

  function handleCsvText(text, filename) {
    lastCsvError = null;
    const matrix = parseCsvMatrix(text.replace(/^\uFEFF/, ''));
    if (matrix.length < 2) {
      lastCsvError = { key: 'csv_err_empty' };
      updateDatasetMetaUi();
      return;
    }

    const rawHeaders = matrix[0].slice();
    const rawRows = matrix.slice(1).map((r) => {
      const padded = r.slice();
      while (padded.length < rawHeaders.length) padded.push('');
      return padded;
    });

    const headers = rawHeaders.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
    const find = (aliases) => headers.findIndex((h) => aliases.includes(h));

    const handleIdx = find(['handle', 'producthandle']);
    const titleIdx = find(['title', 'product', 'producttitle', 'name', 'item']);
    const skuIdx = find(['variantsku', 'sku', 'itemsku', 'code']);
    const priceIdx = find(['variantprice', 'price', 'retailprice', 'sellingprice']);
    const compareIdx = find(['variantcompareatprice', 'compareatprice', 'msrp']);
    const lowest30dIdx = find([
      '30dlowestprice',
      'lowest30dprice',
      'min30dprice',
      'lowestprice30d',
      'lowestprice30days',
      'priorlowestprice',
      'omnibuslowestprice',
      'lowest30d',
      'minprice30d'
    ]);
    const costIdx = find(['costperitem', 'cost', 'unitcost', 'suppliercost', 'cogs']);
    const vendorIdx = find(['vendor', 'supplier', 'brand']);
    const typeIdx = find(['type', 'producttype', 'category']);
    const imageIdx = find(['imagesrc']);
    const imgPosIdx = find(['imageposition']);

    if (priceIdx === -1 || costIdx === -1) {
      lastCsvError = { key: 'csv_err_cols' };
      updateDatasetMetaUi();
      return;
    }

    const parsed = [];
    let skippedCount = 0;
    let auxImageCount = 0;
    let detectedCurrency = null;
    let lastTitle = '';
    let lastHandle = '';
    let lastVendor = '';
    let lastType = '';

    for (let i = 0; i < rawRows.length; i++) {
      const cols = rawRows[i];
      const rawHandle = handleIdx >= 0 ? cols[handleIdx].trim() : '';
      const rawTitle = titleIdx >= 0 ? cols[titleIdx].trim() : '';
      const rawVendor = vendorIdx >= 0 ? cols[vendorIdx].trim() : '';
      const rawType = typeIdx >= 0 ? cols[typeIdx].trim() : '';

      if (rawHandle && rawHandle !== lastHandle) {
        lastTitle = '';
        lastVendor = '';
        lastType = '';
      }

      const title = rawTitle || lastTitle;
      const handle = rawHandle || lastHandle || title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const vendor = rawVendor || lastVendor;
      const type = rawType || lastType;
      if (rawTitle) lastTitle = rawTitle;
      if (handle) lastHandle = handle;
      if (rawVendor) lastVendor = rawVendor;
      if (rawType) lastType = rawType;

      const priceCell = cols[priceIdx].trim();
      const costCell = cols[costIdx].trim();
      const hasAuxImage =
        (imageIdx >= 0 && cols[imageIdx].trim() !== '') ||
        (imgPosIdx >= 0 && cols[imgPosIdx].trim() !== '');
      if (priceCell === '' && costCell === '' && handle && hasAuxImage) {
        auxImageCount++;
        continue;
      }

      if (!detectedCurrency) {
        detectedCurrency =
          detectCurrencyFromCell(priceCell) || detectCurrencyFromCell(costCell);
      }

      const price = parseNumber(priceCell);
      const cost = parseNumber(costCell);
      if (price === null || cost === null || price < 0 || cost < 0) {
        skippedCount++;
        continue;
      }

      const rawSku = skuIdx >= 0 ? cols[skuIdx].trim() : '';
      const sku = rawSku || 'SKU-' + String(i + 1).padStart(3, '0');
      const compareAt = compareIdx >= 0 ? parseNumber(cols[compareIdx].trim()) : null;
      const lowest30d = lowest30dIdx >= 0 ? parseNumber(cols[lowest30dIdx].trim()) : null;
      parsed.push({
        rawRowIdx: i,
        handle: handle || sku.toLowerCase(),
        title: title || sku,
        sku,
        price,
        compareAt,
        lowest30d,
        cost,
        vendor: vendor || '',
        type: type || '',
        currency: detectedCurrency || activeCurrency,
        baseDuty: 0
      });
    }

    if (parsed.length === 0) {
      lastCsvError = { key: 'csv_err_rows', vars: { file: filename } };
      updateDatasetMetaUi();
      return;
    }

    if (detectedCurrency) {
      activeCurrency = detectedCurrency;
      const curSel = $('ctrl-currency');
      if (curSel) curSel.value = detectedCurrency;
      const feeFixedEl = $('ctrl-fee-fixed');
      if (feeFixedEl) {
        const defFee = defaultFixedFee(detectedCurrency);
        feeFixedEl.value = defFee.toFixed(currencyDecimals(detectedCurrency) === 0 ? 0 : 2);
      }
    }

    dataset = parsed;
    uploadedCsv = {
      filename,
      headers: rawHeaders,
      rawRows,
      priceIdx,
      compareIdx,
      costIdx,
      skippedCount,
      auxImageCount,
      isShopifyFormat: handleIdx >= 0
    };
    clampOmnibusActive = false;
    activeVendor = '';
    populateVendorSelect();
    updateDatasetMetaUi();
    computeAudit();
  }

  function csvEscape(v) {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^\s*[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s.trim())) {
      s = "'" + s;
    }
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function downloadCsv(filename, headers, rows) {
    const lines = [headers.map(csvEscape).join(',')];
    for (const r of rows) lines.push(r.map(csvEscape).join(','));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Event bindings
  const currencySel = $('ctrl-currency');
  if (currencySel) {
    currencySel.addEventListener('change', (e) => {
      activeCurrency = String(e.target.value || 'USD').toUpperCase();
      const dec = currencyDecimals(activeCurrency);
      const feeFixedEl = $('ctrl-fee-fixed');
      if (feeFixedEl) {
        feeFixedEl.value = defaultFixedFee(activeCurrency).toFixed(dec === 0 ? 0 : 2);
      }
      if (!uploadedCsv) {
        const scale = CURRENCY_SCALE[activeCurrency] || 1;
        dataset = buildScaledSample(activeCurrency);
        const freightEl = $('ctrl-freight-val');
        if (freightEl && $('ctrl-freight-mode').value === 'fixed') {
          freightEl.value = roundCurrency(3.5 * scale, dec).toFixed(dec === 0 ? 0 : 2);
        }
      }
      updatePresetLabels();
      computeAudit();
    });
  }

  $('shock-form').addEventListener('input', computeAudit);
  $('shock-form').addEventListener('change', computeAudit);
  $('ctrl-sort').addEventListener('change', computeAudit);

  $('ctrl-search').addEventListener('input', (e) => {
    searchQuery = String(e.target.value || '').trim().toLowerCase();
    renderSummary(lastAudit);
    renderTable(lastAudit, $('ctrl-sort').value);
  });

  $('ctrl-vendor').addEventListener('change', (e) => {
    activeVendor = e.target.value || '';
    renderSummary(lastAudit);
    renderTable(lastAudit, $('ctrl-sort').value);
  });

  document.querySelectorAll('.preset-chip[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      const dec = currencyDecimals(activeCurrency);
      const scaledFreight = scaledPresetFreight(p);
      $('ctrl-cost-pct').value = String(p.costPct);
      $('ctrl-duty-pct').value = String(p.dutyPct);
      $('ctrl-fx-pct').value = String(p.fxPct);
      $('ctrl-fx-buf').value = String(p.fxBufPct);
      $('ctrl-freight-val').value =
        p.freightMode === 'fixed'
          ? scaledFreight.toFixed(dec === 0 ? 0 : 2)
          : String(p.freightVal);
      $('ctrl-freight-mode').value = p.freightMode;
      computeAudit();
    });
  });

  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang);
    });
  });

  document.querySelectorAll('.billing-toggle [data-billing]').forEach((btn) => {
    btn.addEventListener('click', () => {
      billingInterval = btn.dataset.billing === 'annual' ? 'annual' : 'monthly';
      updatePricingUi();
    });
  });

  document.querySelectorAll('.pill[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pill[data-filter]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      activeFilter = btn.dataset.filter || 'all';
      renderTable(lastAudit, $('ctrl-sort').value);
    });
  });

  $('btn-clamp-omnibus').addEventListener('click', () => {
    clampOmnibusActive = !clampOmnibusActive;
    computeAudit();
  });

  $('btn-load-sample').addEventListener('click', () => {
    dataset = SAMPLE_SKUS.slice();
    uploadedCsv = null;
    lastCsvError = null;
    clampOmnibusActive = false;
    activeCurrency = 'USD';
    const curSel = $('ctrl-currency');
    if (curSel) curSel.value = 'USD';
    const feeFixedEl = $('ctrl-fee-fixed');
    if (feeFixedEl) feeFixedEl.value = '0.30';
    const freightEl = $('ctrl-freight-val');
    if (freightEl && $('ctrl-freight-mode').value === 'fixed') freightEl.value = '3.50';
    activeVendor = '';
    searchQuery = '';
    $('ctrl-search').value = '';
    populateVendorSelect();
    updateDatasetMetaUi();
    updatePresetLabels();
    computeAudit();
  });

  $('csv-file-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleCsvText(String(reader.result || ''), file.name);
    reader.readAsText(file);
    e.target.value = '';
  });

  const dropzone = $('dropzone');
  dropzone.addEventListener('click', () => $('csv-file-input').click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('csv-file-input').click();
    }
  });
  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
  });
  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
    });
  });
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleCsvText(String(reader.result || ''), file.name);
    reader.readAsText(file);
  });

  $('btn-export-shopify').addEventListener('click', () => {
    const updateCost = Boolean($('ctrl-export-cost').checked);
    const dec = currencyDecimals(activeCurrency);
    if (uploadedCsv && uploadedCsv.isShopifyFormat) {
      const auditByRowIdx = new Map();
      for (const r of lastAudit) {
        if (typeof r.rawRowIdx === 'number') auditByRowIdx.set(r.rawRowIdx, r);
      }
      const preservedRows = [];
      for (let idx = 0; idx < uploadedCsv.rawRows.length; idx++) {
        const target = uploadedCsv.rawRows[idx].slice();
        const r = auditByRowIdx.get(idx);
        if (r) {
          const nextPrice = r.safePrice !== null ? r.safePrice : r.price;
          target[uploadedCsv.priceIdx] = nextPrice.toFixed(dec);
          if (uploadedCsv.compareIdx >= 0 && r.exportedCompareAt !== r.compareAt) {
            target[uploadedCsv.compareIdx] =
              r.exportedCompareAt !== null && r.exportedCompareAt !== undefined
                ? r.exportedCompareAt.toFixed(dec)
                : '';
          }
          if (updateCost && uploadedCsv.costIdx >= 0) {
            target[uploadedCsv.costIdx] = r.shockedBase.toFixed(dec);
          }
        }
        preservedRows.push(target);
      }
      downloadCsv('inkbevel-margin-price-update.csv', uploadedCsv.headers, preservedRows);
      return;
    }

    const headers = [
      'Handle',
      'Title',
      'Option1 Name',
      'Option1 Value',
      'Variant SKU',
      'Variant Price',
      'Variant Compare At Price',
      'Cost per item'
    ];
    const rows = lastAudit.map((r) => [
      r.handle,
      r.title,
      'Title',
      'Default Title',
      r.sku,
      (r.safePrice !== null ? r.safePrice : r.price).toFixed(dec),
      r.exportedCompareAt !== null && r.exportedCompareAt !== undefined ? r.exportedCompareAt.toFixed(dec) : '',
      (updateCost ? r.shockedBase : r.cost).toFixed(dec)
    ]);
    downloadCsv('inkbevel-margin-price-update.csv', headers, rows);
  });

  $('btn-export-report').addEventListener('click', () => {
    const dec = currencyDecimals(activeCurrency);
    const headers = [
      'SKU',
      'Product',
      'Vendor',
      'Currency',
      'Current Price',
      'Compare-At Price',
      '30d Lowest Price',
      'Landed Cost',
      'Break-Even Price',
      'Shocked Margin %',
      'Target Floor %',
      'Recommended Safe Price',
      'Price Delta',
      'Status',
      'EU Omnibus Violation',
      'Omnibus Excess Delta',
      'Exported Compare-At',
      'Est Monthly Bleed (' + activeCurrency + ')'
    ];
    const rows = lastAudit.map((r) => {
      const cleanMargin = Math.abs(r.marginPct) < 0.005 ? 0 : r.marginPct;
      return [
        r.sku,
        r.title,
        r.vendor,
        activeCurrency,
        r.price.toFixed(dec),
        r.compareAt !== null && r.compareAt !== undefined ? r.compareAt.toFixed(dec) : '',
        r.lowest30d !== null && r.lowest30d !== undefined ? r.lowest30d.toFixed(dec) : '',
        r.landedCost.toFixed(dec),
        r.breakEvenPrice !== null ? r.breakEvenPrice.toFixed(dec) : 'N/A',
        cleanMargin.toFixed(2),
        r.floorPct.toFixed(1),
        r.safePrice !== null ? r.safePrice.toFixed(dec) : r.price.toFixed(dec),
        r.delta !== null ? r.delta.toFixed(dec) : (0).toFixed(dec),
        statusLabel(r.status),
        r.omnibusViolation ? 'Yes' : 'No',
        r.omnibusExcessDelta.toFixed(dec),
        r.exportedCompareAt !== null && r.exportedCompareAt !== undefined ? r.exportedCompareAt.toFixed(dec) : '',
        r.monthlyBleed.toFixed(dec)
      ];
    });
    downloadCsv('inkbevel-margin-risk-report.csv', headers, rows);
  });

  applyLanguage(activeLang);
})();
