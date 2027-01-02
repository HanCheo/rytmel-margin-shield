import crypto from 'node:crypto';
import { currencyDecimals } from './landedCost.js';
import { PLAN_LIMITS, type Store } from './store.js';
import type { BillingInterval, BillingTier, CatalogVariant, PlanKey } from './types.js';

export const SHOPIFY_API_VERSION = '2026-01';
const TOKEN_REFRESH_BUFFER_MS = 60_000;
const CLOCK_SKEW_SECONDS = 5;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const INVENTORY_UPDATE_CONCURRENCY = 4;

export function isValidShopDomain(shop: string): boolean {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(shop);
}

export function verifyQueryHmac(
  query: Record<string, string | string[] | undefined>,
  secret: string,
): boolean {
  const hmac = typeof query.hmac === 'string' ? query.hmac : '';
  if (!hmac || !secret) return false;
  const message = Object.keys(query)
    .filter((k) => k !== 'hmac' && k !== 'signature')
    .sort()
    .map((k) => {
      const val = query[k];
      return `${k}=${Array.isArray(val) ? val.join(',') : (val ?? '')}`;
    })
    .join('&');
  const digest = crypto.createHmac('sha256', secret).update(message).digest('hex');
  const a = Buffer.from(digest, 'utf8');
  const b = Buffer.from(hmac, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyWebhookHmac(
  rawBody: Buffer,
  hmacHeader: string | undefined,
  secret: string,
): boolean {
  if (!hmacHeader || !secret) return false;
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('base64');
  const a = Buffer.from(digest, 'utf8');
  const b = Buffer.from(hmacHeader, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface SessionTokenPayload {
  shop: string;
  sub: string;
  dest: string;
  exp: number;
}

export function verifySessionToken(
  token: string,
  apiKey: string,
  apiSecret: string,
): SessionTokenPayload | null {
  if (!token || !apiKey || !apiSecret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (
    !BASE64URL_RE.test(headerB64) ||
    !BASE64URL_RE.test(payloadB64) ||
    !BASE64URL_RE.test(sigB64)
  ) {
    return null;
  }

  let header: { alg?: unknown };
  let payload: {
    aud?: unknown;
    exp?: unknown;
    nbf?: unknown;
    dest?: unknown;
    iss?: unknown;
    sub?: unknown;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg?: unknown };
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    return null;
  }

  if (header.alg !== 'HS256') return null;
  const expectedSig = crypto
    .createHmac('sha256', apiSecret)
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  const providedSig = Buffer.from(sigB64, 'base64url');
  if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(expectedSig, providedSig)) {
    return null;
  }

  if (payload.aud !== apiKey) return null;
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec > payload.exp + CLOCK_SKEW_SECONDS) return null;
  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf)) return null;
    if (nowSec + CLOCK_SKEW_SECONDS < payload.nbf) return null;
  }

  const dest = typeof payload.dest === 'string' ? payload.dest : '';
  const match = /^https:\/\/([a-z0-9][a-z0-9-]*\.myshopify\.com)$/i.exec(dest);
  if (!match || !isValidShopDomain(match[1])) return null;
  if (typeof payload.iss !== 'string' || !payload.iss.startsWith(`${dest}/admin`)) return null;

  return {
    shop: match[1].toLowerCase(),
    sub: typeof payload.sub === 'string' ? payload.sub : '',
    dest,
    exp: payload.exp,
  };
}

export interface OfflineTokenResult {
  accessToken: string;
  scope: string;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
}

class TokenHttpError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface RawTokenResponse {
  access_token: string;
  scope?: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
}

function parseOfflineTokenResponse(data: RawTokenResponse): OfflineTokenResult {
  const now = Date.now();
  return {
    accessToken: data.access_token,
    scope: data.scope ?? '',
    refreshToken: data.refresh_token ?? null,
    tokenExpiresAt:
      typeof data.expires_in === 'number' && data.expires_in > 0
        ? new Date(now + data.expires_in * 1000).toISOString()
        : null,
    refreshTokenExpiresAt:
      typeof data.refresh_token_expires_in === 'number' && data.refresh_token_expires_in > 0
        ? new Date(now + data.refresh_token_expires_in * 1000).toISOString()
        : null,
  };
}

async function postTokenForm(
  shop: string,
  params: URLSearchParams,
  label: string,
): Promise<OfflineTokenResult> {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new TokenHttpError(`Shopify ${label} failed (${res.status})`, res.status);
  }
  const data = (await res.json()) as RawTokenResponse;
  return parseOfflineTokenResponse(data);
}

