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
  // [sku, productTitle, vendor, productType, tags, variantTitle, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits]
  const raw: Array<[string, string, string, string, string[], string, number, number | null, number, number, number]> = [
    ['ARC-ANC-01', 'ArcStudio ANC Over-Ear Headphones', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'flagship'], 'Obsidian Black', 129.99, 149.99, 124.99, 86.0, 62],
    ['ARC-DAC-02', 'Pocket USB-C Hi-Res DAC Amp', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], 'Anodized Slate', 54.99, 64.99, 64.99, 38.5, 84],
    ['ARC-MIC-03', 'Broadcast Cardioid USB Microphone', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], 'Matte Carbon', 89.99, 109.99, 89.99, 58.0, 48],
    ['ARC-POD-04', 'True Wireless Studio Earbuds Gen 3', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301', 'bestseller'], 'Chalk White', 79.99, 99.99, 84.99, 44.0, 110],
    ['ARC-HUB-05', '10-Port Thunderbolt 4 Desk Dock', 'Shenzhen Audio Labs', 'Electronics', ['tariff-301'], 'Space Gray', 159.99, 189.99, 189.99, 98.0, 35],
    ['ARC-CBL-06', 'Braided 240W USB-C Cable 2m', 'Shenzhen Audio Labs', 'Electronics', ['accessory'], 'Graphite', 24.99, null, 24.99, 7.2, 165],
    ['MIL-TOT-07', 'Pebbled Calfskin Work Tote 15"', 'Atelier Milano', 'Leather Goods', ['eu-import', 'flagship'], 'Espresso', 245.0, 280.0, 255.0, 134.0, 28],
    ['MIL-BLT-08', 'Full-Grain Bridle Dress Belt', 'Atelier Milano', 'Leather Goods', ['eu-import'], 'Cognac 34', 78.0, 92.0, 92.0, 43.0, 52],
    ['MIL-WLT-09', 'Slim Bifold Cardholder', 'Atelier Milano', 'Leather Goods', ['eu-import', 'gift'], 'Midnight Navy', 62.0, null, 62.0, 24.5, 74],
    ['MIL-SLV-10', 'Structured 14" Laptop Folio', 'Atelier Milano', 'Leather Goods', ['eu-import'], 'Saddle Tan', 138.0, 160.0, 145.0, 74.0, 36],
    ['MIL-PAS-11', 'RFID Travel Passport Sleeve', 'Atelier Milano', 'Leather Goods', ['eu-import'], 'Forest Green', 58.0, null, 58.0, 21.0, 68],
    ['MIL-KEY-12', 'Brass Clasp Leather Key Fob', 'Atelier Milano', 'Leather Goods', ['eu-import'], 'Black', 36.0, null, 36.0, 11.2, 92],
    ['GZH-MUG-13', 'Stoneware Pour-Over Carafe Set', 'Kiln & Form Co.', 'Homeware', ['fragile'], 'Raw Linen', 46.95, 54.95, 54.95, 224.0, 64],
    ['GZH-BOW-14', 'Hand-Glazed Ramen Bowl Set (4pc)', 'Kiln & Form Co.', 'Homeware', ['fragile', 'bestseller'], 'Indigo Ash', 58.95, 69.95, 69.95, 288.0, 58],
    ['GZH-PLT-15', 'Matte Dinnerware Plate Set (6pc)', 'Kiln & Form Co.', 'Homeware', ['fragile'], 'Warm Clay', 74.95, 89.95, 79.95, 345.0, 42],
    ['GZH-VAS-16', 'Fluted Architectural Ceramic Vase', 'Kiln & Form Co.', 'Homeware', ['decor'], 'Chalk', 42.95, null, 42.95, 142.0, 47],
    ['GZH-TEA-17', 'Cast-Iron & Clay Tea Infuser Pot', 'Kiln & Form Co.', 'Homeware', ['fragile'], 'Charcoal', 52.95, 62.95, 62.95, 218.0, 39],
    ['GZH-TRY-18', 'Stackable Espresso Cup Duo', 'Kiln & Form Co.', 'Homeware', ['gift'], 'Oatmeal', 32.95, null, 32.95, 88.0, 88],
    ['NRD-JKT-19', '3-Layer Alpine Shell Jacket', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], 'Slate / M', 189.99, 229.99, 199.99, 108.0, 31],
    ['NRD-FLC-20', 'Merino Grid Midlayer Half-Zip', 'Nordic Trail Outfitters', 'Apparel', ['outerwear'], 'Pine / L', 112.99, 129.99, 129.99, 58.5, 44],
    ['NRD-PCK-21', 'Waterproof 28L Commuter Daypack', 'Nordic Trail Outfitters', 'Gear', ['bestseller'], 'Jet Black', 124.99, 149.99, 134.99, 64.0, 54],
    ['NRD-BTL-22', 'Vacuum-Insulated Titanium Flask', 'Nordic Trail Outfitters', 'Gear', ['accessory'], 'Brushed Ti', 54.99, null, 54.99, 20.5, 96],
    ['NRD-CAP-23', 'Ripstop 5-Panel Trail Cap', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], 'Stone', 34.99, null, 34.99, 9.8, 120],
    ['NRD-SCK-24', 'Cushioned Merino Hiking Socks 3pk', 'Nordic Trail Outfitters', 'Apparel', ['accessory'], 'Heather Gray', 42.99, null, 42.99, 13.4, 135],
  ];

  const observedAt = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString();
  return raw.map((item, idx) => {
    const [sku, productTitle, vendor, productType, tags, variantTitle, price, compareAtPrice, lowestPrice30d, unitCost, monthlyUnits] = item;
    const handle = productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const idNum = 1001 + idx;
    return {
      productId: `gid://shopify/Product/${idNum}`,
      productTitle,
      handle,
      vendor,
      productType,
      tags,
      variantId: `gid://shopify/ProductVariant/${idNum}01`,
      variantTitle,
      sku,
      inventoryItemId: `gid://shopify/InventoryItem/${idNum}01`,
      price,
      compareAtPrice,
      lowestPrice30d,
      lowestPrice30dObservedAt: observedAt,
      unitCost,
      monthlyUnits,
    };
  });
}
