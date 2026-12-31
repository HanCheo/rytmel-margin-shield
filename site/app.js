(function () {
  'use strict';

  const SAMPLE_SKUS = [
    { handle: 'arcstudio-anc-over-ear-headphones', title: 'ArcStudio ANC Over-Ear Headphones', sku: 'ARC-ANC-01', price: 129.99, compareAt: 149.99, cost: 86.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'pocket-usb-c-hi-res-dac-amp', title: 'Pocket USB-C Hi-Res DAC Amp', sku: 'ARC-DAC-02', price: 54.99, compareAt: 64.99, cost: 38.5, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'broadcast-cardioid-usb-microphone', title: 'Broadcast Cardioid USB Microphone', sku: 'ARC-MIC-03', price: 89.99, compareAt: 109.99, cost: 58.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'true-wireless-studio-earbuds-gen-3', title: 'True Wireless Studio Earbuds Gen 3', sku: 'ARC-POD-04', price: 79.99, compareAt: 99.99, cost: 44.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: '10-port-thunderbolt-4-desk-dock', title: '10-Port Thunderbolt 4 Desk Dock', sku: 'ARC-HUB-05', price: 159.99, compareAt: 189.99, cost: 98.0, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 10 },
    { handle: 'braided-240w-usb-c-cable-2m', title: 'Braided 240W USB-C Cable 2m', sku: 'ARC-CBL-06', price: 24.99, compareAt: null, cost: 7.2, vendor: 'Shenzhen Audio Labs', type: 'Electronics', currency: 'USD', baseDuty: 5 },
    { handle: 'pebbled-calfskin-work-tote-15', title: 'Pebbled Calfskin Work Tote 15"', sku: 'MIL-TOT-07', price: 245.0, compareAt: 280.0, cost: 145.65, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'full-grain-bridle-dress-belt', title: 'Full-Grain Bridle Dress Belt', sku: 'MIL-BLT-08', price: 78.0, compareAt: 92.0, cost: 46.74, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'slim-bifold-cardholder', title: 'Slim Bifold Cardholder', sku: 'MIL-WLT-09', price: 62.0, compareAt: null, cost: 26.63, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'structured-14-laptop-folio', title: 'Structured 14" Laptop Folio', sku: 'MIL-SLV-10', price: 138.0, compareAt: 160.0, cost: 80.43, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'rfid-travel-passport-sleeve', title: 'RFID Travel Passport Sleeve', sku: 'MIL-PAS-11', price: 58.0, compareAt: null, cost: 22.83, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 6 },
    { handle: 'brass-clasp-leather-key-fob', title: 'Brass Clasp Leather Key Fob', sku: 'MIL-KEY-12', price: 36.0, compareAt: null, cost: 12.17, vendor: 'Atelier Milano', type: 'Leather Goods', currency: 'EUR', baseDuty: 4 },
    { handle: 'stoneware-pour-over-carafe-set', title: 'Stoneware Pour-Over Carafe Set', sku: 'GZH-MUG-13', price: 46.95, compareAt: 54.95, cost: 30.94, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'hand-glazed-ramen-bowl-set-4pc', title: 'Hand-Glazed Ramen Bowl Set (4pc)', sku: 'GZH-BOW-14', price: 58.95, compareAt: 69.95, cost: 39.78, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'matte-dinnerware-plate-set-6pc', title: 'Matte Dinnerware Plate Set (6pc)', sku: 'GZH-PLT-15', price: 74.95, compareAt: 89.95, cost: 47.65, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'fluted-architectural-ceramic-vase', title: 'Fluted Architectural Ceramic Vase', sku: 'GZH-VAS-16', price: 42.95, compareAt: null, cost: 19.61, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 6 },
    { handle: 'cast-iron-clay-tea-infuser-pot', title: 'Cast-Iron & Clay Tea Infuser Pot', sku: 'GZH-TEA-17', price: 52.95, compareAt: 62.95, cost: 30.11, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 8 },
    { handle: 'stackable-espresso-cup-duo', title: 'Stackable Espresso Cup Duo', sku: 'GZH-TRY-18', price: 32.95, compareAt: null, cost: 12.15, vendor: 'Kiln & Form Co.', type: 'Homeware', currency: 'CNY', baseDuty: 6 },
    { handle: '3-layer-alpine-shell-jacket', title: '3-Layer Alpine Shell Jacket', sku: 'NRD-JKT-19', price: 189.99, compareAt: 229.99, cost: 108.0, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 4 },
    { handle: 'merino-grid-midlayer-half-zip', title: 'Merino Grid Midlayer Half-Zip', sku: 'NRD-FLC-20', price: 112.99, compareAt: 129.99, cost: 58.5, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 4 },
    { handle: 'waterproof-28l-commuter-daypack', title: 'Waterproof 28L Commuter Daypack', sku: 'NRD-PCK-21', price: 124.99, compareAt: 149.99, cost: 64.0, vendor: 'Nordic Trail Outfitters', type: 'Gear', currency: 'USD', baseDuty: 4 },
    { handle: 'vacuum-insulated-titanium-flask', title: 'Vacuum-Insulated Titanium Flask', sku: 'NRD-BTL-22', price: 54.99, compareAt: null, cost: 20.5, vendor: 'Nordic Trail Outfitters', type: 'Gear', currency: 'USD', baseDuty: 3 },
    { handle: 'ripstop-5-panel-trail-cap', title: 'Ripstop 5-Panel Trail Cap', sku: 'NRD-CAP-23', price: 34.99, compareAt: null, cost: 9.8, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 3 },
    { handle: 'cushioned-merino-hiking-socks-3pk', title: 'Cushioned Merino Hiking Socks 3pk', sku: 'NRD-SCK-24', price: 42.99, compareAt: null, cost: 13.4, vendor: 'Nordic Trail Outfitters', type: 'Apparel', currency: 'USD', baseDuty: 3 }
  ];

  const PRESETS = {
    baseline: { costPct: 0, dutyPct: 0, fxPct: 0, freightVal: 0, freightMode: 'fixed' },
    china_tariff: { costPct: 0, dutyPct: 25, fxPct: 0, freightVal: 3.5, freightMode: 'fixed' },
    eur_fx: { costPct: 0, dutyPct: 0, fxPct: 8, freightVal: 3.5, freightMode: 'fixed' },
    supplier_freight: { costPct: 12, dutyPct: 0, fxPct: 0, freightVal: 4, freightMode: 'fixed' }
  };

  const LANG_STORAGE_KEY = 'inkbevel_site_lang';

  const I18N = {
    en: {
      nav_audit: 'CSV Audit Tool',
      nav_how: 'How It Works',
      nav_pricing: 'Pricing',
      nav_support: 'Support',
      cta_sandbox: 'Launch Sandbox',
      hero_title: 'Protect Shopify margins before tariffs and FX erase them.',
      hero_lead: 'Simulate customs duty spikes, supplier cost increases, inbound freight, and currency shifts across your catalog—then export a ready-to-import Shopify price file or automate safe repricing with 1-click rollback.',
      hero_cta_audit: 'Run Free CSV Audit',
      hero_cta_demo: 'Open Shopify App Demo',
      hero_privacy: '100% client-side browser processing. Zero CSV files leave your device. No signup required.',
      formula_title: 'Landed Cost & Safe Price Model',
      formula_badge: 'Verified Math',
      formula_landed_dt: 'Landed Cost',
      formula_rev_dt: 'Net Revenue',
      formula_margin_dt: 'Net Margin %',
      formula_floor_dt: 'Safe Price Floor',
      formula_floor_dd: 'Solved algebraically + .99 / .95 / .00 rounding',
      audit_title: 'Free CSV Margin Risk Audit',
      audit_sub: 'Drop a Shopify Product Export CSV or generic supplier cost sheet, or inspect the preloaded 24-SKU cross-border store below.',
      btn_reset_sample: 'Reset 24-SKU Sample',
      btn_upload_csv: 'Upload CSV',
      dropzone_hint: 'Drop Shopify export CSV (Handle, Title, Variant SKU, Variant Price, Cost per item) or click Upload CSV',
      presets_label: 'Scenario Presets',
      preset_baseline: 'Baseline (0%)',
      preset_china: 'China Tariff +25%',
      preset_fx: 'EUR/FX Spike +8%',
      preset_supplier: 'Supplier +12% & Freight +$4',
      ctrl_cost: 'Supplier Cost Shift (%)',
      ctrl_duty: 'Customs Duty / Tariff (%)',
      ctrl_fx: 'FX Shift (%)',
      ctrl_floor: 'Target Margin Floor (%)',
      advanced_title: 'Advanced: Freight, payment fees, rounding & volume',
      ctrl_freight: 'Inbound Freight',
      opt_fixed: '$/unit',
      opt_pct: '% cost',
      ctrl_fee_pct: 'Payment Fee (%)',
      ctrl_fee_fixed: 'Payment Fixed ($)',
      ctrl_rounding: 'Psych Rounding',
      opt_exact: 'Exact',
      ctrl_units: 'Est. Monthly Units / SKU',
      kpi_loss_label: 'Loss-Making SKUs (<0%)',
      kpi_below_label: 'Below Floor SKUs',
      kpi_bleed_label: 'Est. Monthly Margin Bleed',
      kpi_protected_label: 'Protected Monthly Profit',
      pill_all: 'All',
      pill_loss: 'Loss',
      pill_below: 'Below Floor',
      pill_healthy: 'Healthy',
      search_placeholder: 'Search SKU, product, vendor, type…',
      sort_label: 'Sort',
      sort_bleed: 'Highest Bleed',
      sort_margin: 'Lowest Margin %',
      sort_delta: 'Largest Price Delta',
      sort_sku: 'SKU (A–Z)',
      export_cost_toggle: 'Update Cost per item column',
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
      arch_title: 'Built for High-Volume Shopify Operators',
      arch_sub: 'Go beyond one-off spreadsheets. Connect Inkbevel Margin Shield inside Shopify Admin for continuous FX, duty, and supplier cost governance.',
      arch_cta: 'Inspect Embedded App Sandbox',
      ledger_1_h: 'Scoped Landed-Cost & FX Rules',
      ledger_1_p: 'Assign duty rates, inbound freight, payment fees, and target margin floors by Vendor, Product Type, Tag, or Global catalog. Live EUR/GBP/CNY/JPY rates sync from Frankfurter with instant manual FX overrides.',
      ledger_2_h: 'Supplier CSV Diff & Dry-Run Approval Queue',
      ledger_2_p: 'Upload a vendor cost sheet to inspect matched vs. unmatched SKUs, exact landed-cost deltas, and margin violations before mutating a single live Shopify variant.',
      ledger_3_h: 'Snapshot-First Verified 1-Click Rollback',
      ledger_3_p: 'Every mutation snapshots prior price, compare-at price, and unit cost. Partial mid-flight errors still preserve exact rollback snapshots for every mutated variant.',
      pricing_title: 'Transparent Pricing for Margin Protection',
      pricing_sub: 'Start free with the client-side CSV audit or 100-variant Shopify audit. All paid plans include a 14-day free trial via Shopify Billing.',
      per_mo: '/mo',
      plan_trial: '14-day free trial · Billed via Shopify',
      plan_popular: 'Most Popular',
      plan_s_1: 'Up to 1,000 variants per synchronous job',
      plan_s_2: '15 scoped landed-cost & FX rules',
      plan_s_3: 'Supplier CSV diff, custom price overrides & dry-run queue',
      plan_s_4: '30-day verified 1-click rollback snapshots',
      plan_s_cta: 'Try in Interactive Sandbox',
      plan_a_1: 'Up to 2,500 variants per synchronous job',
      plan_a_2: '50 scoped landed-cost & FX rules',
      plan_a_3: 'Scheduled FX & margin-floor auto-repricing',
      plan_a_4: '60-day verified 1-click rollback snapshots',
      plan_a_cta: 'Launch Automation Demo',
      plan_m_1: 'Up to 5,000 variants per synchronous job',
      plan_m_2: '200 rules across multi-currency suppliers',
      plan_m_3: 'Multi-market VAT/GST, local FX floors & Price List CSV',
      plan_m_4: '90-day rollback history (up to 150k rows)',
      plan_m_cta: 'Explore Multi-Market Demo',
      footer_audit: 'Free CSV Audit',
      footer_demo: 'Embedded App Sandbox',
      // Dynamic strings
      all_vendors: 'All Vendors',
      status_loss: 'Loss',
      status_below_floor: 'Below Floor',
      status_healthy: 'Healthy',
      keep_label: 'Keep',
      empty_filter: 'No SKUs match the current search and filter criteria.',
      sample_loaded: 'Loaded sample: 24-SKU Cross-Border Store (USD, EUR, CNY supplier costs)',
      math_warn: 'Target Margin Floor % + Payment Fee % must remain below 99% to solve a finite Safe Price.',
      csv_err_empty: 'CSV file needs a header row and at least one product row.',
      csv_err_cols: 'Could not detect required columns. Include Shopify columns ("Variant Price" and "Cost per item") or generic "price" and "cost" headers.',
      csv_err_rows: 'No rows with valid numeric Price and Cost values were found in "{file}".',
      csv_loaded: 'Loaded "{file}": {count} SKUs parsed locally (0 bytes uploaded)',
      badge_sample: 'Shopify multi-variant format (8 columns)',
      badge_preserved: 'Preserves all {count} uploaded columns',
      per_month_suffix: '/mo',
      adv_freight: 'Freight',
      adv_fee: 'Fee',
      adv_units: '{n} u/mo'
    },
    ko: {
      nav_audit: 'CSV 마진 진단',
      nav_how: '작동 방식',
      nav_pricing: '요금제',
      nav_support: '문의',
      cta_sandbox: '샌드박스 열기',
      hero_title: '관세와 환율이 수익을 잠식하기 전에 Shopify 마진을 지키세요.',
      hero_lead: '카탈로그 전체에 관세 인상, 공급가 변동, 입고 운임, 환율 급등을 즉시 시뮬레이션하고 Shopify에 바로 업로드할 수 있는 가격 CSV를 내보내거나 원클릭 롤백으로 안전하게 가격을 조정하세요.',
      hero_cta_audit: '무료 CSV 마진 진단',
      hero_cta_demo: 'Shopify 앱 데모 열기',
      hero_privacy: '100% 브라우저 로컬 처리. CSV 파일이 외부 서버로 전송되지 않으며 회원가입이 필요 없습니다.',
      formula_title: '랜디드 원가 및 안전 판매가 모델',
      formula_badge: '검증된 수식',
      formula_landed_dt: '랜디드 원가',
      formula_rev_dt: '순매출',
      formula_margin_dt: '순마진율 %',
      formula_floor_dt: '안전 판매가 하한',
      formula_floor_dd: '대수적 역산 + .99 / .95 / .00 심리적 끝수 적용',
      audit_title: '무료 CSV 마진 리스크 진단',
      audit_sub: 'Shopify 상품 내보내기 CSV 또는 공급사 원가표를 드래그하거나, 아래 기본 24개 크로스보더 SKU 샘플로 바로 시뮬레이션하세요.',
      btn_reset_sample: '24개 샘플 초기화',
      btn_upload_csv: 'CSV 업로드',
      dropzone_hint: 'Shopify 내보내기 CSV (Handle, Title, Variant SKU, Variant Price, Cost per item)를 놓거나 업로드를 클릭하세요',
      presets_label: '시나리오 프리셋',
      preset_baseline: '기준선 (0%)',
      preset_china: '대중 관세 +25%',
      preset_fx: 'EUR/환율 급등 +8%',
      preset_supplier: '공급가 +12% & 운임 +$4',
      ctrl_cost: '공급가 변동 (%)',
      ctrl_duty: '관세율 추가 (%)',
      ctrl_fx: '환율 변동 (%)',
      ctrl_floor: '목표 마진 하한 (%)',
      advanced_title: '고급 설정: 운임, 결제 수수료, 끝수 처리 및 월 판매량',
      ctrl_freight: '입고 운임',
      opt_fixed: '$/개',
      opt_pct: '원가 %',
      ctrl_fee_pct: '결제 수수료 (%)',
      ctrl_fee_fixed: '고정 수수료 ($)',
      ctrl_rounding: '끝수 처리',
      opt_exact: '정확값',
      ctrl_units: 'SKU당 예상 월 판매량',
      kpi_loss_label: '적자 SKU (<0%)',
      kpi_below_label: '하한 미달 SKU',
      kpi_bleed_label: '예상 월 마진 누수',
      kpi_protected_label: '방어 가능한 월 이익',
      pill_all: '전체',
      pill_loss: '적자',
      pill_below: '하한 미달',
      pill_healthy: '정상',
      search_placeholder: 'SKU, 상품명, 공급사, 유형 검색…',
      sort_label: '정렬',
      sort_bleed: '마진 누수 큰 순',
      sort_margin: '마진율 낮은 순',
      sort_delta: '가격 인상폭 큰 순',
      sort_sku: 'SKU (A–Z)',
      export_cost_toggle: 'Cost per item 컬럼도 함께 갱신',
      btn_export_shopify: 'Shopify 가격 업데이트 CSV 다운로드',
      btn_export_report: '마진 리스크 리포트 CSV 다운로드',
      th_sku: 'SKU',
      th_product: '상품',
      th_price: '현재가',
      th_landed: '랜디드 원가',
      th_margin: '충격 후 마진',
      th_safe: '안전 판매가',
      th_delta: '조정폭',
      th_status: '상태',
      arch_title: '대규모 Shopify 운영팀을 위한 설계',
      arch_sub: '일회성 스프레드시트를 넘어, Shopify Admin 안의 Inkbevel Margin Shield로 환율·관세·공급가 변동을 상시 통제하세요.',
      arch_cta: '임베디드 앱 샌드박스 보기',
      ledger_1_h: '범위별 랜디드 원가 & 환율 규칙',
      ledger_1_p: '공급사, 상품 유형, 태그, 전체 카탈로그 단위로 관세율, 운임, 결제 수수료, 마진 하한을 지정합니다. Frankfurter 실시간 환율과 수동 환율 오버라이드를 함께 지원합니다.',
      ledger_2_h: '공급사 CSV Diff 및 사전 승인 큐',
      ledger_2_p: '공급사 원가표를 올려 매칭/미매칭 SKU와 정확한 랜디드 원가 변화, 마진 위반 내역을 라이브 스토어 반영 전에 미리 검토합니다.',
      ledger_3_h: '스냅샷 우선 원클릭 롤백',
      ledger_3_p: '모든 가격 변경 전에 기존 가격, 정가, 원가를 스냅샷으로 저장합니다. 중간 오류가 발생해도 이미 변경된 옵션은 정확히 원복할 수 있습니다.',
      pricing_title: '투명한 마진 보호 요금제',
      pricing_sub: '클라이언트 CSV 진단과 100 SKU Shopify 감사는 무료입니다. 모든 유료 플랜은 Shopify Billing 14일 무료 체험을 제공합니다.',
      per_mo: '/월',
      plan_trial: '14일 무료 체험 · Shopify 청구',
      plan_popular: '추천 플랜',
      plan_s_1: '동기 작업당 최대 1,000개 옵션',
      plan_s_2: '범위별 랜디드 원가 & 환율 규칙 15개',
      plan_s_3: '공급사 CSV Diff, SKU별 수동 가격 조정 & 사전 승인 큐',
      plan_s_4: '30일 검증된 원클릭 롤백 스냅샷',
      plan_s_cta: '인터랙티브 샌드박스 체험',
      plan_a_1: '동기 작업당 최대 2,500개 옵션',
      plan_a_2: '범위별 랜디드 원가 & 환율 규칙 50개',
      plan_a_3: '환율·마진 하한 자동 가격 조정 스케줄',
      plan_a_4: '60일 검증된 원클릭 롤백 스냅샷',
      plan_a_cta: 'Automation 데모 열기',
      plan_m_1: '동기 작업당 최대 5,000개 옵션',
      plan_m_2: '다통화 공급사 규칙 최대 200개',
      plan_m_3: '멀티마켓 VAT/GST, 현지 통화 하한 & 가격표 CSV',
      plan_m_4: '90일 롤백 히스토리 (최대 150k 행)',
      plan_m_cta: 'Multi-Market 데모 보기',
      footer_audit: '무료 CSV 진단',
      footer_demo: '임베디드 앱 샌드박스',
      // Dynamic strings
      all_vendors: '전체 공급사',
      status_loss: '적자',
      status_below_floor: '하한 미달',
      status_healthy: '정상',
      keep_label: '유지',
      empty_filter: '현재 검색어와 필터 조건에 일치하는 SKU가 없습니다.',
      sample_loaded: '기본 샘플 로드됨: 24개 크로스보더 SKU (USD, EUR, CNY 공급 원가)',
      math_warn: '유한한 안전 판매가를 계산하려면 목표 마진 하한(%) + 결제 수수료(%) 합계가 99% 미만이어야 합니다.',
      csv_err_empty: 'CSV 파일에는 헤더 행과 최소 1개 이상의 상품 행이 필요합니다.',
      csv_err_cols: '필수 컬럼을 찾을 수 없습니다. Shopify 컬럼("Variant Price", "Cost per item") 또는 "price", "cost" 헤더를 포함해 주세요.',
      csv_err_rows: '"{file}"에서 유효한 숫자 Price/Cost 행을 찾지 못했습니다.',
      csv_loaded: '"{file}" 로드 완료: {count}개 SKU 로컬 파싱 (서버 업로드 0바이트)',
      badge_sample: 'Shopify 다중 옵션 표준 형식 (8개 컬럼)',
      badge_preserved: '업로드된 원본 {count}개 컬럼 전체 보존',
      per_month_suffix: '/월',
      adv_freight: '운임',
      adv_fee: '수수료',
      adv_units: '월 {n}개'
    }
  };

  let activeLang = 'en';
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ko' || saved === 'en') activeLang = saved;
  } catch (_) {
    activeLang = 'en';
  }

  let dataset = SAMPLE_SKUS.slice();
  let uploadedCsv = null;
  let activeFilter = 'all';
  let activeVendor = '';
  let searchQuery = '';
  let lastAudit = [];
  let lastCsvError = null;

  const $ = (id) => document.getElementById(id);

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
    return Math.round((v + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(v) {
    if (v === null || !Number.isFinite(v)) return '—';
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatWholeMoney(v) {
    return '$' + Math.round(v).toLocaleString('en-US');
  }

  function applyRounding(price, mode) {
    if (!Number.isFinite(price) || price <= 0) return 0;
    if (mode === 'none') return roundMoney(price);
    const whole = Math.floor(price);
    if (mode === '.00') return Math.ceil(price);
    const suffix = mode === '.99' ? 0.99 : 0.95;
    const candidate = roundMoney(whole + suffix);
    return candidate >= price ? candidate : roundMoney(whole + 1 + suffix);
  }

  function solveSafePrice(landedCost, floorPct, feePct, feeFixed, rounding) {
    const denom = 1 - feePct / 100 - floorPct / 100;
    if (!Number.isFinite(denom) || denom <= 0.01) return null;
    const raw = (landedCost + feeFixed) / denom;
    let rounded = applyRounding(raw, rounding);
    const resultingMargin = ((rounded * (1 - feePct / 100) - feeFixed - landedCost) / rounded) * 100;
    if (resultingMargin + 0.005 < floorPct && rounding !== 'none') {
      rounded = roundMoney(rounded + 1);
    }
    return rounded;
  }

  function getControls() {
    return {
      costPct: Number($('ctrl-cost-pct').value) || 0,
      dutyPct: Number($('ctrl-duty-pct').value) || 0,
      freightVal: Number($('ctrl-freight-val').value) || 0,
      freightMode: $('ctrl-freight-mode').value,
      fxPct: Number($('ctrl-fx-pct').value) || 0,
      feePct: Math.max(0, Number($('ctrl-fee-pct').value) || 0),
      feeFixed: Math.max(0, Number($('ctrl-fee-fixed').value) || 0),
      floorPct: Math.max(0, Number($('ctrl-floor-pct').value) || 0),
      rounding: $('ctrl-rounding').value,
      units: Math.max(1, Number($('ctrl-units').value) || 1),
      sort: $('ctrl-sort').value
    };
  }

  function syncPresetHighlight(c) {
    document.querySelectorAll('.preset-chip[data-preset]').forEach((btn) => {
      const p = PRESETS[btn.dataset.preset];
      const matches = Boolean(
        p &&
        Math.abs(c.costPct - p.costPct) < 0.001 &&
        Math.abs(c.dutyPct - p.dutyPct) < 0.001 &&
        Math.abs(c.fxPct - p.fxPct) < 0.001 &&
        Math.abs(c.freightVal - p.freightVal) < 0.001 &&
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
        : '$' + c.freightVal.toFixed(2);
    const roundStr = c.rounding === 'none' ? t('opt_exact') : c.rounding;
    const summaryEl = $('advanced-summary-text');
    if (summaryEl) {
      summaryEl.textContent =
        t('adv_freight') + ' ' + freightStr +
        ' · ' + t('adv_fee') + ' ' + c.feePct.toFixed(1) + '%+$' + c.feeFixed.toFixed(2) +
        ' · ' + roundStr +
        ' · ' + t('adv_units', { n: Math.round(c.units) });
    }
  }

  function updateDatasetMetaUi() {
    const statusEl = $('dataset-status');
    const badgeEl = $('export-preserve-badge');
    if (uploadedCsv) {
      statusEl.textContent = t('csv_loaded', {
        file: uploadedCsv.filename,
        count: dataset.length
      });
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
    const impossible = 1 - c.feePct / 100 - c.floorPct / 100 <= 0.01;
    if (impossible) {
      mathWarn.textContent = t('math_warn');
      mathWarn.hidden = false;
    } else {
      mathWarn.hidden = true;
    }

    const rows = dataset.map((item) => {
      const shockedBase = Math.max(0, item.cost * (1 + c.costPct / 100));
      const fxCost = shockedBase * (1 + c.fxPct / 100);
      const totalDutyPct = (item.baseDuty || 0) + c.dutyPct;
      const freightFixed = c.freightMode === 'fixed' ? c.freightVal : 0;
      const freightPct = c.freightMode === 'pct' ? c.freightVal : 0;
      const landedCost = roundMoney(fxCost * (1 + totalDutyPct / 100) + freightFixed + fxCost * (freightPct / 100));
      const netRevenue = item.price * (1 - c.feePct / 100) - c.feeFixed;
      const marginPct = item.price > 0 ? roundMoney(((netRevenue - landedCost) / item.price) * 100) : -100;
      const status = marginPct < 0 ? 'loss' : marginPct < c.floorPct ? 'below_floor' : 'healthy';
      const solved = solveSafePrice(landedCost, c.floorPct, c.feePct, c.feeFixed, c.rounding);
      const safePrice = solved !== null && status !== 'healthy' && solved > item.price ? solved : null;
      const delta = safePrice !== null ? roundMoney(safePrice - item.price) : null;

      const currentUnitProfit = netRevenue - landedCost;
      const targetUnitProfit = safePrice !== null
        ? (safePrice * (1 - c.feePct / 100) - c.feeFixed) - landedCost
        : currentUnitProfit;
      const monthlyBleed = status === 'healthy' ? 0 : roundMoney(Math.max(0, (targetUnitProfit - currentUnitProfit) * c.units));
      const protectedProfit = safePrice !== null ? roundMoney(Math.max(0, (targetUnitProfit - currentUnitProfit) * c.units)) : 0;

      return {
        ...item,
        shockedBase: roundMoney(shockedBase),
        landedCost,
        marginPct,
        safePrice,
        delta,
        status,
        monthlyBleed,
        protectedProfit,
        floorPct: c.floorPct
      };
    });

    lastAudit = rows;
    renderSummary(rows);
    renderTable(rows, c.sort);
  }

  function renderSummary(rows) {
    let loss = 0;
    let below = 0;
    let bleed = 0;
    let protectedProfit = 0;

    for (const r of rows) {
      if (r.status === 'loss') loss++;
      else if (r.status === 'below_floor') below++;
      bleed += r.monthlyBleed;
      protectedProfit += r.protectedProfit;
    }

    const moSuffix = t('per_month_suffix');
    $('kpi-loss').textContent = String(loss);
    $('kpi-below').textContent = String(below);
    $('kpi-bleed').textContent = formatWholeMoney(bleed) + moSuffix;
    $('kpi-protected').textContent = '+' + formatWholeMoney(protectedProfit) + moSuffix;

    const scoped = rows.filter(matchesSearchAndVendor);
    let scopedLoss = 0;
    let scopedBelow = 0;
    let scopedHealthy = 0;
    for (const r of scoped) {
      if (r.status === 'loss') scopedLoss++;
      else if (r.status === 'below_floor') scopedBelow++;
      else scopedHealthy++;
    }

    $('count-all').textContent = String(scoped.length);
    $('count-loss').textContent = String(scopedLoss);
    $('count-below').textContent = String(scopedBelow);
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
    const filtered = activeFilter === 'all' ? scoped : scoped.filter((r) => r.status === activeFilter);
    filtered.sort((a, b) => {
      if (sortBy === 'margin') return a.marginPct - b.marginPct;
      if (sortBy === 'delta') return (b.delta || 0) - (a.delta || 0);
      if (sortBy === 'sku') return a.sku.localeCompare(b.sku);
      return b.monthlyBleed - a.monthlyBleed;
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
    tbody.innerHTML = filtered
      .map((r) => {
        const marginClass = r.status === 'loss' ? 'val-loss' : r.status === 'below_floor' ? 'val-warn' : 'val-good';
        const deltaStr = r.delta !== null ? '+' + formatMoney(r.delta) : '—';
        const meta = [r.vendor, r.type].filter(Boolean).join(' · ');
        return (
          '<tr>' +
          '<td class="mono">' + escapeHtml(r.sku) + '</td>' +
          '<td><div class="product-cell"><span class="product-name">' + escapeHtml(r.title) + '</span>' +
          (meta ? '<span class="product-meta">' + escapeHtml(meta) + '</span>' : '') +
          '</div></td>' +
          '<td class="num mono">' + formatMoney(r.price) + '</td>' +
          '<td class="num mono">' + formatMoney(r.landedCost) + '</td>' +
          '<td class="num mono ' + marginClass + '">' + r.marginPct.toFixed(1) + '%</td>' +
          '<td class="num mono">' + (r.safePrice !== null ? formatMoney(r.safePrice) : keepLabel) + '</td>' +
          '<td class="num mono">' + deltaStr + '</td>' +
          '<td><span class="status-badge status-' + r.status + '">' + escapeHtml(statusLabel(r.status)) + '</span></td>' +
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
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }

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

    populateVendorSelect();
    updateDatasetMetaUi();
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
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
    return rows;
  }

  function parseNumber(val) {
    if (!val) return null;
    const n = Number(String(val).replace(/[$,%\s€£¥]/g, '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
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

    const headers = rawHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const find = (aliases) => headers.findIndex((h) => aliases.includes(h));

    const handleIdx = find(['handle', 'producthandle']);
    const titleIdx = find(['title', 'product', 'producttitle', 'name', 'item']);
    const skuIdx = find(['variantsku', 'sku', 'itemsku', 'code']);
    const priceIdx = find(['variantprice', 'price', 'retailprice', 'sellingprice']);
    const compareIdx = find(['variantcompareatprice', 'compareatprice', 'msrp']);
    const costIdx = find(['costperitem', 'cost', 'unitcost', 'suppliercost', 'cogs']);
    const vendorIdx = find(['vendor', 'supplier', 'brand']);
    const typeIdx = find(['type', 'producttype', 'category']);

    if (priceIdx === -1 || costIdx === -1) {
      lastCsvError = { key: 'csv_err_cols' };
      updateDatasetMetaUi();
      return;
    }

    const parsed = [];
    let lastTitle = '';
    let lastHandle = '';
    let lastVendor = '';
    let lastType = '';

    for (let i = 0; i < rawRows.length; i++) {
      const cols = rawRows[i];
      const title = (titleIdx >= 0 && cols[titleIdx]) ? cols[titleIdx] : lastTitle;
      const handle = (handleIdx >= 0 && cols[handleIdx]) ? cols[handleIdx] : (lastHandle || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      const vendor = (vendorIdx >= 0 && cols[vendorIdx]) ? cols[vendorIdx] : lastVendor;
      const type = (typeIdx >= 0 && cols[typeIdx]) ? cols[typeIdx] : lastType;
      if (title) lastTitle = title;
      if (handle) lastHandle = handle;
      if (vendor) lastVendor = vendor;
      if (type) lastType = type;

      const price = parseNumber(cols[priceIdx]);
      const cost = parseNumber(cols[costIdx]);
      if (price === null || cost === null) continue;

      const sku = (skuIdx >= 0 && cols[skuIdx]) ? cols[skuIdx] : 'SKU-' + String(i + 1).padStart(3, '0');
      const compareAt = compareIdx >= 0 ? parseNumber(cols[compareIdx]) : null;
      parsed.push({
        rawRowIdx: i,
        handle: handle || sku.toLowerCase(),
        title: title || sku,
        sku,
        price,
        compareAt,
        cost,
        vendor: vendor || '',
        type: type || '',
        currency: 'USD',
        baseDuty: 0
      });
    }

    if (parsed.length === 0) {
      lastCsvError = { key: 'csv_err_rows', vars: { file: filename } };
      updateDatasetMetaUi();
      return;
    }

    dataset = parsed;
    uploadedCsv = {
      filename,
      headers: rawHeaders,
      rawRows,
      priceIdx,
      costIdx,
      isShopifyFormat: handleIdx >= 0
    };
    activeVendor = '';
    populateVendorSelect();
    updateDatasetMetaUi();
    computeAudit();
  }

  function csvEscape(v) {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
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
      $('ctrl-cost-pct').value = String(p.costPct);
      $('ctrl-duty-pct').value = String(p.dutyPct);
      $('ctrl-fx-pct').value = String(p.fxPct);
      $('ctrl-freight-val').value = String(p.freightVal);
      $('ctrl-freight-mode').value = p.freightMode;
      computeAudit();
    });
  });

  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang);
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

  $('btn-load-sample').addEventListener('click', () => {
    dataset = SAMPLE_SKUS.slice();
    uploadedCsv = null;
    lastCsvError = null;
    activeVendor = '';
    searchQuery = '';
    $('ctrl-search').value = '';
    populateVendorSelect();
    updateDatasetMetaUi();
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
    if (uploadedCsv && uploadedCsv.isShopifyFormat) {
      const clonedRows = uploadedCsv.rawRows.map((row) => row.slice());
      for (const r of lastAudit) {
        if (typeof r.rawRowIdx !== 'number' || !clonedRows[r.rawRowIdx]) continue;
        const target = clonedRows[r.rawRowIdx];
        const nextPrice = r.safePrice !== null ? r.safePrice : r.price;
        target[uploadedCsv.priceIdx] = nextPrice.toFixed(2);
        if (updateCost && uploadedCsv.costIdx >= 0) {
          target[uploadedCsv.costIdx] = r.landedCost.toFixed(2);
        }
      }
      downloadCsv('shopify-margin-shield-price-update.csv', uploadedCsv.headers, clonedRows);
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
      (r.safePrice !== null ? r.safePrice : r.price).toFixed(2),
      r.compareAt !== null ? r.compareAt.toFixed(2) : '',
      (updateCost ? r.landedCost : r.cost).toFixed(2)
    ]);
    downloadCsv('shopify-margin-shield-price-update.csv', headers, rows);
  });

  $('btn-export-report').addEventListener('click', () => {
    const headers = [
      'SKU',
      'Product',
      'Vendor',
      'Current Price',
      'Landed Cost',
      'Shocked Margin %',
      'Target Floor %',
      'Recommended Safe Price',
      'Price Delta',
      'Status',
      'Est Monthly Bleed ($)'
    ];
    const rows = lastAudit.map((r) => [
      r.sku,
      r.title,
      r.vendor,
      r.price.toFixed(2),
      r.landedCost.toFixed(2),
      r.marginPct.toFixed(2),
      r.floorPct.toFixed(1),
      r.safePrice !== null ? r.safePrice.toFixed(2) : r.price.toFixed(2),
      r.delta !== null ? r.delta.toFixed(2) : '0.00',
      statusLabel(r.status),
      r.monthlyBleed.toFixed(2)
    ]);
    downloadCsv('inkbevel-margin-risk-report.csv', headers, rows);
  });

  applyLanguage(activeLang);
})();
