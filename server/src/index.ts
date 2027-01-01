import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { DEMO_SHOP } from './demoCatalog.js';
import {
  applyRepriceJob,
  evaluateCatalogForShop,
  previewSupplierCsvDiff,
  revertRepriceJob,
  runSchedulerTick,
} from './engine.js';
import { getFxRates } from './fx.js';
import {
  createShopifySubscription,
  ensureShopSessionViaTokenExchange,
  exchangeAccessToken,
  fetchActiveSubscriptionPlan,
  getValidAccessToken,
  isValidShopDomain,
  verifyQueryHmac,
  verifySessionToken,
  verifyWebhookHmac,
} from './shopify.js';
import { createStore, normalizePlan, PLAN_LIMITS } from './store.js';
import {
  PlanLimitError,
  type BillingInterval,
  type BillingTier,
  type CostRule,
  type PlanKey,
  type RepriceProposalItem,
} from './types.js';

const PORT = Number(process.env.PORT) || 8080;
const SCOPES =
  process.env.SCOPES ||
  'read_products,write_products,read_inventory,write_inventory,read_markets';
const WEBHOOK_WORK_TIMEOUT_MS = 3500;

const store = createStore();
await store.init();

const app = express();
app.set('trust proxy', 1);

// Raw body required for Shopify HMAC-SHA256 webhook verification
app.use('/api/webhooks', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '2mb' }));

// CORS for separated dev origins
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('Access-Control-Expose-Headers', 'X-Shopify-Retry-Invalid-Session-Request');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// CSP frame-ancestors for Shopify Admin embedding
app.use((req, res, next) => {
  const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
  if (shop && isValidShopDomain(shop)) {
    res.setHeader(
      'Content-Security-Policy',
      `frame-ancestors https://${shop} https://admin.shopify.com;`,
    );
  } else {
    res.setHeader('Content-Security-Policy', 'frame-ancestors https://admin.shopify.com;');
  }
  next();
});

function resolveHost(req: express.Request): string {
  const configured = process.env.HOST?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const host = req.get('host');
  return host ? `${req.protocol}://${host}` : `http://localhost:${PORT}`;
}

function isAuthorizedCron(headerValue: string | undefined): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || !headerValue) return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(headerValue).digest();
  return crypto.timingSafeEqual(a, b);
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    work,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface RequestAuth {
  shop: string;
  plan: PlanKey;
  mode: 'live' | 'demo';
  sessionToken?: string;
}

/**
 * Fail-closed production auth:
 * - If NODE_ENV === 'production' and SHOPIFY_API_KEY/SHOPIFY_API_SECRET are missing -> 503.
 * - If credentials are configured, require valid Shopify App Bridge session JWT + per-shop Token Exchange lock.
 * - Outside production with no credentials, permit local demo-sandbox mode.
 */
async function authenticateRequest(
  req: express.Request,
  res: express.Response,
): Promise<RequestAuth | null> {
  const apiKey = process.env.SHOPIFY_API_KEY?.trim() ?? '';
  const apiSecret = process.env.SHOPIFY_API_SECRET?.trim() ?? '';
  const isProd = process.env.NODE_ENV === 'production';

  if (!apiKey || !apiSecret) {
    if (isProd) {
      res.status(503).json({
        error: 'Service unavailable: SHOPIFY_API_KEY and SHOPIFY_API_SECRET must be configured in production.',
      });
      return null;
    }
    return { shop: DEMO_SHOP, plan: 'multimarket', mode: 'demo' };
  }

  const authHeader = req.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = verifySessionToken(bearer, apiKey, apiSecret);
  if (!verified) {
    res.setHeader('X-Shopify-Retry-Invalid-Session-Request', '1');
    res.status(401).json({ error: 'Invalid or missing Shopify session token.' });
    return null;
  }

  await ensureShopSessionViaTokenExchange(store, verified.shop, bearer);
  const session = await store.getShop(verified.shop);
  return {
    shop: verified.shop,
    plan: normalizePlan(session?.plan),
    mode: 'live',
    sessionToken: bearer,
  };
}

function errorStatus(err: unknown): number {
  return err instanceof PlanLimitError ? err.statusCode : 500;
}

