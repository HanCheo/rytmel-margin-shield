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
import { defaultPaymentFeeFixed } from './landedCost.js';
import {
  createShopifySubscription,
  ensureShopSessionViaTokenExchange,
  exchangeAccessToken,
  fetchActiveSubscription,
  fetchShopMeta,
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
  'read_products,write_products,read_inventory,write_inventory';
const OAUTH_STATE_COOKIE = 'inkbevel_oauth_state';

const store = createStore();
await store.init();

const app = express();
app.set('trust proxy', 1);

// Raw body required for Shopify HMAC-SHA256 webhook verification
app.use('/api/webhooks', express.raw({ type: 'application/json', limit: '2mb' }));
app.use(express.json({ limit: '2mb' }));

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  const configuredOrigins = [
    process.env.HOST,
    process.env.SHOPIFY_APP_URL,
    ...(process.env.ALLOWED_ORIGINS?.split(',') ?? []),
  ]
    .map((v) => v?.trim().replace(/\/$/, ''))
    .filter((v): v is string => Boolean(v));
  if (configuredOrigins.includes(origin)) return true;
  if (origin === 'https://admin.shopify.com') return true;
  if (/^https:\/\/[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(origin)) return true;
  if (
    process.env.NODE_ENV !== 'production' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  ) {
    return true;
  }
  return false;
}

// Strict origin allowlist CORS
app.use((req, res, next) => {
  const origin = req.get('origin');
  res.setHeader('Vary', 'Origin');
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    res.setHeader('Access-Control-Expose-Headers', 'X-Shopify-Retry-Invalid-Session-Request');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Hardened CSP + Shopify Admin frame-ancestors
app.use((req, res, next) => {
  const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
  const frameAncestors =
    shop && isValidShopDomain(shop)
      ? `https://${shop} https://admin.shopify.com`
      : 'https://admin.shopify.com';
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' https://cdn.shopify.com",
      "style-src 'self' 'unsafe-inline' https://cdn.shopify.com",
      "font-src 'self' https://cdn.shopify.com data:",
      "img-src 'self' data: https:",
      "connect-src 'self' https://api.frankfurter.dev https://*.myshopify.com https://cdn.shopify.com",
      `frame-ancestors ${frameAncestors}`,
    ].join('; ') + ';',
  );
  next();
});

function resolveHost(req: express.Request): string {
  const configured = process.env.HOST?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const host = req.get('host');
  return host ? `${req.protocol}://${host}` : `http://localhost:${PORT}`;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function signOAuthState(state: string, shop: string, expMs: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${state}:${shop.toLowerCase()}:${expMs}`)
    .digest('hex');
}

function verifyOAuthState(
  queryState: string,
  shop: string,
  cookieValue: string | undefined,
  secret: string,
): boolean {
  if (!queryState || !shop || !cookieValue || !secret) return false;
  const parts = cookieValue.split('.');
  if (parts.length !== 3) return false;
  const [cookieState, expRaw, cookieSig] = parts;
  const expMs = Number(expRaw);
  if (!cookieState || !cookieSig || !Number.isFinite(expMs) || expMs < Date.now()) return false;
  const expectedSig = signOAuthState(cookieState, shop, expMs, secret);
  const a = Buffer.from(queryState, 'utf8');
  const b = Buffer.from(cookieState, 'utf8');
  const sigA = Buffer.from(cookieSig, 'utf8');
  const sigB = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || sigA.length !== sigB.length) return false;
  return crypto.timingSafeEqual(a, b) && crypto.timingSafeEqual(sigA, sigB);
}

async function isAuthorizedGoogleOidc(req: express.Request): Promise<boolean> {
  const expectedEmail = process.env.CRON_SERVICE_ACCOUNT_EMAIL?.trim().toLowerCase();
  const expectedAud = process.env.CLOUD_RUN_SERVICE_URL?.trim().replace(/\/$/, '');
  if (!expectedEmail || !expectedAud) return false;

  const authHeader = req.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return false;

  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(5_000) },
    );
    if (!res.ok) return false;
    const payload = (await res.json()) as {
      aud?: string;
      email?: string;
      email_verified?: string | boolean;
      iss?: string;
      exp?: string;
    };
    const validIssuer =
      payload.iss === 'https://accounts.google.com' || payload.iss === 'accounts.google.com';
    const expSec = Number(payload.exp);
    if (!validIssuer || !Number.isFinite(expSec) || expSec * 1000 <= Date.now()) {
      return false;
    }
    const tokenAud = (payload.aud ?? '').replace(/\/$/, '');
    if (!tokenAud || (tokenAud !== expectedAud && !tokenAud.startsWith(`${expectedAud}/`))) {
      return false;
    }
    const verified = payload.email_verified === true || payload.email_verified === 'true';
    return verified && payload.email?.toLowerCase() === expectedEmail;
  } catch {
    return false;
  }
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
      <li><strong>Standalone Browser CSV Audit</strong>: 100% local in your browser with zero server storage and zero file uploads.</li>
      <li><strong>Installed Shopify Free Preview</strong>: Stores your Shopify store domain (<code>*.myshopify.com</code>), AES-256-GCM encrypted access credentials, and up to 3 landed-cost rules; stores zero catalog data, zero 30-day price history, and zero rollback snapshots.</li>
      <li><strong>Paid Plans (Shield, Automation, Multi-Market)</strong>: Stores landed-cost rules, rolling 30-day lowest product prices (EU Omnibus compliance), and pre-change rollback snapshots.</li>
    </ul>
    <h2>Customer Personal Data</h2>
    <p>Inkbevel Margin does <strong>not</strong> collect, read, or store Shopify customer personal data.</p>
    <h2>Retention &amp; Deletion</h2>
    <p>Rollback snapshots expire automatically per plan retention window (30–90 days on paid plans), and 30-day price history expires automatically after a 31-day automatic TTL (covering the rolling 30-day EU Omnibus window). All store data is deleted immediately when the app is uninstalled or upon store erasure request.</p>
  </main>
</body>
</html>`);
});

