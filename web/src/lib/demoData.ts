import type { CatalogVariant, CostRule, FxRates, PlanKey, PlanLimits, RepriceJob } from '../types';

export const DEMO_SHOP = 'demo-crossborder-goods.myshopify.com';

export const PLAN_LIMITS: Record<PlanKey, PlanLimits> = {
  free: {
    key: 'free',
    name: 'Inkbevel Margin Free Audit',
    monthlyPrice: 0,
    annualPrice: 0,
    trialDays: 0,
    maxVariantsPerJob: 0,
    maxRules: 3,
    maxSnapshotJobs: 0,
    snapshotRetentionDays: 0,
    maxSnapshotRows: 0,
    allowAutoReprice: false,
    allowMultiMarket: false,
  },
  shield: {
    key: 'shield',
    name: 'Inkbevel Margin Shield',
    monthlyPrice: 49,
    annualPrice: 470,
    trialDays: 14,
    maxVariantsPerJob: 1000,
    maxRules: 15,
    maxSnapshotJobs: 15,
    snapshotRetentionDays: 30,
    maxSnapshotRows: 15000,
    allowAutoReprice: false,
    allowMultiMarket: false,
  },
  automation: {
    key: 'automation',
    name: 'Inkbevel Margin Automation',
    monthlyPrice: 79,
    annualPrice: 758,
    trialDays: 14,
    maxVariantsPerJob: 2500,
    maxRules: 50,
    maxSnapshotJobs: 30,
    snapshotRetentionDays: 60,
    maxSnapshotRows: 50000,
    allowAutoReprice: true,
    allowMultiMarket: false,
  },
  multimarket: {
    key: 'multimarket',
    name: 'Inkbevel Margin Multi-Market',
    monthlyPrice: 129,
    annualPrice: 1238,
    trialDays: 14,
    maxVariantsPerJob: 5000,
    maxRules: 200,
    maxSnapshotJobs: 60,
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
  const observedAt = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  // [handle, productTitle, sku, vendor, productType, tags, collections, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits]
  const raw: Array<[string, string, string, string, string, string[], string[], number, number | null, number, number, number]> = [
    ['arcstudio-anc-over-ear-headphones', 'ArcStudio ANC Over-Ear Headphones', 'ARC-ANC-01', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'flagship'], ['Audio & Tech', 'Best Sellers', 'Winter Sale'], 129.99, 149.99, 124.99, 86.0, 62],
    ['pocket-usb-c-hi-res-dac-amp', 'Pocket USB-C Hi-Res DAC Amp', 'ARC-DAC-02', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Accessories'], 54.99, 64.99, 64.99, 38.5, 84],
    ['broadcast-cardioid-usb-microphone', 'Broadcast Cardioid USB Microphone', 'ARC-MIC-03', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Studio Gear'], 89.99, 109.99, 89.99, 58.0, 48],
    ['true-wireless-studio-earbuds-gen-3', 'True Wireless Studio Earbuds Gen 3', 'ARC-POD-04', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'bestseller'], ['Audio & Tech', 'Best Sellers', 'Accessories'], 79.99, 99.99, 84.99, 44.0, 110],
    ['10-port-thunderbolt-4-desk-dock', '10-Port Thunderbolt 4 Desk Dock', 'ARC-HUB-05', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Studio Gear', 'Clearance'], 159.99, 189.99, 189.99, 98.0, 35],
    ['braided-240w-usb-c-cable-2m', 'Braided 240W USB-C Cable 2m', 'ARC-CBL-06', 'Shenzhen Audio Labs', 'Electronics', ['accessory'], ['Audio & Tech', 'Accessories'], 24.99, null, 24.99, 7.2, 165],
    ['pebbled-calfskin-work-tote-15', 'Pebbled Calfskin Work Tote 15"', 'MIL-TOT-07', 'Atelier Milano', 'Leather Goods', ['eu-import', 'flagship'], ['Travel & Leather', 'Best Sellers'], 245.0, 280.0, 255.0, 134.0, 28],
    ['full-grain-bridle-dress-belt', 'Full-Grain Bridle Dress Belt', 'MIL-BLT-08', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories', 'Winter Sale'], 78.0, 92.0, 92.0, 43.0, 52],
    ['slim-bifold-cardholder', 'Slim Bifold Cardholder', 'MIL-WLT-09', 'Atelier Milano', 'Leather Goods', ['eu-import', 'gift'], ['Travel & Leather', 'Accessories', 'Gifts'], 62.0, null, 62.0, 24.5, 74],
    ['structured-14-laptop-folio', 'Structured 14" Laptop Folio', 'MIL-SLV-10', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Studio Gear'], 138.0, 160.0, 145.0, 74.0, 36],
    ['rfid-travel-passport-sleeve', 'RFID Travel Passport Sleeve', 'MIL-PAS-11', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories'], 58.0, null, 58.0, 21.0, 68],
    ['brass-clasp-leather-key-fob', 'Brass Clasp Leather Key Fob', 'MIL-KEY-12', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories', 'Gifts'], 36.0, null, 36.0, 11.2, 92],
    ['stoneware-pour-over-carafe-set', 'Stoneware Pour-Over Carafe Set', 'GZH-MUG-13', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Gifts'], 46.95, 54.95, 54.95, 224.0, 64],
    ['hand-glazed-ramen-bowl-set-4pc', 'Hand-Glazed Ramen Bowl Set (4pc)', 'GZH-BOW-14', 'Kiln & Form Co.', 'Homeware', ['fragile', 'bestseller'], ['Home & Kitchen', 'Best Sellers'], 58.95, 69.95, 69.95, 288.0, 58],
    ['matte-dinnerware-plate-set-6pc', 'Matte Dinnerware Plate Set (6pc)', 'GZH-PLT-15', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Clearance'], 74.95, 89.95, 79.95, 345.0, 42],
    ['fluted-architectural-ceramic-vase', 'Fluted Architectural Ceramic Vase', 'GZH-VAS-16', 'Kiln & Form Co.', 'Homeware', ['decor'], ['Home & Kitchen', 'Gifts'], 42.95, null, 42.95, 142.0, 47],
    ['cast-iron-clay-tea-infuser-pot', 'Cast-Iron & Clay Tea Infuser Pot', 'GZH-TEA-17', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Winter Sale'], 52.95, 62.95, 62.95, 218.0, 39],
    ['stackable-espresso-cup-duo', 'Stackable Espresso Cup Duo', 'GZH-TRY-18', 'Kiln & Form Co.', 'Homeware', ['gift'], ['Home & Kitchen', 'Gifts'], 32.95, null, 32.95, 88.0, 88],
    ['3-layer-alpine-shell-jacket', '3-Layer Alpine Shell Jacket', 'NRD-JKT-19', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], ['Winter Outerwear', 'Best Sellers'], 189.99, 229.99, 199.99, 108.0, 31],
    ['merino-grid-midlayer-half-zip', 'Merino Grid Midlayer Half-Zip', 'NRD-FLC-20', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], ['Winter Outerwear', 'Winter Sale'], 112.99, 129.99, 129.99, 58.5, 44],
    ['waterproof-28l-commuter-daypack', 'Waterproof 28L Commuter Daypack', 'NRD-PCK-21', 'Nordic Trail Outfitters', 'Gear', ['bestseller'], ['Winter Outerwear', 'Travel & Leather', 'Best Sellers'], 124.99, 149.99, 134.99, 64.0, 54],
    ['vacuum-insulated-titanium-flask', 'Vacuum-Insulated Titanium Flask', 'NRD-BTL-22', 'Nordic Trail Outfitters', 'Gear', ['accessory'], ['Accessories', 'Clearance'], 54.99, null, 54.99, 20.5, 96],
    ['ripstop-5-panel-trail-cap', 'Ripstop 5-Panel Trail Cap', 'NRD-CAP-23', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], ['Winter Outerwear', 'Accessories'], 34.99, null, 34.99, 9.8, 120],
    ['cushioned-merino-hiking-socks-3pk', 'Cushioned Merino Hiking Socks 3pk', 'NRD-SCK-24', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], ['Winter Outerwear', 'Accessories', 'Gifts'], 42.99, null, 42.99, 13.4, 135],
  ];

  return raw.map(([handle, productTitle, sku, vendor, productType, tags, collections, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits], idx) => ({
    productId: `gid://shopify/Product/${910000 + idx}`,
    productTitle,
    handle,
    vendor,
    productType,
    tags,
    collections,
    variantId: `gid://shopify/ProductVariant/${920000 + idx}`,
    variantTitle: 'Default Title',
    sku,
    inventoryItemId: `gid://shopify/InventoryItem/${930000 + idx}`,
    price,
    compareAtPrice,
    lowestPrice30d,
    lowestPrice30dObservedAt: observedAt,
    unitCost,
    imageUrl: buildDemoThumbnail(sku, productType),
    monthlyUnits,
  }));
}

export function buildDemoThumbnail(sku: string, productType: string): string {
  const palette: Record<string, { bg: string; fg: string; accent: string }> = {
    Electronics: { bg: '#EEF2F6', fg: '#334155', accent: '#64748B' },
    'Leather Goods': { bg: '#F5EFEA', fg: '#5C4033', accent: '#A67C52' },
    Homeware: { bg: '#F3F2EE', fg: '#475569', accent: '#94A3B8' },
    Apparel: { bg: '#EDF3F0', fg: '#2F4F4F', accent: '#647D75' },
    Gear: { bg: '#EFF1F5', fg: '#374151', accent: '#6B7280' },
  };
  const p = palette[productType] ?? { bg: '#F1F2F4', fg: '#4A4A4A', accent: '#8A8A8A' };
  const code = sku.split('-')[1] || sku.slice(0, 3);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">` +
    `<rect width="96" height="96" rx="14" fill="${p.bg}"/>` +
    `<rect x="18" y="18" width="60" height="40" rx="8" fill="${p.accent}" opacity="0.22"/>` +
    `<circle cx="48" cy="38" r="11" fill="${p.fg}" opacity="0.82"/>` +
    `<text x="48" y="79" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="600" fill="${p.fg}">${code}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createDemoRules(): CostRule[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'rule-cn-electronics',
      shop: DEMO_SHOP,
      name: 'Shenzhen Electronics — Section 301 Tariff',
      scopeType: 'vendor',
      scopeValue: 'Shenzhen Audio Labs',
      supplierCurrency: 'USD',
      fxRateOverride: null,
      fxBufferPct: 0,
      dutyPct: 25,
      freightFixed: 4.5,
      freightPct: 3.5,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 38,
      rounding: '.99',
      autoApply: true,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-eu-leather',
      shop: DEMO_SHOP,
      name: 'Milan Leather Goods — EUR Supplier FX',
      scopeType: 'vendor',
      scopeValue: 'Atelier Milano',
      supplierCurrency: 'EUR',
      fxRateOverride: null,
      fxBufferPct: 2.5,
      dutyPct: 12,
      freightFixed: 6.25,
      freightPct: 2.0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 42,
      rounding: '.00',
      autoApply: false,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-cn-homeware',
      shop: DEMO_SHOP,
      name: 'Guangzhou Ceramics — CNY Direct Import',
      scopeType: 'productType',
      scopeValue: 'Homeware',
      supplierCurrency: 'CNY',
      fxRateOverride: null,
      fxBufferPct: 2.0,
      dutyPct: 18,
      freightFixed: 3.8,
      freightPct: 4.0,
      paymentFeePct: 2.9,
      paymentFeeFixed: 0.3,
      targetMarginFloorPct: 36,
      rounding: '.95',
      autoApply: false,
      enabled: true,
      updatedAt: now,
    },
    {
      id: 'rule-default-all',
      shop: DEMO_SHOP,
      name: 'Global Baseline — Standard Landed Floor',
      scopeType: 'all',
      scopeValue: '*',
      supplierCurrency: 'USD',
      fxRateOverride: null,
      fxBufferPct: 0,
      dutyPct: 8,
      freightFixed: 2.5,
      freightPct: 2.0,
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
MIL-TOT-07,148.00
GZH-MUG-13,252.00
GZH-BOW-14,320.00
NRD-JKT-19,118.50
UNKNOWN-SKU-99,29.00`;