// ── Health & Privacy ──────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'inkbevel-margin',
    storage: store.backend,
    time: new Date().toISOString(),
  });
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Inkbevel Margin — Privacy Policy</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #faf8f4; color: #102019; line-height: 1.65; }
    main { max-width: 720px; margin: 40px auto; padding: 32px; background: #ffffff; border: 1px solid #e3ddd0; border-radius: 12px; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    h2 { margin: 24px 0 8px; font-size: 16px; }
    p, li { font-size: 14px; color: #44554d; }
    a { color: #114232; }
  </style>
</head>
<body>
  <main>
    <h1>Inkbevel Margin — Privacy Policy</h1>
    <p>Effective date: 2026-01-01 · <a href="https://inkbevel.com">inkbevel.com</a> · Support: <a href="mailto:support@inkbevel.com">support@inkbevel.com</a></p>
    <p>Inkbevel Margin calculates landed costs, tariff and FX margin risk, EU Omnibus 30-day lowest-price compliance, and safe repricing updates for Shopify merchants.</p>
    <h2>Data Stored</h2>
    <ul>
      <li>Shopify store domain (<code>*.myshopify.com</code>) and encrypted store access credentials.</li>
      <li>Merchant-configured landed-cost rules, rolling 30-day lowest product prices, and pre-change rollback snapshots (paid plans only; Free Audit stores zero catalog snapshots).</li>
    </ul>
    <h2>Customer Personal Data</h2>
    <p>Inkbevel Margin does <strong>not</strong> collect, read, or store Shopify customer personal data. The standalone Free CSV Margin Risk Audit runs 100% locally in your browser with zero file upload.</p>
    <h2>Retention &amp; Deletion</h2>
    <p>Rollback snapshots expire automatically per plan retention window (30–90 days on paid plans), and 30-day price history expires automatically after 30 days. All store data is deleted immediately when the app is uninstalled or upon store erasure request.</p>
  </main>
</body>
</html>`);
});

// ── OAuth fallback (legacy installs) ──────────────────────────────────────────

app.get('/api/auth', (req, res) => {
  const apiKey = process.env.SHOPIFY_API_KEY?.trim() ?? '';
  const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
  if (!apiKey) {
    res.status(503).send('SHOPIFY_API_KEY is not configured.');
    return;
  }
  if (!isValidShopDomain(shop)) {
    res.status(400).send('Invalid shop domain.');
    return;
  }
  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${resolveHost(req)}/api/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${encodeURIComponent(apiKey)}&scope=${encodeURIComponent(SCOPES)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
  res.redirect(url);
});

app.get('/api/auth/callback', async (req, res) => {
  try {
    const apiSecret = process.env.SHOPIFY_API_SECRET?.trim() ?? '';
    const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!apiSecret || !isValidShopDomain(shop) || !code) {
      res.status(400).send('Missing OAuth callback parameters.');
      return;
    }
    if (!verifyQueryHmac(req.query as Record<string, string | string[] | undefined>, apiSecret)) {
      res.status(401).send('Invalid OAuth HMAC.');
      return;
    }
    const token = await exchangeAccessToken(shop, code);
    const plan = await fetchActiveSubscriptionPlan(shop, token.accessToken).catch(() => 'free' as PlanKey);
    await store.upsertShop({
      shop,
      accessToken: token.accessToken,
      scope: token.scope,
      refreshToken: token.refreshToken,
      tokenExpiresAt: token.tokenExpiresAt,
      refreshTokenExpiresAt: token.refreshTokenExpiresAt,
      plan,
      subscriptionId: null,
      updatedAt: new Date().toISOString(),
    });
    res.redirect(`/?shop=${encodeURIComponent(shop)}`);
  } catch (err) {
    res.status(500).send(err instanceof Error ? err.message : 'OAuth callback failed');
  }
});

// ── Shopify Webhooks (HMAC raw body + bounded sync before 200 for cpu_idle=true) ─

function registerWebhook(
  routePath: string,
  handler: (shop: string, payload: Record<string, unknown>) => Promise<void>,
): void {
  app.post(routePath, async (req, res) => {
    const secret = process.env.SHOPIFY_API_SECRET?.trim() ?? '';
    const hmac = req.get('X-Shopify-Hmac-Sha256');
    const shop = (req.get('X-Shopify-Shop-Domain') ?? '').toLowerCase();
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');

    if (!secret || !verifyWebhookHmac(rawBody, hmac, secret)) {
      res.status(401).json({ error: 'Invalid webhook HMAC' });
      return;
    }

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody.toString('utf8') || '{}') as Record<string, unknown>;
    } catch {
      payload = {};
    }

    try {
      await withTimeout(handler(shop, payload), WEBHOOK_WORK_TIMEOUT_MS);
    } catch (err) {
      console.error(`[webhook ${routePath}] error for ${shop}:`, err);
    }
    res.status(200).json({ ok: true });
  });
}

registerWebhook('/api/webhooks/uninstalled', async (shop) => {
  if (shop) await store.deleteShopData(shop);
});

registerWebhook('/api/webhooks/shop-redact', async (shop) => {
  if (shop) await store.deleteShopData(shop);
});

registerWebhook('/api/webhooks/customers-data-request', async () => {
  // No customer PII is stored by Inkbevel Margin.
});

registerWebhook('/api/webhooks/customers-redact', async () => {
  // No customer PII is stored by Inkbevel Margin.
});

registerWebhook('/api/webhooks/products-create', async (shop) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session || normalizePlan(session.plan) === 'free') return;
  await evaluateCatalogForShop(store, shop, {}, undefined, session.plan);
});

registerWebhook('/api/webhooks/products-update', async (shop) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session || normalizePlan(session.plan) === 'free') return;
  await evaluateCatalogForShop(store, shop, {}, undefined, session.plan);
});

registerWebhook('/api/webhooks/app-subscriptions-update', async (shop) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session) return;
  const token = await getValidAccessToken(store, shop);
  const plan = await fetchActiveSubscriptionPlan(shop, token);
  await store.upsertShop({ ...session, plan, updatedAt: new Date().toISOString() });
});

// ── Authenticated Merchant APIs ───────────────────────────────────────────────

app.get('/api/session', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    res.json({
      shop: auth.shop,
      mode: auth.mode,
      plan: auth.plan,
      limits: PLAN_LIMITS[auth.plan],
    });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Session error' });
  }
});

app.get('/api/fx', async (req, res) => {
  const base = typeof req.query.base === 'string' ? req.query.base : 'USD';
  const fx = await getFxRates(base);
  res.json(fx);
});

app.get('/api/catalog/audit', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const shock = {
      costChangePct: Number(req.query.costChangePct ?? 0) || 0,
      extraDutyPct: Number(req.query.extraDutyPct ?? 0) || 0,
      fxShockPct: Number(req.query.fxShockPct ?? 0) || 0,
      extraFreightFixed: Number(req.query.extraFreightFixed ?? 0) || 0,
      fxBufferPct: Number(req.query.fxBufferPct ?? 0) || 0,
    };
    const result = await evaluateCatalogForShop(
      store,
      auth.shop,
      shock,
      auth.sessionToken,
      auth.plan,
    );
    res.json({
      ...result,
      shop: auth.shop,
      plan: auth.plan,
      limits: PLAN_LIMITS[auth.plan],
    });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Audit failed' });
  }
});

app.get('/api/rules', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    res.json({ rules: await store.listRules(auth.shop) });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Failed to list rules' });
  }
});

app.post('/api/rules', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const body = req.body as Partial<CostRule>;
    const existing = await store.listRules(auth.shop);
    const limits = PLAN_LIMITS[auth.plan];
    const isUpdate = Boolean(body.id && existing.some((r) => r.id === body.id));
    if (!isUpdate && existing.length >= limits.maxRules) {
      throw new PlanLimitError(
        `Your ${limits.name} plan allows up to ${limits.maxRules} landed-cost rules.`,
        'RULE_LIMIT',
      );
    }
    if (body.autoApply && !limits.allowAutoReprice) {
      throw new PlanLimitError(
        'Auto-repricing rules require Automation ($79/mo) or Multi-Market ($129/mo).',
        'AUTO_REPRICE_UPGRADE',
      );
    }

    const rule: CostRule = {
      id: body.id || `rule_${crypto.randomUUID().slice(0, 8)}`,
      shop: auth.shop,
      name: String(body.name || 'Untitled Landed Cost Rule').slice(0, 120),
      scopeType: body.scopeType ?? 'all',
      scopeValue: String(body.scopeValue ?? '').slice(0, 120),
      supplierCurrency: String(body.supplierCurrency || 'USD').toUpperCase().slice(0, 3),
      fxRateOverride:
        typeof body.fxRateOverride === 'number' && body.fxRateOverride > 0
          ? body.fxRateOverride
          : null,
      fxBufferPct: Math.max(0, Number(body.fxBufferPct) || 0),
      dutyPct: Math.max(0, Number(body.dutyPct) || 0),
      freightFixed: Number(body.freightFixed) || 0,
      freightPct: Number(body.freightPct) || 0,
      paymentFeePct: typeof body.paymentFeePct === 'number' ? body.paymentFeePct : 2.9,
      paymentFeeFixed: typeof body.paymentFeeFixed === 'number' ? body.paymentFeeFixed : 0.3,
      targetMarginFloorPct:
        typeof body.targetMarginFloorPct === 'number' ? body.targetMarginFloorPct : 35,
      rounding: body.rounding ?? '.99',
      autoApply: Boolean(body.autoApply),
      enabled: body.enabled !== false,
      updatedAt: new Date().toISOString(),
    };
    await store.upsertRule(rule);
    res.json({ rule, rules: await store.listRules(auth.shop) });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Failed to save rule' });
  }
});

app.delete('/api/rules/:id', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    await store.deleteRule(auth.shop, req.params.id);
    res.json({ rules: await store.listRules(auth.shop) });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Failed to delete rule' });
  }
});

app.post('/api/supplier-csv/preview', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const diff = await previewSupplierCsvDiff(store, auth.shop, csvText, auth.sessionToken);
    res.json(diff);
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'CSV preview failed' });
  }
});

app.post('/api/reprice/apply', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const body = req.body as {
      label?: string;
      source?: 'manual' | 'supplier_csv' | 'auto_rule';
      updateUnitCost?: boolean;
      proposals?: RepriceProposalItem[];
    };
    const job = await applyRepriceJob({
      store,
      shop: auth.shop,
      plan: auth.plan,
      label: String(body.label || 'Safe Margin Reprice').slice(0, 120),
      source: body.source ?? 'manual',
      proposals: Array.isArray(body.proposals) ? body.proposals : [],
      updateUnitCost: Boolean(body.updateUnitCost),
      sessionToken: auth.sessionToken,
    });
    res.json({ job });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Reprice apply failed' });
  }
});

app.get('/api/jobs', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    res.json({ jobs: await store.listJobs(auth.shop) });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Failed to list jobs' });
  }
});

app.post('/api/jobs/:id/revert', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const job = await revertRepriceJob({
      store,
      shop: auth.shop,
      plan: auth.plan,
      jobId: req.params.id,
      sessionToken: auth.sessionToken,
    });
    res.json({ job });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Rollback failed' });
  }
});

app.get('/api/billing/plans', (_req, res) => {
  res.json({ plans: Object.values(PLAN_LIMITS) });
});

app.post('/api/billing/subscribe', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    const tier = req.body?.tier as BillingTier;
    const interval = (req.body?.interval as BillingInterval) || 'EVERY_30_DAYS';
    if (!['shield', 'automation', 'multimarket'].includes(tier)) {
      res.status(400).json({ error: 'Invalid billing tier.' });
      return;
    }
    if (auth.mode === 'demo') {
      res.json({
        demo: true,
        plan: tier,
        confirmationUrl: null,
        message: `Switched demo sandbox to ${PLAN_LIMITS[tier].name}.`,
      });
      return;
    }
    const token = await getValidAccessToken(store, auth.shop, auth.sessionToken);
    const returnUrl = `${resolveHost(req)}/?shop=${encodeURIComponent(auth.shop)}&billing=confirmed`;
    const isTest = process.env.SHOPIFY_BILLING_TEST !== 'false';
    const sub = await createShopifySubscription(auth.shop, token, tier, interval, returnUrl, isTest);
    res.json(sub);
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Billing failed' });
  }
});

// ── External Cloud Scheduler Tick (isolated per-store) ────────────────────────

app.post('/api/cron/tick', async (req, res) => {
  if (!isAuthorizedCron(req.get('X-Cron-Secret'))) {
    res.status(401).json({ error: 'Unauthorized cron caller' });
    return;
  }
  const result = await runSchedulerTick(store);
  res.json({ ok: true, ...result });
});

// ── Serve Built Embedded Web App (if present) ─────────────────────────────────

const webDistDir = path.resolve(import.meta.dirname, '../../web/dist');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir, { index: false }));
  app.get('*', (_req, res) => {
    const indexPath = path.join(webDistDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      res.status(404).send('Web bundle not found.');
      return;
    }
    const apiKey = process.env.SHOPIFY_API_KEY?.trim() ?? '';
    let html = fs.readFileSync(indexPath, 'utf8');
    if (apiKey) {
      html = html.replace(
        '</head>',
        `  <meta name="shopify-api-key" content="${escapeHtmlAttr(apiKey)}" />\n  </head>`,
      );
    }
    res.type('html').send(html);
  });
}

app.listen(PORT, () => {
  console.log(`Inkbevel Margin server listening on :${PORT} (storage=${store.backend})`);
});
