import type { CatalogVariant, CostRule, FxRates, PlanKey, PlanLimits, RepriceJob } from '../types';

export const DEMO_SHOP = 'demo-crossborder-goods.myshopify.com';

export const PLAN_LIMITS: Record<PlanKey, PlanLimits> = {
  free: {
    key: 'free',
    name: 'Free Audit',
    monthlyPrice: 0,
    annualPrice: 0,
    trialDays: 0,
    maxVariantsPerJob: 100,
    maxRules: 3,
    maxSnapshotJobs: 5,
    snapshotRetentionDays: 7,
    maxSnapshotRows: 500,
    allowAutoReprice: false,
    allowMultiMarket: false,
  },
  shield: {
    key: 'shield',
    name: 'Shield',
    monthlyPrice: 49,
    annualPrice: 490,
    trialDays: 14,
    maxVariantsPerJob: 1000,
    maxRules: 15,
    maxSnapshotJobs: 30,
    snapshotRetentionDays: 30,
    maxSnapshotRows: 20000,
    allowAutoReprice: false,
    allowMultiMarket: false,
  },
  automation: {
    key: 'automation',
    name: 'Automation',
    monthlyPrice: 79,
    annualPrice: 790,
    trialDays: 14,
    maxVariantsPerJob: 2500,
    maxRules: 50,
    maxSnapshotJobs: 100,
    snapshotRetentionDays: 60,
    maxSnapshotRows: 60000,
    allowAutoReprice: true,
    allowMultiMarket: false,
  },
  multimarket: {
    key: 'multimarket',
    name: 'Multi-Market',
    monthlyPrice: 129,
    annualPrice: 1290,
    trialDays: 14,
    maxVariantsPerJob: 5000,
    maxRules: 200,
    maxSnapshotJobs: 300,
    snapshotRetentionDays: 90,
    maxSnapshotRows: 150000,
    allowAutoReprice: true,
    allowMultiMarket: true,
  },
};

export const FALLBACK_FX: FxRates = {
  base: 'USD',
  date: '2026-12-29',
  rates: {
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    CNY: 7.24,
    JPY: 154.5,
    CAD: 1.39,
    AUD: 1.54,
  },
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
};