// ── OAuth fallback (legacy installs) ──────────────────────────────────────────

app.get('/api/auth', (req, res) => {
  const apiKey = process.env.SHOPIFY_API_KEY?.trim() ?? '';
  const apiSecret = process.env.SHOPIFY_API_SECRET?.trim() ?? '';
  const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
  if (!apiKey || !apiSecret) {
    res.status(503).send('SHOPIFY_API_KEY and SHOPIFY_API_SECRET must be configured.');
    return;
  }
  if (!isValidShopDomain(shop)) {
    res.status(400).send('Invalid shop domain.');
    return;
  }
  const state = crypto.randomBytes(24).toString('hex');
  const expMs = Date.now() + OAUTH_STATE_TTL_MS;
  const sig = signOAuthState(state, shop, expMs, apiSecret);
  const isSecure = req.secure || process.env.NODE_ENV === 'production';
  const cookieAttrs = [
    `${OAUTH_STATE_COOKIE}=${encodeURIComponent(`${state}.${expMs}.${sig}`)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/auth/callback',
    'Max-Age=600',
    ...(isSecure ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
  const redirectUri = `${resolveHost(req)}/api/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${encodeURIComponent(apiKey)}&scope=${encodeURIComponent(SCOPES)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
  res.redirect(url);
});

app.get('/api/auth/callback', async (req, res) => {
  const isSecure = req.secure || process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    [
      `${OAUTH_STATE_COOKIE}=`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/api/auth/callback',
      'Max-Age=0',
      ...(isSecure ? ['Secure'] : []),
    ].join('; '),
  );
  try {
    const apiSecret = process.env.SHOPIFY_API_SECRET?.trim() ?? '';
    const shop = typeof req.query.shop === 'string' ? req.query.shop.toLowerCase() : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    if (!apiSecret || !isValidShopDomain(shop) || !code) {
      res.status(400).send('Missing OAuth callback parameters.');
      return;
    }
    const cookies = parseCookies(req.get('cookie'));
    if (!verifyOAuthState(state, shop, cookies[OAUTH_STATE_COOKIE], apiSecret)) {
      res.status(403).send('Invalid or expired OAuth state.');
      return;
    }
    if (!verifyQueryHmac(req.query as Record<string, string | string[] | undefined>, apiSecret)) {
      res.status(401).send('Invalid OAuth HMAC.');
      return;
    }
    const token = await exchangeAccessToken(shop, code);
    const [activeSub, shopMeta] = await Promise.all([
      fetchActiveSubscription(shop, token.accessToken).catch(() => ({
        plan: 'free' as PlanKey,
        subscriptionId: null,
      })),
      fetchShopMeta(shop, token.accessToken).catch(() => ({
        currencyCode: 'USD',
        partnerDevelopment: false,
      })),
    ]);
    await store.upsertShop({
      shop,
      accessToken: token.accessToken,
      scope: token.scope,
      refreshToken: token.refreshToken,
      tokenExpiresAt: token.tokenExpiresAt,
      refreshTokenExpiresAt: token.refreshTokenExpiresAt,
      plan: activeSub.plan,
      subscriptionId: activeSub.subscriptionId,
      currencyCode: shopMeta.currencyCode,
      updatedAt: new Date().toISOString(),
    });
    res.redirect(`/?shop=${encodeURIComponent(shop)}`);
  } catch (err) {
    res.status(500).send(err instanceof Error ? err.message : 'OAuth callback failed');
  }
});

// ── Shopify Webhooks (HMAC raw body + truthful status so Shopify retries failures) ─

function extractWebhookVariantPrices(
  payload: Record<string, unknown>,
): Array<{ variantId: string; price: number }> {
  const rawVariants = Array.isArray(payload.variants) ? payload.variants : [];
  const entries: Array<{ variantId: string; price: number }> = [];
  for (const item of rawVariants) {
    if (!item || typeof item !== 'object') continue;
    const v = item as { id?: string | number; admin_graphql_api_id?: string; price?: string | number };
    const price = Number(v.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    const variantId =
      typeof v.admin_graphql_api_id === 'string' && v.admin_graphql_api_id.startsWith('gid://')
        ? v.admin_graphql_api_id
        : v.id !== undefined && v.id !== null
          ? `gid://shopify/ProductVariant/${String(v.id)}`
          : '';
    if (variantId) entries.push({ variantId, price });
  }
  return entries;
}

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
      await handler(shop, payload);
      res.status(200).json({ ok: true });
    } catch (err) {
      console.error(`[webhook ${routePath}] error for ${shop}:`, err);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  });
}