export async function exchangeSessionTokenForOfflineAccessToken(
  shop: string,
  sessionToken: string,
): Promise<OfflineTokenResult> {
  const params = new URLSearchParams({
    client_id: process.env.SHOPIFY_API_KEY ?? '',
    client_secret: process.env.SHOPIFY_API_SECRET ?? '',
    grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
    subject_token: sessionToken,
    subject_token_type: 'urn:ietf:params:oauth:token-type:id_token',
    requested_token_type: 'urn:shopify:params:oauth:token-type:offline-access-token',
    expiring: '1',
  });
  return postTokenForm(shop, params, 'token exchange');
}

export async function exchangeAccessToken(shop: string, code: string): Promise<OfflineTokenResult> {
  const params = new URLSearchParams({
    client_id: process.env.SHOPIFY_API_KEY ?? '',
    client_secret: process.env.SHOPIFY_API_SECRET ?? '',
    code,
    expiring: '1',
  });
  return postTokenForm(shop, params, 'oauth code exchange');
}

export async function refreshOfflineAccessToken(
  shop: string,
  refreshToken: string,
): Promise<OfflineTokenResult> {
  const params = new URLSearchParams({
    client_id: process.env.SHOPIFY_API_KEY ?? '',
    client_secret: process.env.SHOPIFY_API_SECRET ?? '',
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  return postTokenForm(shop, params, 'token refresh');
}

// Per-shop in-flight locks prevent concurrent token-exchange and refresh-token races
const tokenExchangeLocks = new Map<string, Promise<void>>();
const tokenRefreshLocks = new Map<string, Promise<string>>();

export async function ensureShopSessionViaTokenExchange(
  store: Store,
  shop: string,
  sessionToken: string,
): Promise<void> {
  const existing = await store.getShop(shop);
  if (existing) return;

  const inflight = tokenExchangeLocks.get(shop);
  if (inflight) return inflight;

  const promise = (async () => {
    const doubleCheck = await store.getShop(shop);
    if (doubleCheck) return;
    const token = await exchangeSessionTokenForOfflineAccessToken(shop, sessionToken);
    const [activeSub, shopMeta] = await Promise.all([
      fetchActiveSubscription(shop, token.accessToken).catch(() => ({
        plan: 'free' as PlanKey,
        subscriptionId: null,
      })),
      fetchShopMeta(shop, token.accessToken).catch(() => null),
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
      ...(shopMeta?.currencyCode ? { currencyCode: shopMeta.currencyCode } : {}),
      updatedAt: new Date().toISOString(),
    });
  })().finally(() => {
    tokenExchangeLocks.delete(shop);
  });

  tokenExchangeLocks.set(shop, promise);
  return promise;
}

function isExpiringSoon(tokenExpiresAt?: string | null): boolean {
  if (!tokenExpiresAt) return false;
  const ms = new Date(tokenExpiresAt).getTime();
  return Number.isFinite(ms) && ms - Date.now() <= TOKEN_REFRESH_BUFFER_MS;
}

export async function getValidAccessToken(
  store: Store,
  shop: string,
  sessionToken?: string,
): Promise<string> {
  const session = await store.getShop(shop);
  if (!session) throw new Error(`Shop session not found for ${shop}`);
  if (!session.refreshToken || !isExpiringSoon(session.tokenExpiresAt)) {
    return session.accessToken;
  }

  const inflight = tokenRefreshLocks.get(shop);
  if (inflight) return inflight;

  const refreshPromise = (async () => {
    const latest = await store.getShop(shop);
    if (!latest) throw new Error(`Shop session not found for ${shop}`);
    if (!latest.refreshToken || !isExpiringSoon(latest.tokenExpiresAt)) {
      return latest.accessToken;
    }
    let rotated: OfflineTokenResult;
    try {
      rotated = await refreshOfflineAccessToken(shop, latest.refreshToken);
    } catch (err) {
      if (err instanceof TokenHttpError && err.status === 401 && sessionToken) {
        rotated = await exchangeSessionTokenForOfflineAccessToken(shop, sessionToken);
      } else {
        throw err;
      }
    }
    await store.upsertShop({
      ...latest,
      accessToken: rotated.accessToken,
      scope: rotated.scope || latest.scope,
      refreshToken: rotated.refreshToken,
      tokenExpiresAt: rotated.tokenExpiresAt,
      refreshTokenExpiresAt: rotated.refreshTokenExpiresAt,
      updatedAt: new Date().toISOString(),
    });
    return rotated.accessToken;
  })().finally(() => {
    tokenRefreshLocks.delete(shop);
  });

  tokenRefreshLocks.set(shop, refreshPromise);
  return refreshPromise;
}

interface GraphqlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
  extensions?: {
    cost?: { throttleStatus?: { currentlyAvailable: number; restoreRate: number } };
  };
}

const SHOPIFY_GRAPHQL_TIMEOUT_MS = 15_000;
const SHOPIFY_GRAPHQL_MAX_RETRIES = 3;

function computeBackoffMs(attempt: number, retryAfterHeader?: string | null): number {
  const retrySec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
  if (Number.isFinite(retrySec) && retrySec > 0) {
    return Math.min(8000, Math.max(1000, retrySec * 1000));
  }
  return Math.min(8000, 1000 * 2 ** attempt);
}

export async function shopifyGraphql<T>(
  shop: string,
  accessToken: string,
  query: string,
  variables: Record<string, unknown> = {},
  attempt = 0,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(SHOPIFY_GRAPHQL_TIMEOUT_MS),
    });
  } catch (err) {
    if (attempt < SHOPIFY_GRAPHQL_MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, computeBackoffMs(attempt)));
      return shopifyGraphql<T>(shop, accessToken, query, variables, attempt + 1);
    }
    throw err;
  }

  const retryableStatus =
    res.status === 429 ||
    res.status === 500 ||
    res.status === 502 ||
    res.status === 503 ||
    res.status === 504;
  if (retryableStatus && attempt < SHOPIFY_GRAPHQL_MAX_RETRIES) {
    const delayMs = computeBackoffMs(attempt, res.headers.get('Retry-After'));
    await new Promise((r) => setTimeout(r, delayMs));
    return shopifyGraphql<T>(shop, accessToken, query, variables, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`Shopify GraphQL HTTP ${res.status}`);
  }
  const body = (await res.json()) as GraphqlResponse<T>;
  if (body.errors?.length) {
    const isThrottled = body.errors.some(
      (e) => e.extensions?.code === 'THROTTLED' || /throttled/i.test(e.message),
    );
    if (isThrottled && attempt < SHOPIFY_GRAPHQL_MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, computeBackoffMs(attempt)));
      return shopifyGraphql<T>(shop, accessToken, query, variables, attempt + 1);
    }
    throw new Error(body.errors.map((e) => e.message).join('; '));
  }
  const avail = body.extensions?.cost?.throttleStatus?.currentlyAvailable;
  if (typeof avail === 'number' && avail < 150) {
    await new Promise((r) => setTimeout(r, 800));
  }
  if (!body.data) throw new Error('Shopify GraphQL returned empty data');
  return body.data;
}

