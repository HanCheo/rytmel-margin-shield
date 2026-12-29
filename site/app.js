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

  let dataset = SAMPLE_SKUS.slice();
  let activeFilter = 'all';
  let lastAudit = [];

  const $ = (id) => document.getElementById(id);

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

  function computeAudit() {
    const c = getControls();
    const mathWarn = $('math-warning');
    const impossible = 1 - c.feePct / 100 - c.floorPct / 100 <= 0.01;
    if (impossible) {
      mathWarn.textContent = 'Target Margin Floor % + Payment Fee % must remain below 99% to solve a finite Safe Price.';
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
    let healthy = 0;
    let bleed = 0;
    let protectedProfit = 0;

    for (const r of rows) {
      if (r.status === 'loss') loss++;
      else if (r.status === 'below_floor') below++;
      else healthy++;
      bleed += r.monthlyBleed;
      protectedProfit += r.protectedProfit;
    }

    $('kpi-loss').textContent = String(loss);
    $('kpi-below').textContent = String(below);
    $('kpi-bleed').textContent = formatWholeMoney(bleed) + '/mo';
    $('kpi-protected').textContent = '+' + formatWholeMoney(protectedProfit) + '/mo';

    $('count-all').textContent = String(rows.length);
    $('count-loss').textContent = String(loss);
    $('count-below').textContent = String(below);
    $('count-healthy').textContent = String(healthy);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function statusLabel(status) {
    if (status === 'loss') return 'Loss';
    if (status === 'below_floor') return 'Below Floor';
    return 'Healthy';
  }

  function renderTable(rows, sortBy) {
    const filtered = activeFilter === 'all' ? rows.slice() : rows.filter((r) => r.status === activeFilter);
    filtered.sort((a, b) => {
      if (sortBy === 'margin') return a.marginPct - b.marginPct;
      if (sortBy === 'delta') return (b.delta || 0) - (a.delta || 0);
      if (sortBy === 'sku') return a.sku.localeCompare(b.sku);
      return b.monthlyBleed - a.monthlyBleed;
    });

    const tbody = $('audit-tbody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:24px;">No SKUs match the selected filter.</td></tr>';
      return;
    }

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
          '<td class="num mono">' + (r.safePrice !== null ? formatMoney(r.safePrice) : 'Keep') + '</td>' +
          '<td class="num mono">' + deltaStr + '</td>' +
          '<td><span class="status-badge status-' + r.status + '">' + statusLabel(r.status) + '</span></td>' +
          '</tr>'
        );
      })
      .join('');
  }

  // RFC 4180 CSV parser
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
    const errBox = $('csv-error');
    errBox.hidden = true;
    const matrix = parseCsvMatrix(text.replace(/^\uFEFF/, ''));
    if (matrix.length < 2) {
      errBox.textContent = 'CSV file needs a header row and at least one product row.';
      errBox.hidden = false;
      return;
    }

    const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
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
      errBox.textContent = 'Could not detect required columns. Include Shopify columns ("Variant Price" and "Cost per item") or generic "price" and "cost" headers.';
      errBox.hidden = false;
      return;
    }

    const parsed = [];
    let lastTitle = '';
    let lastHandle = '';
    let lastVendor = '';
    let lastType = '';

    for (let i = 1; i < matrix.length; i++) {
      const cols = matrix[i];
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

      const sku = (skuIdx >= 0 && cols[skuIdx]) ? cols[skuIdx] : 'SKU-' + String(i).padStart(3, '0');
      const compareAt = compareIdx >= 0 ? parseNumber(cols[compareIdx]) : null;
      parsed.push({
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
      errBox.textContent = 'No rows with valid numeric Price and Cost values were found in "' + filename + '".';
      errBox.hidden = false;
      return;
    }

    dataset = parsed;
    $('dataset-status').textContent = 'Loaded "' + filename + '": ' + parsed.length + ' SKUs parsed locally (0 bytes uploaded)';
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

  document.querySelectorAll('.pill[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pill[data-filter]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      activeFilter = btn.dataset.filter || 'all';
      computeAudit();
    });
  });

  $('btn-load-sample').addEventListener('click', () => {
    dataset = SAMPLE_SKUS.slice();
    $('csv-error').hidden = true;
    $('dataset-status').textContent = 'Loaded sample: 24-SKU Cross-Border Store (USD, EUR, CNY supplier costs)';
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
    const headers = ['Handle', 'Title', 'Variant SKU', 'Variant Price', 'Variant Compare At Price', 'Cost per item'];
    const rows = lastAudit.map((r) => [
      r.handle,
      r.title,
      r.sku,
      (r.safePrice !== null ? r.safePrice : r.price).toFixed(2),
      r.compareAt !== null ? r.compareAt.toFixed(2) : '',
      r.landedCost.toFixed(2)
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
    downloadCsv('rytmel-margin-risk-report.csv', headers, rows);
  });

  computeAudit();
})();
