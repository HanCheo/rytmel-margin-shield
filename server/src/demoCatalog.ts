import type { CatalogVariant, CostRule } from './types.js';

export const DEMO_SHOP = 'demo-sandbox.myshopify.com';

export function buildDemoRules(shop = DEMO_SHOP): CostRule[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'rule-cn-electronics',
      shop,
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
      shop,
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
      shop,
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
      shop,
      name: 'Global Baseline — Standard Landed Floor',
      scopeType: 'all',
      scopeValue: '',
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

export function buildDemoCatalog(): CatalogVariant[] {
  // [sku, productTitle, vendor, productType, tags, collections, variantTitle, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits]
  const raw: Array<[string, string, string, string, string[], string[], string, number, number | null, number, number, number]> = [
    ['ARC-ANC-01', 'ArcStudio ANC Over-Ear Headphones', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'flagship'], ['Audio & Tech', 'Best Sellers', 'Winter Sale'], 'Obsidian Black', 129.99, 149.99, 124.99, 86.0, 62],
    ['ARC-DAC-02', 'Pocket USB-C Hi-Res DAC Amp', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Accessories'], 'Anodized Slate', 54.99, 64.99, 64.99, 38.5, 84],
    ['ARC-MIC-03', 'Broadcast Cardioid USB Microphone', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Studio Gear'], 'Matte Carbon', 89.99, 109.99, 89.99, 58.0, 48],
    ['ARC-POD-04', 'True Wireless Studio Earbuds Gen 3', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'bestseller'], ['Audio & Tech', 'Best Sellers', 'Accessories'], 'Chalk White', 79.99, 99.99, 84.99, 44.0, 110],
    ['ARC-HUB-05', '10-Port Thunderbolt 4 Desk Dock', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], ['Audio & Tech', 'Studio Gear', 'Clearance'], 'Space Gray', 159.99, 189.99, 189.99, 98.0, 35],
    ['ARC-CBL-06', 'Braided 240W USB-C Cable 2m', 'Shenzhen Audio Labs', 'Electronics', ['accessory'], ['Audio & Tech', 'Accessories'], 'Graphite', 24.99, null, 24.99, 7.2, 165],
    ['MIL-TOT-07', 'Pebbled Calfskin Work Tote 15"', 'Atelier Milano', 'Leather Goods', ['eu-import', 'flagship'], ['Travel & Leather', 'Best Sellers'], 'Espresso', 245.0, 280.0, 255.0, 134.0, 28],
    ['MIL-BLT-08', 'Full-Grain Bridle Dress Belt', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories', 'Winter Sale'], 'Cognac 34', 78.0, 92.0, 92.0, 43.0, 52],
    ['MIL-WLT-09', 'Slim Bifold Cardholder', 'Atelier Milano', 'Leather Goods', ['eu-import', 'gift'], ['Travel & Leather', 'Accessories', 'Gifts'], 'Midnight Navy', 62.0, null, 62.0, 24.5, 74],
    ['MIL-SLV-10', 'Structured 14" Laptop Folio', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Studio Gear'], 'Saddle Tan', 138.0, 160.0, 145.0, 74.0, 36],
    ['MIL-PAS-11', 'RFID Travel Passport Sleeve', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories'], 'Forest Green', 58.0, null, 58.0, 21.0, 68],
    ['MIL-KEY-12', 'Brass Clasp Leather Key Fob', 'Atelier Milano', 'Leather Goods', ['eu-import'], ['Travel & Leather', 'Accessories', 'Gifts'], 'Black', 36.0, null, 36.0, 11.2, 92],
    ['GZH-MUG-13', 'Stoneware Pour-Over Carafe Set', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Gifts'], 'Raw Linen', 46.95, 54.95, 54.95, 224.0, 64],
    ['GZH-BOW-14', 'Hand-Glazed Ramen Bowl Set (4pc)', 'Kiln & Form Co.', 'Homeware', ['fragile', 'bestseller'], ['Home & Kitchen', 'Best Sellers'], 'Indigo Ash', 58.95, 69.95, 69.95, 288.0, 58],
    ['GZH-PLT-15', 'Matte Dinnerware Plate Set (6pc)', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Clearance'], 'Warm Clay', 74.95, 89.95, 79.95, 345.0, 42],
    ['GZH-VAS-16', 'Fluted Architectural Ceramic Vase', 'Kiln & Form Co.', 'Homeware', ['decor'], ['Home & Kitchen', 'Gifts'], 'Chalk', 42.95, null, 42.95, 142.0, 47],
    ['GZH-TEA-17', 'Cast-Iron & Clay Tea Infuser Pot', 'Kiln & Form Co.', 'Homeware', ['fragile'], ['Home & Kitchen', 'Winter Sale'], 'Charcoal', 52.95, 62.95, 62.95, 218.0, 39],
    ['GZH-TRY-18', 'Stackable Espresso Cup Duo', 'Kiln & Form Co.', 'Homeware', ['gift'], ['Home & Kitchen', 'Gifts'], 'Oatmeal', 32.95, null, 32.95, 88.0, 88],
    ['NRD-JKT-19', '3-Layer Alpine Shell Jacket', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], ['Winter Outerwear', 'Best Sellers'], 'Slate / M', 189.99, 229.99, 199.99, 108.0, 31],
    ['NRD-FLC-20', 'Merino Grid Midlayer Half-Zip', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], ['Winter Outerwear', 'Winter Sale'], 'Pine / L', 112.99, 129.99, 129.99, 58.5, 44],
    ['NRD-PCK-21', 'Waterproof 28L Commuter Daypack', 'Nordic Trail Outfitters', 'Gear', ['bestseller'], ['Winter Outerwear', 'Travel & Leather', 'Best Sellers'], 'Jet Black', 124.99, 149.99, 134.99, 64.0, 54],
    ['NRD-BTL-22', 'Vacuum-Insulated Titanium Flask', 'Nordic Trail Outfitters', 'Gear', ['accessory'], ['Accessories', 'Clearance'], 'Brushed Ti', 54.99, null, 54.99, 20.5, 96],
    ['NRD-CAP-23', 'Ripstop 5-Panel Trail Cap', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], ['Winter Outerwear', 'Accessories'], 'Stone', 34.99, null, 34.99, 9.8, 120],
    ['NRD-SCK-24', 'Cushioned Merino Hiking Socks 3pk', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], ['Winter Outerwear', 'Accessories', 'Gifts'], 'Heather Gray', 42.99, null, 42.99, 13.4, 135],
  ];

  const observedAt = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString();
  return raw.map((item, idx) => {
    const [sku, productTitle, vendor, productType, tags, collections, variantTitle, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits] = item;
    const handle = productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const idNum = 1001 + idx;
    return {
      productId: `gid://shopify/Product/${idNum}`,
      productTitle,
      handle,
      vendor,
      productType,
      tags,
      collections,
      variantId: `gid://shopify/ProductVariant/${idNum}01`,
      variantTitle,
      sku,
      inventoryItemId: `gid://shopify/InventoryItem/${idNum}01`,
      price,
      compareAtPrice,
      lowestPrice30d,
      lowestPrice30dObservedAt: observedAt,
      unitCost,
      imageUrl: buildDemoThumbnail(sku, productType),
      monthlyUnits,
    };
  });
}

function buildDemoThumbnail(sku: string, productType: string): string {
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
