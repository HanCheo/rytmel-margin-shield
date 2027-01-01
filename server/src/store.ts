import { Firestore } from '@google-cloud/firestore';
import { buildDemoCatalog, buildDemoRules, DEMO_SHOP } from './demoCatalog.js';
import type {
  CatalogVariant,
  CostRule,
  PlanKey,
  PlanLimits,
  PriceHistoryEntry,
  RepriceJob,
  ShopSession,
} from './types.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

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

  // Rolling 30-day lowest price tracking (EU Omnibus Directive 2019/2161 Art. 6a)
  // Strict no-op on Free tier to maintain $0 server/storage cost.
  recordVariantPrices(
    shop: string,
    entries: Array<{ variantId: string; price: number }>,
    plan: PlanKey,
  ): Promise<void>;
  getLowestPrices30d(shop: string): Promise<Map<string, { price: number; observedAt: string }>>;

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

  async getShop(shop: string): Promise<ShopSession | null> {
    const snap = await this.db.collection('shops').doc(this.docId(shop)).get();
    return snap.exists ? (snap.data() as ShopSession) : null;
  }

  async upsertShop(session: ShopSession): Promise<void> {
    await this.db.collection('shops').doc(this.docId(session.shop)).set(session);
  }

  async listShops(): Promise<ShopSession[]> {
    const snap = await this.db.collection('shops').get();
    return snap.docs.map((d) => d.data() as ShopSession);
  }

  async deleteShopData(shop: string): Promise<void> {
    const batch = this.db.batch();
    batch.delete(this.db.collection('shops').doc(this.docId(shop)));
    const [rulesSnap, jobsSnap, historySnap] = await Promise.all([
      this.db.collection('cost_rules').where('shop', '==', shop).get(),
      this.db.collection('job_snapshots').where('shop', '==', shop).get(),
      this.db.collection('price_history').where('shop', '==', shop).get(),
    ]);
    for (const d of rulesSnap.docs) batch.delete(d.ref);
    for (const d of jobsSnap.docs) batch.delete(d.ref);
    for (const d of historySnap.docs) batch.delete(d.ref);
    await batch.commit();
  }

  async listRules(shop: string): Promise<CostRule[]> {
    const snap = await this.db.collection('cost_rules').where('shop', '==', shop).get();
    return snap.docs
      .map((d) => d.data() as CostRule)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async upsertRule(rule: CostRule): Promise<void> {
    await this.db.collection('cost_rules').doc(rule.id).set(rule);
  }

  async deleteRule(shop: string, ruleId: string): Promise<void> {
    const ref = this.db.collection('cost_rules').doc(ruleId);
    const snap = await ref.get();
    if (snap.exists && (snap.data() as CostRule).shop === shop) {
      await ref.delete();
    }
  }

  async listJobs(shop: string): Promise<RepriceJob[]> {
    const snap = await this.db.collection('job_snapshots').where('shop', '==', shop).get();
    return snap.docs
      .map((d) => d.data() as RepriceJob)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getJob(shop: string, jobId: string): Promise<RepriceJob | null> {
    const snap = await this.db.collection('job_snapshots').doc(jobId).get();
    if (!snap.exists) return null;
    const job = snap.data() as RepriceJob;
    return job.shop === shop ? job : null;
  }

  async saveJob(job: RepriceJob, plan: PlanKey): Promise<void> {
    const limits = PLAN_LIMITS[normalizePlan(plan)];
    if (limits.maxSnapshotJobs <= 0 || limits.snapshotRetentionDays <= 0) return;
    await this.db.collection('job_snapshots').doc(job.id).set({
      ...job,
      expiresAtDate: new Date(job.expiresAt),
    });
    const all = await this.listJobs(job.shop);
    const { removeIds } = pruneJobsByPlan(all, plan);
    if (removeIds.length > 0) {
      const batch = this.db.batch();
      for (const id of removeIds) {
        batch.delete(this.db.collection('job_snapshots').doc(id));
      }
      await batch.commit();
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
    const existingByVariant = new Map<string, PriceHistoryEntry[]>();
    for (const doc of existingSnap.docs) {
      const data = doc.data() as { variantId?: string; entries?: PriceHistoryEntry[] };
      if (data.variantId && Array.isArray(data.entries)) {
        existingByVariant.set(data.variantId, data.entries);
      }
    }

    const batch = this.db.batch();
    let writes = 0;
    for (const item of entries) {
      if (!Number.isFinite(item.price) || item.price <= 0) continue;
      const prev = (existingByVariant.get(item.variantId) ?? []).filter(
        (e) => new Date(e.observedAt).getTime() >= cutoffMs,
      );
      const last = prev[prev.length - 1];
      if (last && Math.abs(last.price - item.price) <= 0.001) continue;
      const nextEntries = [...prev, { price: item.price, observedAt: nowIso }].slice(-60);
      const docKey = `${this.docId(shop)}__${item.variantId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      batch.set(this.db.collection('price_history').doc(docKey), {
        shop,
        variantId: item.variantId,
        entries: nextEntries,
        expiresAtDate,
      });
      writes++;
      if (writes >= 450) break;
    }
    if (writes > 0) await batch.commit();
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