async function deleteShopDataWithinWebhookWindow(shop: string): Promise<void> {
  if (!shop) return;
  const deletion = store.deleteShopData(shop).catch((err) => {
    console.error(`[webhook] Background deleteShopData failed for ${shop}:`, err);
  });
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, 3_500);
  });
  await Promise.race([
    deletion.finally(() => {
      clearTimeout(timer);
    }),
    timeoutPromise,
  ]);
}

registerWebhook('/api/webhooks/uninstalled', async (shop) => {
  await deleteShopDataWithinWebhookWindow(shop);
});

registerWebhook('/api/webhooks/shop-redact', async (shop) => {
  await deleteShopDataWithinWebhookWindow(shop);
});

registerWebhook('/api/webhooks/customers-data-request', async () => {
  // No customer PII is stored by Inkbevel Margin.
});

registerWebhook('/api/webhooks/customers-redact', async () => {
  // No customer PII is stored by Inkbevel Margin.
});

registerWebhook('/api/webhooks/products-create', async (shop, payload) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session || normalizePlan(session.plan) === 'free') return;
  const entries = extractWebhookVariantPrices(payload);
  if (entries.length > 0) {
    await store.recordVariantPrices(shop, entries, session.plan);
  }
});

registerWebhook('/api/webhooks/products-update', async (shop, payload) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session || normalizePlan(session.plan) === 'free') return;
  const entries = extractWebhookVariantPrices(payload);
  if (entries.length > 0) {
    await store.recordVariantPrices(shop, entries, session.plan);
  }
});