interface RawVariantNode {
  id: string;
  title: string;
  sku: string | null;
  price: string;
  compareAtPrice: string | null;
  image?: { url?: string | null } | null;
  inventoryItem: {
    id: string;
    unitCost: { amount: string; currencyCode?: string | null } | null;
  } | null;
}

interface RawProductNode {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  productType: string;
  tags: string[];
  collections?: { nodes?: Array<{ title?: string | null }> | null } | null;
  featuredMedia?: { preview?: { image?: { url?: string | null } | null } | null } | null;
  variants: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: RawVariantNode[];
  };
}

function mapVariantNode(product: RawProductNode, v: RawVariantNode): CatalogVariant {
  return {
    productId: product.id,
    productTitle: product.title,
    handle: product.handle,
    vendor: product.vendor || '',
    productType: product.productType || '',
    tags: product.tags || [],
    collections: (product.collections?.nodes ?? [])
      .map((c) => (c?.title ?? '').trim())
      .filter(Boolean),
    variantId: v.id,
    variantTitle: v.title,
    sku: v.sku || '',
    inventoryItemId: v.inventoryItem?.id ?? '',
    price: Number(v.price) || 0,
    compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
    unitCost: Number(v.inventoryItem?.unitCost?.amount ?? 0) || 0,
    unitCostCurrency: v.inventoryItem?.unitCost?.currencyCode
      ? v.inventoryItem.unitCost.currencyCode.toUpperCase()
      : null,
    imageUrl: v.image?.url ?? product.featuredMedia?.preview?.image?.url ?? null,
  };
}