export function createDemoCatalog(): CatalogVariant[] {
  const raw: Array<[string, string, string, string, string, string[], number, number | null, number, number]> = [
    ['arcstudio-anc-over-ear-headphones', 'ArcStudio ANC Over-Ear Headphones', 'ARC-ANC-01', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'audio'], 129.99, 149.99, 86.0, 62],
    ['pocket-usb-c-hi-res-dac-amp', 'Pocket USB-C Hi-Res DAC Amp', 'ARC-DAC-02', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'audio'], 54.99, 64.99, 38.5, 48],
    ['broadcast-cardioid-usb-microphone', 'Broadcast Cardioid USB Microphone', 'ARC-MIC-03', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'audio'], 89.99, 109.99, 58.0, 54],
    ['true-wireless-studio-earbuds-gen-3', 'True Wireless Studio Earbuds Gen 3', 'ARC-POD-04', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'audio'], 79.99, 99.99, 44.0, 75],
    ['10-port-thunderbolt-4-desk-dock', '10-Port Thunderbolt 4 Desk Dock', 'ARC-HUB-05', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'hardware'], 159.99, 189.99, 98.0, 38],
    ['braided-240w-usb-c-cable-2m', 'Braided 240W USB-C Cable 2m', 'ARC-CBL-06', 'Shenzhen Audio Labs', 'Electronics', ['accessories'], 24.99, null, 7.2, 110],
    ['pebbled-calfskin-work-tote-15', 'Pebbled Calfskin Work Tote 15"', 'MIL-TOT-07', 'Atelier Milano', 'Leather Goods', ['eu-import', 'luxury'], 245.0, 280.0, 145.65, 24],
    ['full-grain-bridle-dress-belt', 'Full-Grain Bridle Dress Belt', 'MIL-BLT-08', 'Atelier Milano', 'Leather Goods', ['eu-import'], 78.0, 92.0, 46.74, 42],
    ['slim-bifold-cardholder', 'Slim Bifold Cardholder', 'MIL-WLT-09', 'Atelier Milano', 'Leather Goods', ['eu-import'], 62.0, null, 26.63, 55],
    ['structured-14-laptop-folio', 'Structured 14" Laptop Folio', 'MIL-SLV-10', 'Atelier Milano', 'Leather Goods', ['eu-import'], 138.0, 160.0, 80.43, 30],
    ['rfid-travel-passport-sleeve', 'RFID Travel Passport Sleeve', 'MIL-PAS-11', 'Atelier Milano', 'Leather Goods', ['eu-import'], 58.0, null, 22.83, 46],
    ['brass-clasp-leather-key-fob', 'Brass Clasp Leather Key Fob', 'MIL-KEY-12', 'Atelier Milano', 'Leather Goods', ['eu-import'], 36.0, null, 12.17, 64],
    ['stoneware-pour-over-carafe-set', 'Stoneware Pour-Over Carafe Set', 'GZH-MUG-13', 'Kiln & Form Co.', 'Homeware', ['cn-freight', 'fragile'], 46.95, 54.95, 30.94, 58],
    ['hand-glazed-ramen-bowl-set-4pc', 'Hand-Glazed Ramen Bowl Set (4pc)', 'GZH-BOW-14', 'Kiln & Form Co.', 'Homeware', ['cn-freight', 'fragile'], 58.95, 69.95, 39.78, 50],
    ['matte-dinnerware-plate-set-6pc', 'Matte Dinnerware Plate Set (6pc)', 'GZH-PLT-15', 'Kiln & Form Co.', 'Homeware', ['cn-freight', 'fragile'], 74.95, 89.95, 47.65, 40],
    ['fluted-architectural-ceramic-vase', 'Fluted Architectural Ceramic Vase', 'GZH-VAS-16', 'Kiln & Form Co.', 'Homeware', ['cn-freight'], 42.95, null, 19.61, 35],
    ['cast-iron-clay-tea-infuser-pot', 'Cast-Iron & Clay Tea Infuser Pot', 'GZH-TEA-17', 'Kiln & Form Co.', 'Homeware', ['cn-freight'], 52.95, 62.95, 30.11, 36],
    ['stackable-espresso-cup-duo', 'Stackable Espresso Cup Duo', 'GZH-TRY-18', 'Kiln & Form Co.', 'Homeware', ['cn-freight'], 32.95, null, 12.15, 72],
    ['3-layer-alpine-shell-jacket', '3-Layer Alpine Shell Jacket', 'NRD-JKT-19', 'Nordic Trail Outfitters', 'Apparel', ['outdoor'], 189.99, 229.99, 108.0, 28],
    ['merino-grid-midlayer-half-zip', 'Merino Grid Midlayer Half-Zip', 'NRD-FLC-20', 'Nordic Trail Outfitters', 'Apparel', ['outdoor'], 112.99, 129.99, 58.5, 44],
    ['waterproof-28l-commuter-daypack', 'Waterproof 28L Commuter Daypack', 'NRD-PCK-21', 'Nordic Trail Outfitters', 'Gear', ['outdoor'], 124.99, 149.99, 64.0, 39],
    ['vacuum-insulated-titanium-flask', 'Vacuum-Insulated Titanium Flask', 'NRD-BTL-22', 'Nordic Trail Outfitters', 'Gear', ['outdoor'], 54.99, null, 20.5, 66],
    ['ripstop-5-panel-trail-cap', 'Ripstop 5-Panel Trail Cap', 'NRD-CAP-23', 'Nordic Trail Outfitters', 'Apparel', ['outdoor'], 34.99, null, 9.8, 82],
    ['cushioned-merino-hiking-socks-3pk', 'Cushioned Merino Hiking Socks 3pk', 'NRD-SCK-24', 'Nordic Trail Outfitters', 'Apparel', ['outdoor'], 42.99, null, 13.4, 90],
  ];

  return raw.map(([handle, productTitle, sku, vendor, productType, tags, price, compareAtPrice, unitCost, monthlyUnits], idx) => ({
    productId: `gid://shopify/Product/${910000 + idx}`,
    productTitle,
    handle,
    vendor,
    productType,
    tags,
    variantId: `gid://shopify/ProductVariant/${920000 + idx}`,
    variantTitle: 'Default Title',
    sku,
    inventoryItemId: `gid://shopify/InventoryItem/${930000 + idx}`,
    price,
    compareAtPrice,
    unitCost,
    monthlyUnits,
  }));
}