registerWebhook('/api/webhooks/app-subscriptions-update', async (shop) => {
  if (!shop) return;
  const session = await store.getShop(shop);
  if (!session) return;
  const token = await getValidAccessToken(store, shop);
  const activeSub = await fetchActiveSubscription(shop, token);
  await store.upsertShop({
    ...session,
    plan: activeSub.plan,
    subscriptionId: activeSub.subscriptionId,
    updatedAt: new Date().toISOString(),
  });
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
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new PlanLimitError('Request body must be a JSON object.', 'INVALID_RULE', 400);
    }
    const body = req.body as Partial<CostRule>;
    const existing = await store.listRules(auth.shop);
    const limits = PLAN_LIMITS[auth.plan];
    const requestedId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null;
    const isUpdate = Boolean(requestedId && existing.some((r) => r.id === requestedId));
    if (requestedId && !isUpdate) {
      throw new PlanLimitError('Forbidden rule access.', 'FORBIDDEN', 403);
    }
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

    const allowedScopes: Record<string, true> = {
      all: true,
      vendor: true,
      productType: true,
      tag: true,
    };
    const allowedRoundings: Record<string, true> = {
      '.99': true,
      '.95': true,
      '.00': true,
      none: true,
    };
    const scopeType = body.scopeType ?? 'all';
    if (!allowedScopes[scopeType]) {
      throw new PlanLimitError('Invalid scopeType.', 'INVALID_RULE', 400);
    }
    const trimmedScopeValue =
      scopeType === 'all' ? '' : String(body.scopeValue ?? '').trim().slice(0, 120);
    if (scopeType !== 'all' && !trimmedScopeValue) {
      throw new PlanLimitError(
        `scopeValue is required when scopeType is '${scopeType}'.`,
        'INVALID_RULE',
        400,
      );
    }
    const rounding = body.rounding ?? '.99';
    if (!allowedRoundings[rounding]) {
      throw new PlanLimitError('Invalid rounding mode.', 'INVALID_RULE', 400);
    }
    const supplierCurrency = String(body.supplierCurrency || 'USD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(supplierCurrency)) {
      throw new PlanLimitError('Invalid 3-letter supplierCurrency.', 'INVALID_RULE', 400);
    }

    const session = auth.mode === 'live' ? await store.getShop(auth.shop) : null;
    const shopCurrency = session?.currencyCode || 'USD';

    const parseBoundNum = (
      raw: unknown,
      fallback: number,
      field: string,
      min: number,
      max: number,
    ): number => {
      if (raw === undefined || raw === null || raw === '') return fallback;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < min || n > max) {
        throw new PlanLimitError(
          `Invalid ${field}: must be a finite number between ${min} and ${max}.`,
          'INVALID_RULE',
          400,
        );
      }
      return n;
    };

    let fxRateOverride: number | null = null;
    if (body.fxRateOverride !== undefined && body.fxRateOverride !== null && (body.fxRateOverride as unknown) !== '') {
      const ov = Number(body.fxRateOverride);
      if (!Number.isFinite(ov) || ov <= 0) {
        throw new PlanLimitError('Invalid fxRateOverride: must be a positive number.', 'INVALID_RULE', 400);
      }
      fxRateOverride = ov;
    }

    const fxBufferPct = parseBoundNum(body.fxBufferPct, 0, 'fxBufferPct', 0, 50);
    const dutyPct = parseBoundNum(body.dutyPct, 0, 'dutyPct', 0, 300);
    const freightFixed = parseBoundNum(body.freightFixed, 0, 'freightFixed', 0, 1_000_000);
    const freightPct = parseBoundNum(body.freightPct, 0, 'freightPct', 0, 200);
    const paymentFeePct = parseBoundNum(body.paymentFeePct, 2.9, 'paymentFeePct', 0, 98.9);
    const paymentFeeFixed = parseBoundNum(
      body.paymentFeeFixed,
      defaultPaymentFeeFixed(shopCurrency),
      'paymentFeeFixed',
      0,
      1_000_000,
    );
    const targetMarginFloorPct = parseBoundNum(
      body.targetMarginFloorPct,
      35,
      'targetMarginFloorPct',
      0,
      95,
    );
    if (paymentFeePct + targetMarginFloorPct >= 99) {
      throw new PlanLimitError(
        'Payment fee % + target margin floor % must be less than 99%.',
        'INVALID_RULE',
        400,
      );
    }

    const rule: CostRule = {
      id: requestedId ?? `rule_${crypto.randomUUID()}`,
      shop: auth.shop,
      name: String(body.name || 'Untitled Landed Cost Rule').slice(0, 120),
      scopeType,
      scopeValue: trimmedScopeValue,
      supplierCurrency,
      fxRateOverride,
      fxBufferPct,
      dutyPct,
      freightFixed,
      freightPct,
      paymentFeePct,
      paymentFeeFixed,
      targetMarginFloorPct,
      rounding,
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
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    const tier = req.body.tier as BillingTier;
    const rawInterval = req.body.interval;
    const interval = (
      rawInterval === undefined || rawInterval === null || rawInterval === ''
        ? 'EVERY_30_DAYS'
        : rawInterval
    ) as BillingInterval;
    if (!['shield', 'automation', 'multimarket'].includes(tier)) {
      res.status(400).json({ error: 'Invalid billing tier.' });
      return;
    }
    if (!['EVERY_30_DAYS', 'ANNUAL'].includes(interval)) {
      res.status(400).json({ error: 'Invalid billing interval.' });
      return;
    }
    if (auth.mode === 'demo') {
      res.json({
        demo: true,
        plan: tier,
        interval,
        confirmationUrl: null,
      });
      return;
    }
    const token = await getValidAccessToken(store, auth.shop, auth.sessionToken);
    const billingTestEnv = process.env.SHOPIFY_BILLING_TEST;
    let shopMeta: { currencyCode: string; partnerDevelopment: boolean };
    try {
      shopMeta = await fetchShopMeta(auth.shop, token);
    } catch (metaErr) {
      if (billingTestEnv === 'false') {
        console.error(`[billing] fetchShopMeta failed in live billing mode for ${auth.shop}:`, metaErr);
        res.status(503).json({
          error: 'Unable to verify store billing mode with Shopify. Please retry shortly.',
        });
        return;
      }
      shopMeta = { currencyCode: 'USD', partnerDevelopment: false };
    }
    const apiKey = process.env.SHOPIFY_API_KEY?.trim() ?? '';
    const shopHandle = auth.shop.replace(/\.myshopify\.com$/i, '');
    const returnUrl = apiKey
      ? `https://admin.shopify.com/store/${encodeURIComponent(shopHandle)}/apps/${encodeURIComponent(apiKey)}?billing=confirmed`
      : `${resolveHost(req)}/?shop=${encodeURIComponent(auth.shop)}&billing=confirmed`;
    const isTest = process.env.SHOPIFY_BILLING_TEST !== 'false' || shopMeta.partnerDevelopment;
    const sub = await createShopifySubscription(auth.shop, token, tier, interval, returnUrl, isTest);
    res.json(sub);
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Billing failed' });
  }
});