export interface ShopMeta {
  currencyCode: string;
  partnerDevelopment: boolean;
}

export async function fetchShopMeta(shop: string, accessToken: string): Promise<ShopMeta> {
  const query = `
    query FetchShopMeta {
      shop {
        currencyCode
        plan {
          partnerDevelopment
        }
      }
    }
  `;
  const data = await shopifyGraphql<{
    shop?: { currencyCode?: string | null; plan?: { partnerDevelopment?: boolean | null } | null } | null;
  }>(shop, accessToken, query);
  return {
    currencyCode: (data.shop?.currencyCode || 'USD').toUpperCase(),
    partnerDevelopment: Boolean(data.shop?.plan?.partnerDevelopment),
  };
}

/** Full product + variant pagination (never truncates products with >100 variants) */
export async function fetchShopifyCatalog(
  shop: string,
  accessToken: string,
): Promise<{ variants: CatalogVariant[]; shopCurrency: string }> {
  const productsQuery = `
    query FetchProducts($cursor: String) {
      shop { currencyCode }
      products(first: 50, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id title handle vendor productType tags
          collections(first: 10) { nodes { title } }
          featuredMedia { preview { image { url(transform: { maxWidth: 96, maxHeight: 96 }) } } }
          variants(first: 100) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id title sku price compareAtPrice
              image { url(transform: { maxWidth: 96, maxHeight: 96 }) }
              inventoryItem { id unitCost { amount currencyCode } }
            }
          }
        }
      }
    }
  `;

  const moreVariantsQuery = `
    query FetchMoreVariants($productId: ID!, $vCursor: String!) {
      product(id: $productId) {
        variants(first: 100, after: $vCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id title sku price compareAtPrice
            image { url(transform: { maxWidth: 96, maxHeight: 96 }) }
            inventoryItem { id unitCost { amount currencyCode } }
          }
        }
      }
    }
  `;

  const results: CatalogVariant[] = [];
  let shopCurrency = 'USD';
  let cursor: string | null = null;

  do {
    const data: {
      shop?: { currencyCode?: string | null } | null;
      products: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: RawProductNode[];
      };
    } = await shopifyGraphql(shop, accessToken, productsQuery, { cursor });

    if (data.shop?.currencyCode) {
      shopCurrency = data.shop.currencyCode.toUpperCase();
    }

    for (const product of data.products.nodes) {
      for (const v of product.variants.nodes) {
        results.push(mapVariantNode(product, v));
      }
      let hasMoreVariants = product.variants.pageInfo.hasNextPage;
      let vCursor = product.variants.pageInfo.endCursor;
      while (hasMoreVariants && vCursor) {
        const more: {
          product: {
            variants: {
              pageInfo: { hasNextPage: boolean; endCursor: string | null };
              nodes: RawVariantNode[];
            };
          } | null;
        } = await shopifyGraphql(shop, accessToken, moreVariantsQuery, {
          productId: product.id,
          vCursor,
        });
        const conn = more.product?.variants;
        if (!conn) break;
        for (const v of conn.nodes) {
          results.push(mapVariantNode(product, v));
        }
        hasMoreVariants = conn.pageInfo.hasNextPage;
        vCursor = conn.pageInfo.endCursor;
      }
    }

    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);

  return { variants: results, shopCurrency };
}

/**
 * Fetches authoritative variant pricing, compare-at, and unit cost by GIDs in 100-ID chunks.
 */