export function createDemoRules(): CostRule[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'rule-section301',
      shop: DEMO_SHOP,
      name: 'Section 301 Audio & Electronics Tariff',
      scopeType: 'vendor',
      scopeValue: 'Shenzhen Audio Labs',
      supplierCurrency: 'USD',
      fxRateOverride: null,
      dutyPct: 25,
      freightFixed: 4.5,
      freightPct: 0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 32,
      rounding: '.99',
      autoApply: true,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-eu-leather',
      shop: DEMO_SHOP,
      name: 'EU Leather Import & EUR FX Buffer',
      scopeType: 'vendor',
      scopeValue: 'Atelier Milano',
      supplierCurrency: 'EUR',
      fxRateOverride: 1.04,
      dutyPct: 10,
      freightFixed: 6.0,
      freightPct: 0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 38,
      rounding: '.00',
      autoApply: false,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-cn-homeware',
      shop: DEMO_SHOP,
      name: 'Fragile Ceramic Ocean Freight & Duty',
      scopeType: 'productType',
      scopeValue: 'Homeware',
      supplierCurrency: 'CNY',
      fxRateOverride: 1.02,
      dutyPct: 18,
      freightFixed: 5.25,
      freightPct: 0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 34,
      rounding: '.95',
      autoApply: true,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-global-floor',
      shop: DEMO_SHOP,
      name: 'Global Catalog Margin Floor',
      scopeType: 'all',
      scopeValue: '*',
      supplierCurrency: 'USD',
      fxRateOverride: null,
      dutyPct: 6,
      freightFixed: 2.5,
      freightPct: 0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 35,
      rounding: '.99',
      autoApply: false,
      enabled: true,
      updatedAt: now,
    },
  ];
}

export function createInitialDemoJobs(): RepriceJob[] {
  const created = new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString();
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 60).toISOString();
  return [
    {
      id: 'job-demo-initial',
      shop: DEMO_SHOP,
      label: 'Q4 Tariff Floor Adjustment (Sample Snapshot)',
      status: 'applied',
      source: 'manual',
      createdAt: created,
      revertedAt: null,
      expiresAt: expires,
      snapshots: [
        {
          productId: 'gid://shopify/Product/910003',
          variantId: 'gid://shopify/ProductVariant/920003',
          inventoryItemId: 'gid://shopify/InventoryItem/930003',
          sku: 'ARC-POD-04',
          productTitle: 'True Wireless Studio Earbuds Gen 3',
          priorPrice: 74.99,
          nextPrice: 79.99,
          priorCompareAtPrice: 99.99,
          nextCompareAtPrice: 99.99,
          priorUnitCost: 44.0,
          nextUnitCost: 44.0,
        },
        {
          productId: 'gid://shopify/Product/910018',
          variantId: 'gid://shopify/ProductVariant/920018',
          inventoryItemId: 'gid://shopify/InventoryItem/930018',
          sku: 'NRD-JKT-19',
          productTitle: '3-Layer Alpine Shell Jacket',
          priorPrice: 179.99,
          nextPrice: 189.99,
          priorCompareAtPrice: 229.99,
          nextCompareAtPrice: 229.99,
          priorUnitCost: 108.0,
          nextUnitCost: 108.0,
        },
      ],
    },
  ];
}

export const SAMPLE_SUPPLIER_CSV = `SKU,New Cost
ARC-ANC-01,94.50
ARC-DAC-02,43.00
ARC-MIC-03,64.25
MIL-TOT-07,162.00
GZH-MUG-13,35.40
GZH-BOW-14,44.20
NRD-JKT-19,118.50
UNKNOWN-SKU-99,29.00`;
