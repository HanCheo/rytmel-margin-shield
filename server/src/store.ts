import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { Firestore, type DocumentReference, type Timestamp } from '@google-cloud/firestore';
import { buildDemoCatalog, buildDemoRules, DEMO_SHOP } from './demoCatalog.js';
import {
  PlanLimitError,
  type CatalogVariant,
  type CostRule,
  type PlanKey,
  type PlanLimits,
  type PriceHistoryEntry,
  type RepriceJob,
  type RepriceSnapshot,
  type ShopSession,
} from './types.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;
const FIRESTORE_BATCH_LIMIT = 400;
const SNAPSHOT_INLINE_B64_LIMIT = 650_000;
const SNAPSHOT_CHUNK_ROWS = 400;
const ENC_PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer | null {
  const secret =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() || process.env.SHOPIFY_API_SECRET?.trim() || '';
  if (!secret) return null;
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptSecret(plaintext: string): string {
  if (!plaintext || plaintext.startsWith(ENC_PREFIX)) return plaintext;
  const key = getEncryptionKey();
  if (!key) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(value: string): string {
  if (!value || !value.startsWith(ENC_PREFIX)) return value;
  const key = getEncryptionKey();
  if (!key) return value;
  const parts = value.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) return value;
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const ciphertext = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return value;
  }
}