export async function fetchShopifyVariantsByIds(
  shop: string,
  accessToken: string,
  variantIds: string[],
): Promise<Map<string, CatalogVariant>> {
  const uniqueIds = Array.from(new Set(variantIds.filter(Boolean)));
  const result = new Map<string, CatalogVariant>();
  if (uniqueIds.length === 0) return result;

  const query = `
    query FetchVariantsByIds($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on ProductVariant {
          id
          title
          sku
          price
          compareAtPrice
          image { url(transform: { maxWidth: 96, maxHeight: 96 }) }
          inventoryItem {
            id
            unitCost { amount currencyCode }
          }
          product {
            id
            title
            handle
            vendor
            productType
            tags
            collections(first: 10) { nodes { title } }
            featuredMedia { preview { image { url(transform: { maxWidth: 96, maxHeight: 96 }) } } }
          }
        }
      }
    }
  `;

  type NodeRow = RawVariantNode & {
    product?: {
      id: string;
      title: string;
      handle: string;
      vendor: string;
      productType: string;
      tags: string[];
      collections?: { nodes?: Array<{ title?: string | null }> | null } | null;
      featuredMedia?: { preview?: { image?: { url?: string | null } | null } | null } | null;
    } | null;
  };

  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const data = await shopifyGraphql<{ nodes: Array<NodeRow | null> }>(shop, accessToken, query, {
      ids: chunk,
    });
    for (const node of data.nodes ?? []) {
      if (!node || !node.id || !node.product) continue;
      result.set(node.id, {
        productId: node.product.id,
        productTitle: node.product.title,
        handle: node.product.handle,
        vendor: node.product.vendor || '',
        productType: node.product.productType || '',
        tags: node.product.tags ?? [],
        collections: (node.product.collections?.nodes ?? [])
          .map((c) => (c?.title ?? '').trim())
          .filter(Boolean),
        variantId: node.id,
        variantTitle: node.title || 'Default Title',
        sku: node.sku || '',
        inventoryItemId: node.inventoryItem?.id ?? '',
        price: Number(node.price) || 0,
        compareAtPrice: node.compareAtPrice ? Number(node.compareAtPrice) : null,
        unitCost: Number(node.inventoryItem?.unitCost?.amount ?? 0) || 0,
        unitCostCurrency: node.inventoryItem?.unitCost?.currencyCode
          ? node.inventoryItem.unitCost.currencyCode.toUpperCase()
          : null,
        imageUrl: node.image?.url ?? node.product.featuredMedia?.preview?.image?.url ?? null,
      });
    }
  }

  return result;
}

export interface VariantPriceUpdate {
  productId: string;
  variantId: string;
  price: number;
  compareAtPrice: number | null;
}

export interface PartialSafeResult<T> {
  succeeded: T[];
  error: Error | null;
}

/**
 * Applies productVariantsBulkUpdate per product in 100-variant chunks and returns
 * every item that ACTUALLY succeeded before any mid-flight failure.
 */
export async function pushShopifyVariantPricesPartialSafe(
  shop: string,
  accessToken: string,
  updates: VariantPriceUpdate[],
  currencyCode = 'USD',
): Promise<PartialSafeResult<VariantPriceUpdate>> {
  const decimals = currencyDecimals(currencyCode);
  const byProduct = new Map<string, VariantPriceUpdate[]>();
  for (const u of updates) {
    const arr = byProduct.get(u.productId) ?? [];
    arr.push(u);
    byProduct.set(u.productId, arr);
  }

  const mutation = `
    mutation BulkUpdateVariants($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $productId, variants: $variants) {
        userErrors { field message }
      }
    }
  `;

  const succeeded: VariantPriceUpdate[] = [];
  for (const [productId, items] of byProduct.entries()) {
    for (let i = 0; i < items.length; i += 100) {
      const chunk = items.slice(i, i + 100);
      try {
        const res = await shopifyGraphql<{
          productVariantsBulkUpdate: { userErrors: Array<{ field: string[]; message: string }> };
        }>(shop, accessToken, mutation, {
          productId,
          variants: chunk.map((item) => ({
            id: item.variantId,
            price: item.price.toFixed(decimals),
            compareAtPrice:
              item.compareAtPrice === null ? null : item.compareAtPrice.toFixed(decimals),
          })),
        });
        const errs = res.productVariantsBulkUpdate.userErrors;
        if (errs.length > 0) {
          return { succeeded, error: new Error(errs.map((e) => e.message).join('; ')) };
        }
        succeeded.push(...chunk);
      } catch (err) {
        return {
          succeeded,
          error: err instanceof Error ? err : new Error(String(err)),
        };
      }
    }
  }

  return { succeeded, error: null };
}

export interface InventoryCostUpdate {
  variantId: string;
  inventoryItemId: string;
  cost: number;
}

/**
 * Bounded concurrency (4) inventoryItemUpdate with partial-success tracking.
 */