app.post('/api/billing/sync', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;
    if (auth.mode === 'demo') {
      res.json({ plan: auth.plan, subscriptionId: null, limits: PLAN_LIMITS[auth.plan] });
      return;
    }
    const session = await store.getShop(auth.shop);
    if (!session) {
      res.status(404).json({ error: 'Shop session not found.' });
      return;
    }
    const token = await getValidAccessToken(store, auth.shop, auth.sessionToken);
    const activeSub = await fetchActiveSubscription(auth.shop, token);
    await store.upsertShop({
      ...session,
      plan: activeSub.plan,
      subscriptionId: activeSub.subscriptionId,
      updatedAt: new Date().toISOString(),
    });
    res.json({
      plan: activeSub.plan,
      subscriptionId: activeSub.subscriptionId,
      limits: PLAN_LIMITS[activeSub.plan],
    });
  } catch (err) {
    res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : 'Billing sync failed' });
  }
});

// ── External Cloud Scheduler Tick (isolated per-store) ────────────────────────

app.post('/api/cron/tick', async (req, res) => {
  if (!(await isAuthorizedGoogleOidc(req))) {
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
      const embeddedHeadTags = [
        `<meta name="shopify-api-key" content="${escapeHtmlAttr(apiKey)}" />`,
        `<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>`,
      ].join('\n    ');
      const polarisTag = '<script src="https://cdn.shopify.com/shopifycloud/polaris-2.js"></script>';
      if (html.includes(polarisTag)) {
        html = html.replace(polarisTag, `${embeddedHeadTags}\n    ${polarisTag}`);
      } else {
        html = html.replace('</head>', `    ${embeddedHeadTags}\n  </head>`);
      }
    }
    res.type('html').send(html);
  });
}

app.listen(PORT, () => {
  console.log(`Inkbevel Margin server listening on :${PORT} (storage=${store.backend})`);
});