function parseFirestoreTimestampMs(val: unknown): number | null {
  if (!val) return null;
  if (val instanceof Date) return val.getTime();
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'string') {
    const ms = new Date(val).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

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

export function normalizePlan(plan?: string | null): PlanKey {
  if (plan === 'multimarket') return 'multimarket';
  if (plan === 'automation') return 'automation';
  if (plan === 'shield') return 'shield';
  return 'free';
}

export interface Store {
  readonly backend: 'memory' | 'firestore';
  init(): Promise<void>;
  getShop(shop: string): Promise<ShopSession | null>;
  upsertShop(session: ShopSession): Promise<void>;
  listShops(): Promise<ShopSession[]>;
  deleteShopData(shop: string): Promise<void>;

  listRules(shop: string): Promise<CostRule[]>;
  upsertRule(rule: CostRule): Promise<void>;
  deleteRule(shop: string, ruleId: string): Promise<void>;

  listJobs(shop: string): Promise<RepriceJob[]>;
  getJob(shop: string, jobId: string): Promise<RepriceJob | null>;
  saveJob(job: RepriceJob, plan: PlanKey): Promise<void>;
  deleteJob(shop: string, jobId: string): Promise<void>;

  // Rolling 30-day lowest price tracking (EU Omnibus Directive 2019/2161 Art. 6a)
  // Strict no-op on Free tier to maintain $0 server/storage cost.
  recordVariantPrices(
    shop: string,
    entries: Array<{ variantId: string; price: number }>,
    plan: PlanKey,
  ): Promise<void>;
  getLowestPrices30d(shop: string): Promise<Map<string, { price: number; observedAt: string }>>;

  // Distributed per-shop lock for Cloud Scheduler concurrency safety
  acquireSchedulerLock(shop: string, ttlMs?: number): Promise<boolean>;
  releaseSchedulerLock(shop: string): Promise<void>;

  // Demo-only mutable catalog helpers
  getDemoCatalog(): CatalogVariant[];
  setDemoCatalog(variants: CatalogVariant[]): void;
}

function pruneJobsByPlan(jobs: RepriceJob[], plan: PlanKey): { keep: RepriceJob[]; removeIds: string[] } {
  const limits = PLAN_LIMITS[plan];
  const nowMs = Date.now();
  const sorted = [...jobs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const keep: RepriceJob[] = [];
  const removeIds: string[] = [];
  let rowBudget = 0;

  for (const job of sorted) {
    const expired = new Date(job.expiresAt).getTime() <= nowMs;
    const rows = job.snapshots.length;
    const exceedsCount = keep.length >= limits.maxSnapshotJobs;
    const exceedsRows = keep.length > 0 && rowBudget + rows > limits.maxSnapshotRows;
    if (expired || exceedsCount || exceedsRows) {
      removeIds.push(job.id);
    } else {
      keep.push(job);
      rowBudget += rows;
    }
  }

  return { keep, removeIds };
}

class MemoryStore implements Store {
  readonly backend = 'memory' as const;
  private shops = new Map<string, ShopSession>();
  private rules = new Map<string, CostRule[]>();
  private jobs = new Map<string, RepriceJob[]>();
  private priceHistory = new Map<string, Map<string, PriceHistoryEntry[]>>();
  private schedulerLocks = new Map<string, number>();
  private demoCatalog: CatalogVariant[] = buildDemoCatalog();

  async init(): Promise<void> {
    this.rules.set(DEMO_SHOP, buildDemoRules(DEMO_SHOP));
  }

  async getShop(shop: string): Promise<ShopSession | null> {
    return this.shops.get(shop) ?? null;
  }

  async upsertShop(session: ShopSession): Promise<void> {
    this.shops.set(session.shop, session);
  }

  async listShops(): Promise<ShopSession[]> {
    return Array.from(this.shops.values());
  }

  async deleteShopData(shop: string): Promise<void> {
    this.shops.delete(shop);
    this.rules.delete(shop);
    this.jobs.delete(shop);
    this.priceHistory.delete(shop);
    this.schedulerLocks.delete(shop);
  }

  async listRules(shop: string): Promise<CostRule[]> {
    const existing = this.rules.get(shop);
    if (existing) return existing;
    if (shop === DEMO_SHOP) {
      const seeded = buildDemoRules(DEMO_SHOP);
      this.rules.set(DEMO_SHOP, seeded);
      return seeded;
    }
    return [];
  }

  async upsertRule(rule: CostRule): Promise<void> {
    const list = await this.listRules(rule.shop);
    const idx = list.findIndex((r) => r.id === rule.id);
    if (idx >= 0) {
      const next = list.slice();
      next[idx] = rule;
      this.rules.set(rule.shop, next);
      return;
    }
    this.rules.set(rule.shop, [rule, ...list]);
  }

  async deleteRule(shop: string, ruleId: string): Promise<void> {
    const list = await this.listRules(shop);
    this.rules.set(
      shop,
      list.filter((r) => r.id !== ruleId),
    );
  }

  async listJobs(shop: string): Promise<RepriceJob[]> {
    const list = this.jobs.get(shop) ?? [];
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async getJob(shop: string, jobId: string): Promise<RepriceJob | null> {
    const list = this.jobs.get(shop) ?? [];
    return list.find((j) => j.id === jobId) ?? null;
  }

  async saveJob(job: RepriceJob, plan: PlanKey): Promise<void> {
    const limits = PLAN_LIMITS[normalizePlan(plan)];
    if (limits.maxSnapshotJobs <= 0 || limits.snapshotRetentionDays <= 0) return;
    const existing = (this.jobs.get(job.shop) ?? []).filter((j) => j.id !== job.id);
    const { keep } = pruneJobsByPlan([job, ...existing], plan);
    this.jobs.set(job.shop, keep);
  }

  async deleteJob(shop: string, jobId: string): Promise<void> {
    const existing = this.jobs.get(shop) ?? [];
    this.jobs.set(
      shop,
      existing.filter((j) => j.id !== jobId),
    );
  }

  async acquireSchedulerLock(shop: string, ttlMs = 180_000): Promise<boolean> {
    const now = Date.now();
    const expiresAt = this.schedulerLocks.get(shop) ?? 0;
    if (expiresAt > now) return false;
    this.schedulerLocks.set(shop, now + ttlMs);
    return true;
  }

  async releaseSchedulerLock(shop: string): Promise<void> {
    this.schedulerLocks.delete(shop);
  }

  async recordVariantPrices(
    shop: string,
    entries: Array<{ variantId: string; price: number }>,
    plan: PlanKey,
  ): Promise<void> {
    if (normalizePlan(plan) === 'free' || entries.length === 0) return;
    const nowMs = Date.now();
    const cutoffMs = nowMs - THIRTY_DAYS_MS;
    const nowIso = new Date(nowMs).toISOString();
    let shopMap = this.priceHistory.get(shop);
    if (!shopMap) {
      shopMap = new Map();
      this.priceHistory.set(shop, shopMap);
    }
    for (const item of entries) {
      if (!Number.isFinite(item.price) || item.price <= 0) continue;
      const existing = (shopMap.get(item.variantId) ?? []).filter(
        (e) => new Date(e.observedAt).getTime() >= cutoffMs,
      );
      const last = existing[existing.length - 1];
      if (!last || Math.abs(last.price - item.price) > 0.001) {
        existing.push({ price: item.price, observedAt: nowIso });
      }
      shopMap.set(item.variantId, existing.slice(-60));
    }
  }

  async getLowestPrices30d(
    shop: string,
  ): Promise<Map<string, { price: number; observedAt: string }>> {
    const result = new Map<string, { price: number; observedAt: string }>();
    const shopMap = this.priceHistory.get(shop);
    if (!shopMap) return result;
    const cutoffMs = Date.now() - THIRTY_DAYS_MS;
    for (const [variantId, entries] of shopMap.entries()) {
      const valid = entries.filter((e) => new Date(e.observedAt).getTime() >= cutoffMs);
      if (valid.length === 0) continue;
      let lowest = valid[0];
      for (const e of valid) {
        if (e.price < lowest.price) lowest = e;
      }
      result.set(variantId, lowest);
    }
    return result;
  }

  getDemoCatalog(): CatalogVariant[] {
    return this.demoCatalog;
  }

  setDemoCatalog(variants: CatalogVariant[]): void {
    this.demoCatalog = variants;
  }
}

class FirestoreStore implements Store {
  readonly backend = 'firestore' as const;
  private db: Firestore;
  private demoCatalog: CatalogVariant[] = buildDemoCatalog();

  constructor() {
    this.db = new Firestore({ ignoreUndefinedProperties: true });
  }

  async init(): Promise<void> {
    // Firestore initializes lazily on first request; no schema migration required.
  }

  private docId(shop: string): string {
    return shop.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  private ruleDocId(shop: string, ruleId: string): string {
    return `${this.docId(shop)}__${ruleId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  }

  private decryptShop(raw: ShopSession): ShopSession {
    return {
      ...raw,
      accessToken: decryptSecret(raw.accessToken),
      refreshToken: raw.refreshToken ? decryptSecret(raw.refreshToken) : null,
    };
  }

  private async commitDeleteRefs(refs: DocumentReference[]): Promise<void> {
    for (let i = 0; i < refs.length; i += FIRESTORE_BATCH_LIMIT) {
      const slice = refs.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const batch = this.db.batch();
      for (const ref of slice) batch.delete(ref);
      await batch.commit();
    }
  }

  private async hydrateJobDoc(
    docRef: DocumentReference,
    raw: Record<string, unknown>,
  ): Promise<RepriceJob> {
    const chunkCount = typeof raw.chunkCount === 'number' ? raw.chunkCount : 0;
    let snapshots: RepriceSnapshot[] = [];

    if (chunkCount > 0) {
      const chunksSnap = await docRef.collection('chunks').orderBy('index', 'asc').get();
      for (const c of chunksSnap.docs) {
        const data = c.data() as { snapshotsGzip?: string; snapshots?: RepriceSnapshot[] };
        if (typeof data.snapshotsGzip === 'string') {
          const parsed = JSON.parse(
            zlib.gunzipSync(Buffer.from(data.snapshotsGzip, 'base64')).toString('utf8'),
          ) as RepriceSnapshot[];
          snapshots.push(...parsed);
        } else if (Array.isArray(data.snapshots)) {
          snapshots.push(...data.snapshots);
        }
      }
    } else if (typeof raw.snapshotsGzip === 'string') {
      snapshots = JSON.parse(
        zlib.gunzipSync(Buffer.from(raw.snapshotsGzip, 'base64')).toString('utf8'),
      ) as RepriceSnapshot[];
    } else if (Array.isArray(raw.snapshots)) {
      snapshots = raw.snapshots as RepriceSnapshot[];
    }

    return {
      id: String(raw.id),
      shop: String(raw.shop),
      label: String(raw.label ?? ''),
      status: raw.status as RepriceJob['status'],
      source: raw.source as RepriceJob['source'],
      createdAt: String(raw.createdAt),
      revertedAt: raw.revertedAt ? String(raw.revertedAt) : null,
      expiresAt: String(raw.expiresAt),
      ...(raw.errorMessage ? { errorMessage: String(raw.errorMessage) } : {}),
      snapshots,
    };
  }

  async getShop(shop: string): Promise<ShopSession | null> {
    const snap = await this.db.collection('shops').doc(this.docId(shop)).get();
    return snap.exists ? this.decryptShop(snap.data() as ShopSession) : null;
  }

  async upsertShop(session: ShopSession): Promise<void> {
    const encrypted: ShopSession = {
      ...session,
      accessToken: encryptSecret(session.accessToken),
      refreshToken: session.refreshToken ? encryptSecret(session.refreshToken) : null,
    };
    await this.db.collection('shops').doc(this.docId(session.shop)).set(encrypted);
  }

  async listShops(): Promise<ShopSession[]> {
    const snap = await this.db.collection('shops').get();
    return snap.docs.map((d) => this.decryptShop(d.data() as ShopSession));
  }

  async deleteShopData(shop: string): Promise<void> {
    const refs: DocumentReference[] = [
      this.db.collection('shops').doc(this.docId(shop)),
      this.db.collection('scheduler_locks').doc(this.docId(shop)),
    ];
    const [rulesSnap, jobsSnap, historySnap] = await Promise.all([
      this.db.collection('cost_rules').where('shop', '==', shop).get(),
      this.db.collection('job_snapshots').where('shop', '==', shop).get(),
      this.db.collection('price_history').where('shop', '==', shop).get(),
    ]);
    for (const d of rulesSnap.docs) refs.push(d.ref);
    for (const d of historySnap.docs) refs.push(d.ref);
    for (const d of jobsSnap.docs) {
      const chunksSnap = await d.ref.collection('chunks').get();
      for (const c of chunksSnap.docs) refs.push(c.ref);
      refs.push(d.ref);
    }
    await this.commitDeleteRefs(refs);
  }

  async listRules(shop: string): Promise<CostRule[]> {
    const snap = await this.db.collection('cost_rules').where('shop', '==', shop).get();
    return snap.docs
      .map((d) => d.data() as CostRule)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async upsertRule(rule: CostRule): Promise<void> {
    const scopedRef = this.db.collection('cost_rules').doc(this.ruleDocId(rule.shop, rule.id));
    const legacyRef = this.db.collection('cost_rules').doc(rule.id);

    await this.db.runTransaction(async (tx) => {
      const [scopedSnap, legacySnap] = await Promise.all([tx.get(scopedRef), tx.get(legacyRef)]);
      if (scopedSnap.exists && (scopedSnap.data() as CostRule).shop !== rule.shop) {
        throw new PlanLimitError('Forbidden rule access.', 'FORBIDDEN', 403);
      }
      if (legacySnap.exists) {
        const legacyOwner = (legacySnap.data() as CostRule).shop;
        if (legacyOwner !== rule.shop) {
          throw new PlanLimitError('Forbidden rule access.', 'FORBIDDEN', 403);
        }
        if (legacyRef.id !== scopedRef.id) {
          tx.delete(legacyRef);
        }
      }
      tx.set(scopedRef, rule);
    });
  }

  async deleteRule(shop: string, ruleId: string): Promise<void> {
    const scopedRef = this.db.collection('cost_rules').doc(this.ruleDocId(shop, ruleId));
    const legacyRef = this.db.collection('cost_rules').doc(ruleId);
    const [scopedSnap, legacySnap] = await Promise.all([scopedRef.get(), legacyRef.get()]);
    const toDelete: DocumentReference[] = [];
    if (scopedSnap.exists && (scopedSnap.data() as CostRule).shop === shop) {
      toDelete.push(scopedRef);
    }
    if (
      legacyRef.id !== scopedRef.id &&
      legacySnap.exists &&
      (legacySnap.data() as CostRule).shop === shop
    ) {
      toDelete.push(legacyRef);
    }
    if (toDelete.length > 0) await this.commitDeleteRefs(toDelete);
  }

  async listJobs(shop: string): Promise<RepriceJob[]> {
    const snap = await this.db.collection('job_snapshots').where('shop', '==', shop).get();
    const hydrated = await Promise.all(
      snap.docs.map((d) => this.hydrateJobDoc(d.ref, d.data() as Record<string, unknown>)),
    );
    return hydrated.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async getJob(shop: string, jobId: string): Promise<RepriceJob | null> {
    const ref = this.db.collection('job_snapshots').doc(jobId);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const raw = snap.data() as Record<string, unknown>;
    if (raw.shop !== shop) return null;
    return this.hydrateJobDoc(ref, raw);
  }

  async deleteJob(shop: string, jobId: string): Promise<void> {
    const ref = this.db.collection('job_snapshots').doc(jobId);
    const snap = await ref.get();
    if (!snap.exists || (snap.data() as { shop?: string }).shop !== shop) return;
    const chunksSnap = await ref.collection('chunks').get();
    const refs: DocumentReference[] = chunksSnap.docs.map((d) => d.ref);
    refs.push(ref);
    await this.commitDeleteRefs(refs);
  }

  async saveJob(job: RepriceJob, plan: PlanKey): Promise<void> {
    const limits = PLAN_LIMITS[normalizePlan(plan)];
    if (limits.maxSnapshotJobs <= 0 || limits.snapshotRetentionDays <= 0) return;

    const jobRef = this.db.collection('job_snapshots').doc(job.id);
    const expiresAtDate = new Date(job.expiresAt);
    const { snapshots, ...meta } = job;
    const compressedAll = zlib
      .gzipSync(Buffer.from(JSON.stringify(snapshots), 'utf8'), { level: 6 })
      .toString('base64');

    const staleChunks = await jobRef.collection('chunks').get();
    if (!staleChunks.empty) {
      await this.commitDeleteRefs(staleChunks.docs.map((d) => d.ref));
    }

    if (compressedAll.length <= SNAPSHOT_INLINE_B64_LIMIT) {
      await jobRef.set({
        ...meta,
        snapshotsGzip: compressedAll,
        snapshotsCount: snapshots.length,
        chunkCount: 0,
        expiresAtDate,
      });
    } else {
      const chunkPayloads: Array<{ index: number; snapshotsGzip: string }> = [];
      for (let i = 0; i < snapshots.length; i += SNAPSHOT_CHUNK_ROWS) {
        const slice = snapshots.slice(i, i + SNAPSHOT_CHUNK_ROWS);
        chunkPayloads.push({
          index: chunkPayloads.length,
          snapshotsGzip: zlib
            .gzipSync(Buffer.from(JSON.stringify(slice), 'utf8'), { level: 6 })
            .toString('base64'),
        });
      }
      for (let i = 0; i < chunkPayloads.length; i += FIRESTORE_BATCH_LIMIT) {
        const batch = this.db.batch();
        for (const chunk of chunkPayloads.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
          batch.set(jobRef.collection('chunks').doc(String(chunk.index).padStart(4, '0')), {
            index: chunk.index,
            snapshotsGzip: chunk.snapshotsGzip,
            expiresAtDate,
          });
        }
        await batch.commit();
      }
      await jobRef.set({
        ...meta,
        snapshotsCount: snapshots.length,
        chunkCount: chunkPayloads.length,
        expiresAtDate,
      });
    }

    const all = await this.listJobs(job.shop);
    const { removeIds } = pruneJobsByPlan(all, plan);
    if (removeIds.length > 0) {
      const refs: DocumentReference[] = [];
      for (const id of removeIds) {
        const ref = this.db.collection('job_snapshots').doc(id);
        const chunks = await ref.collection('chunks').get();
        for (const c of chunks.docs) refs.push(c.ref);
        refs.push(ref);
      }
      await this.commitDeleteRefs(refs);
    }
  }

  async recordVariantPrices(
    shop: string,
    entries: Array<{ variantId: string; price: number }>,
    plan: PlanKey,
  ): Promise<void> {
    if (normalizePlan(plan) === 'free' || entries.length === 0) return;
    const nowMs = Date.now();
    const cutoffMs = nowMs - THIRTY_DAYS_MS;
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtDate = new Date(nowMs + 31 * 24 * 60 * 60 * 1000);
    const existingSnap = await this.db
      .collection('price_history')
      .where('shop', '==', shop)
      .get();
    const existingByVariant = new Map<
      string,
      { entries: PriceHistoryEntry[]; expiresAtMs: number | null }
    >();
    for (const doc of existingSnap.docs) {
      const data = doc.data() as {
        variantId?: string;
        entries?: PriceHistoryEntry[];
        expiresAtDate?: unknown;
      };
      if (data.variantId && Array.isArray(data.entries)) {
        existingByVariant.set(data.variantId, {
          entries: data.entries,
          expiresAtMs: parseFirestoreTimestampMs(data.expiresAtDate),
        });
      }
    }

    const pendingWrites: Array<{
      docKey: string;
      payload: {
        shop: string;
        variantId: string;
        entries: PriceHistoryEntry[];
        expiresAtDate: Date;
      };
    }> = [];

    for (const item of entries) {
      if (!Number.isFinite(item.price) || item.price <= 0) continue;
      const existing = existingByVariant.get(item.variantId);
      const prev = (existing?.entries ?? []).filter(
        (e) => new Date(e.observedAt).getTime() >= cutoffMs,
      );
      const last = prev[prev.length - 1];
      const priceUnchanged = Boolean(last && Math.abs(last.price - item.price) <= 0.001);
      const ttlNearExpiry =
        existing?.expiresAtMs === null ||
        existing?.expiresAtMs === undefined ||
        existing.expiresAtMs <= nowMs + FIFTEEN_DAYS_MS;

      if (priceUnchanged && !ttlNearExpiry) continue;

      const nextEntries = priceUnchanged
        ? prev
        : [...prev, { price: item.price, observedAt: nowIso }].slice(-60);
      const docKey = `${this.docId(shop)}__${item.variantId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      pendingWrites.push({
        docKey,
        payload: {
          shop,
          variantId: item.variantId,
          entries: nextEntries,
          expiresAtDate,
        },
      });
    }

    for (let i = 0; i < pendingWrites.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = this.db.batch();
      for (const write of pendingWrites.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
        batch.set(this.db.collection('price_history').doc(write.docKey), write.payload);
      }
      await batch.commit();
    }
  }

  async acquireSchedulerLock(shop: string, ttlMs = 180_000): Promise<boolean> {
    const ref = this.db.collection('scheduler_locks').doc(this.docId(shop));
    const nowMs = Date.now();
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existingExp = snap.exists ? Number((snap.data() as { expiresAtMs?: number }).expiresAtMs ?? 0) : 0;
      if (existingExp > nowMs) return false;
      tx.set(ref, {
        shop,
        lockedAt: new Date(nowMs).toISOString(),
        expiresAtMs: nowMs + ttlMs,
      });
      return true;
    });
  }

  async releaseSchedulerLock(shop: string): Promise<void> {
    await this.db.collection('scheduler_locks').doc(this.docId(shop)).delete().catch(() => {});
  }

  async getLowestPrices30d(
    shop: string,
  ): Promise<Map<string, { price: number; observedAt: string }>> {
    const result = new Map<string, { price: number; observedAt: string }>();
    const snap = await this.db.collection('price_history').where('shop', '==', shop).get();
    const cutoffMs = Date.now() - THIRTY_DAYS_MS;
    for (const doc of snap.docs) {
      const data = doc.data() as { variantId?: string; entries?: PriceHistoryEntry[] };
      if (!data.variantId || !Array.isArray(data.entries)) continue;
      const valid = data.entries.filter((e) => new Date(e.observedAt).getTime() >= cutoffMs);
      if (valid.length === 0) continue;
      let lowest = valid[0];
      for (const e of valid) {
        if (e.price < lowest.price) lowest = e;
      }
      result.set(data.variantId, lowest);
    }
    return result;
  }

  getDemoCatalog(): CatalogVariant[] {
    return this.demoCatalog;
  }

  setDemoCatalog(variants: CatalogVariant[]): void {
    this.demoCatalog = variants;
  }
}

export function createStore(): Store {
  const useFirestore =
    process.env.STORAGE_BACKEND === 'firestore' ||
    Boolean(process.env.FIRESTORE_PROJECT_ID) ||
    Boolean(process.env.K_SERVICE);
  return useFirestore ? new FirestoreStore() : new MemoryStore();
}