export async function pushShopifyInventoryCostsBounded(
  shop: string,
  accessToken: string,
  updates: InventoryCostUpdate[],
  currencyCode = 'USD',
): Promise<PartialSafeResult<InventoryCostUpdate>> {
  const decimals = currencyDecimals(currencyCode);
  const valid = updates.filter((u) => Boolean(u.inventoryItemId));
  if (valid.length === 0) return { succeeded: [], error: null };

  const mutation = `
    mutation InventoryItemUpdate($id: ID!, $input: InventoryItemInput!) {
      inventoryItemUpdate(id: $id, input: $input) {
        inventoryItem { id }
        userErrors { field message }
      }
    }
  `;

  const succeeded: InventoryCostUpdate[] = [];
  let firstError: Error | null = null;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < valid.length && !firstError) {
      const idx = cursor++;
      const item = valid[idx];
      try {
        const res = await shopifyGraphql<{
          inventoryItemUpdate: { userErrors: Array<{ field: string[]; message: string }> };
        }>(shop, accessToken, mutation, {
          id: item.inventoryItemId,
          input: { cost: item.cost.toFixed(decimals) },
        });
        const errs = res.inventoryItemUpdate.userErrors;
        if (errs.length > 0) {
          firstError = new Error(errs.map((e) => e.message).join('; '));
          return;
        }
        succeeded.push(item);
      } catch (err) {
        firstError = err instanceof Error ? err : new Error(String(err));
        return;
      }
    }
  }

  const workerCount = Math.min(INVENTORY_UPDATE_CONCURRENCY, valid.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return { succeeded, error: firstError };
}

export async function createShopifySubscription(
  shop: string,
  accessToken: string,
  tier: BillingTier,
  interval: BillingInterval,
  returnUrl: string,
  test: boolean,
): Promise<{ confirmationUrl: string; subscriptionId: string }> {
  const plan = PLAN_LIMITS[tier];
  const amount = interval === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice;
  const mutation = `
    mutation AppSubscriptionCreate(
      $name: String!
      $returnUrl: URL!
      $test: Boolean
      $trialDays: Int
      $lineItems: [AppSubscriptionLineItemInput!]!
    ) {
      appSubscriptionCreate(
        name: $name
        returnUrl: $returnUrl
        test: $test
        trialDays: $trialDays
        lineItems: $lineItems
      ) {
        userErrors { field message }
        confirmationUrl
        appSubscription { id }
      }
    }
  `;

  const res = await shopifyGraphql<{
    appSubscriptionCreate: {
      userErrors: Array<{ message: string }>;
      confirmationUrl: string | null;
      appSubscription: { id: string } | null;
    };
  }>(shop, accessToken, mutation, {
    name: plan.name,
    returnUrl,
    test,
    trialDays: plan.trialDays,
    lineItems: [
      {
        plan: {
          appRecurringPricingDetails: {
            price: { amount, currencyCode: 'USD' },
            interval,
          },
        },
      },
    ],
  });

  const payload = res.appSubscriptionCreate;
  if (payload.userErrors.length > 0 || !payload.confirmationUrl || !payload.appSubscription) {
    throw new Error(
      payload.userErrors.map((e) => e.message).join('; ') || 'Subscription creation failed',
    );
  }
  return {
    confirmationUrl: payload.confirmationUrl,
    subscriptionId: payload.appSubscription.id,
  };
}

export async function fetchActiveSubscription(
  shop: string,
  accessToken: string,
): Promise<{ plan: PlanKey; subscriptionId: string | null }> {
  const query = `
    query ActiveSubscriptions {
      currentAppInstallation {
        activeSubscriptions { id name status }
      }
    }
  `;
  const data = await shopifyGraphql<{
    currentAppInstallation: {
      activeSubscriptions: Array<{ id: string; name: string; status?: string }>;
    } | null;
  }>(shop, accessToken, query);

  const active = (data.currentAppInstallation?.activeSubscriptions ?? []).filter(
    (s) => !s.status || s.status === 'ACTIVE',
  );
  const mm = active.find(
    (s) => s.name === PLAN_LIMITS.multimarket.name || s.name.includes('Multi-Market'),
  );
  if (mm) return { plan: 'multimarket', subscriptionId: mm.id };

  const auto = active.find(
    (s) => s.name === PLAN_LIMITS.automation.name || s.name.includes('Automation'),
  );
  if (auto) return { plan: 'automation', subscriptionId: auto.id };

  const shield = active.find(
    (s) => s.name === PLAN_LIMITS.shield.name || s.name.includes('Shield'),
  );
  if (shield) return { plan: 'shield', subscriptionId: shield.id };

  return { plan: 'free', subscriptionId: null };
}

export async function fetchActiveSubscriptionPlan(
  shop: string,
  accessToken: string,
): Promise<PlanKey> {
  const sub = await fetchActiveSubscription(shop, accessToken);
  return sub.plan;
}
