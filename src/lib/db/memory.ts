import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Persona } from "@/contracts/common";
import {
  generateSyntheticDataset,
  type SyntheticDataset,
} from "../../../scripts/generate-synthetic";
import type {
  DbDish,
  DbDropPoint,
  DbEvalRun,
  DbHostel,
  DbKitchen,
  DbMilestone,
  DbPlan,
  DbPlanMeal,
  DbPool,
  DbPoolMember,
  DbReelMatch,
  DbRiderRun,
  DbShelfBag,
  DbSquad,
  DbSquadMember,
  DbStore,
  DbSubscription,
  DbSwipeSkipSignal,
  DbUser,
  DbWalletEntry,
  DbWindow,
  DbWindowOrder,
  UpdateUserPatch,
} from "./types";

function readFixtureJson<T>(filename: string): T | null {
  try {
    const filePath = path.join(process.cwd(), "fixtures", "synthetic", filename);
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) return null;
    return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf-8")) as T;
  } catch {
    return null;
  }
}

function loadInitialData(): SyntheticDataset {
  const dropPoints = readFixtureJson<DbDropPoint[]>("drop_points.json");
  const users = readFixtureJson<DbUser[]>("users.json");
  if (dropPoints && users) {
    return {
      seed: 20261218,
      anchorDate: "2026-12-18",
      hash: "from-fixtures",
      dropPoints,
      hostels: readFixtureJson<DbHostel[]>("hostels.json") ?? [],
      users,
      kitchens: readFixtureJson<DbKitchen[]>("kitchens.json") ?? [],
      dishes: readFixtureJson<DbDish[]>("dishes.json") ?? [],
      plans: readFixtureJson<DbPlan[]>("plans.json") ?? [],
      subscriptions: readFixtureJson<DbSubscription[]>("subscriptions.json") ?? [],
      planMeals: readFixtureJson<DbPlanMeal[]>("plan_meals.json") ?? [],
      walletLedger: readFixtureJson<DbWalletEntry[]>("wallet_ledger.json") ?? [],
      windows: readFixtureJson<DbWindow[]>("windows.json") ?? [],
      windowOrders: readFixtureJson<DbWindowOrder[]>("window_orders.json") ?? [],
      riderRuns: readFixtureJson<DbRiderRun[]>("rider_runs.json") ?? [],
      shelfBags: readFixtureJson<DbShelfBag[]>("shelf_bags.json") ?? [],
      pools: readFixtureJson<DbPool[]>("pools.json") ?? [],
      poolMembers: readFixtureJson<DbPoolMember[]>("pool_members.json") ?? [],
      squads: readFixtureJson<DbSquad[]>("squads.json") ?? [],
      squadMembers: readFixtureJson<DbSquadMember[]>("squad_members.json") ?? [],
      milestones: readFixtureJson<DbMilestone[]>("milestones.json") ?? [],
    };
  }
  return generateSyntheticDataset();
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryDb implements DbStore {
  public readonly mode = "memory" as const;

  private dropPoints: DbDropPoint[] = [];
  private hostels: DbHostel[] = [];
  private users: DbUser[] = [];
  private kitchens: DbKitchen[] = [];
  private dishes: DbDish[] = [];
  private plans: DbPlan[] = [];
  private subscriptions: DbSubscription[] = [];
  private planMeals: DbPlanMeal[] = [];
  private walletLedger: DbWalletEntry[] = [];
  private windows: DbWindow[] = [];
  private windowOrders: DbWindowOrder[] = [];
  private riderRuns: DbRiderRun[] = [];
  private shelfBags: DbShelfBag[] = [];
  private pools: DbPool[] = [];
  private poolMembers: DbPoolMember[] = [];
  private squads: DbSquad[] = [];
  private squadMembers: DbSquadMember[] = [];
  private milestones: DbMilestone[] = [];
  private skipSignals: DbSwipeSkipSignal[] = [];
  private reelMatches: DbReelMatch[] = [];
  private evalRuns: DbEvalRun[] = [];

  constructor(initial?: SyntheticDataset) {
    this.reset(initial);
  }

  public reset(initial?: SyntheticDataset): void {
    const ds = clone(initial ?? loadInitialData());
    this.dropPoints = ds.dropPoints;
    this.hostels = ds.hostels;
    this.users = ds.users;
    this.kitchens = ds.kitchens;
    this.dishes = ds.dishes;
    this.plans = ds.plans;
    this.subscriptions = ds.subscriptions;
    this.planMeals = ds.planMeals;
    this.walletLedger = ds.walletLedger;
    this.windows = ds.windows;
    this.windowOrders = ds.windowOrders;
    this.riderRuns = ds.riderRuns;
    this.shelfBags = ds.shelfBags;
    this.pools = ds.pools;
    this.poolMembers = ds.poolMembers;
    this.squads = ds.squads;
    this.squadMembers = ds.squadMembers;
    this.milestones = ds.milestones;
    this.skipSignals = [];
    this.reelMatches = [];
    this.evalRuns = [];
  }

  async getUserByPersona(persona: Persona): Promise<DbUser | null> {
    const u = this.users.find((x) => x.personaKey === persona);
    return u ? clone(u) : null;
  }

  async getUserById(id: string): Promise<DbUser | null> {
    const u = this.users.find((x) => x.id === id);
    return u ? clone(u) : null;
  }

  async listUsers(): Promise<DbUser[]> {
    return clone(this.users);
  }

  async updateUser(id: string, patch: UpdateUserPatch): Promise<DbUser> {
    const idx = this.users.findIndex((x) => x.id === id);
    if (idx === -1) throw new Error(`User not found: ${id}`);
    const updated: DbUser = {
      ...this.users[idx],
      ...(patch.year !== undefined ? { year: patch.year } : {}),
      ...(patch.residenceType !== undefined ? { residenceType: patch.residenceType } : {}),
      ...(patch.diet !== undefined ? { diet: patch.diet } : {}),
      ...(patch.proteinGoal !== undefined ? { proteinGoal: patch.proteinGoal } : {}),
      ...(patch.onboarded !== undefined ? { onboarded: patch.onboarded } : {}),
    };
    this.users[idx] = updated;
    return clone(updated);
  }

  async listDropPoints(): Promise<DbDropPoint[]> {
    return clone(this.dropPoints);
  }

  async listHostels(): Promise<DbHostel[]> {
    return clone(this.hostels);
  }

  async listPlans(): Promise<DbPlan[]> {
    return clone(this.plans);
  }

  async getPlanById(id: string): Promise<DbPlan | null> {
    const p = this.plans.find((x) => x.id === id);
    return p ? clone(p) : null;
  }

  async listSubscriptions(): Promise<DbSubscription[]> {
    return clone(this.subscriptions);
  }

  async getActiveOrLatestSubscription(userId: string): Promise<DbSubscription | null> {
    const userSubs = this.subscriptions.filter((s) => s.userId === userId);
    const active = userSubs.find((s) => s.status === "active" || s.status === "paused");
    const chosen = active ?? userSubs[userSubs.length - 1];
    return chosen ? clone(chosen) : null;
  }

  async createSubscription(sub: Omit<DbSubscription, "id">): Promise<DbSubscription> {
    const created: DbSubscription = { ...clone(sub), id: crypto.randomUUID() };
    this.subscriptions.push(created);
    return clone(created);
  }

  async updateSubscription(
    id: string,
    patch: Partial<Pick<DbSubscription, "status" | "endsOn" | "pausedUntil">>,
  ): Promise<DbSubscription> {
    const idx = this.subscriptions.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Subscription not found: ${id}`);
    const updated: DbSubscription = {
      ...this.subscriptions[idx],
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.endsOn !== undefined ? { endsOn: patch.endsOn } : {}),
      ...(patch.pausedUntil !== undefined ? { pausedUntil: patch.pausedUntil } : {}),
    };
    this.subscriptions[idx] = updated;
    return clone(updated);
  }

  async listPlanMeals(filter?: {
    subscriptionId?: string;
    userId?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<DbPlanMeal[]> {
    const filtered = this.planMeals.filter((m) => {
      if (filter?.subscriptionId && m.subscriptionId !== filter.subscriptionId) return false;
      if (filter?.userId && m.userId !== filter.userId) return false;
      if (filter?.fromDate && m.date < filter.fromDate) return false;
      if (filter?.toDate && m.date > filter.toDate) return false;
      return true;
    });
    return clone(filtered);
  }

  async getPlanMealById(id: string): Promise<DbPlanMeal | null> {
    const m = this.planMeals.find((x) => x.id === id);
    return m ? clone(m) : null;
  }

  async upsertPlanMeals(meals: DbPlanMeal[]): Promise<DbPlanMeal[]> {
    const saved: DbPlanMeal[] = [];
    for (const m of meals) {
      const idx = this.planMeals.findIndex(
        (existing) =>
          existing.id === m.id ||
          (existing.subscriptionId === m.subscriptionId && existing.date === m.date && existing.slot === m.slot),
      );
      if (idx === -1) {
        const created = clone({ ...m, id: m.id || crypto.randomUUID() });
        this.planMeals.push(created);
        saved.push(clone(created));
      } else {
        const updated = clone({ ...this.planMeals[idx], ...m, id: this.planMeals[idx].id });
        this.planMeals[idx] = updated;
        saved.push(clone(updated));
      }
    }
    return saved;
  }

  async updatePlanMeal(id: string, patch: Partial<DbPlanMeal>): Promise<DbPlanMeal> {
    const idx = this.planMeals.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error(`PlanMeal not found: ${id}`);
    const updated: DbPlanMeal = { ...this.planMeals[idx], ...clone(patch), id };
    this.planMeals[idx] = updated;
    return clone(updated);
  }

  async addSkipSignals(userId: string, dishIds: string[]): Promise<void> {
    const now = new Date().toISOString();
    for (const dishId of dishIds) {
      this.skipSignals.push({
        id: crypto.randomUUID(),
        userId,
        dishId,
        createdAt: now,
      });
    }
  }

  async listSkipSignals(userId: string): Promise<DbSwipeSkipSignal[]> {
    return clone(this.skipSignals.filter((s) => s.userId === userId));
  }

  async listWalletEntries(userId?: string): Promise<DbWalletEntry[]> {
    const list = userId ? this.walletLedger.filter((w) => w.userId === userId) : this.walletLedger;
    return clone(list);
  }

  async findWalletByIdempotencyKey(key: string): Promise<DbWalletEntry | null> {
    const found = this.walletLedger.find((w) => w.idempotencyKey === key);
    return found ? clone(found) : null;
  }

  async appendWalletEntry(entry: Omit<DbWalletEntry, "id">): Promise<DbWalletEntry> {
    if (entry.idempotencyKey) {
      const existing = await this.findWalletByIdempotencyKey(entry.idempotencyKey);
      if (existing) return existing;
    }
    const created: DbWalletEntry = { ...clone(entry), id: crypto.randomUUID() };
    this.walletLedger.push(created);
    return clone(created);
  }

  async listDishes(): Promise<DbDish[]> {
    return clone(this.dishes);
  }

  async getDishById(id: string): Promise<DbDish | null> {
    const d = this.dishes.find((x) => x.id === id);
    return d ? clone(d) : null;
  }

  async listKitchens(): Promise<DbKitchen[]> {
    return clone(this.kitchens);
  }

  async getKitchenById(id: string): Promise<DbKitchen | null> {
    const k = this.kitchens.find((x) => x.id === id);
    return k ? clone(k) : null;
  }

  async createKitchen(kitchen: Omit<DbKitchen, "id">): Promise<DbKitchen> {
    const created: DbKitchen = { ...clone(kitchen), id: crypto.randomUUID() };
    this.kitchens.push(created);
    return clone(created);
  }

  async updateKitchen(id: string, patch: Partial<DbKitchen>): Promise<DbKitchen> {
    const idx = this.kitchens.findIndex((k) => k.id === id);
    if (idx === -1) throw new Error(`Kitchen not found: ${id}`);
    const updated: DbKitchen = { ...this.kitchens[idx], ...clone(patch), id };
    this.kitchens[idx] = updated;
    return clone(updated);
  }

  async listMilestones(userId: string): Promise<DbMilestone[]> {
    return clone(this.milestones.filter((m) => m.userId === userId));
  }

  async listWindows(): Promise<DbWindow[]> {
    return clone(this.windows);
  }

  async listWindowOrders(): Promise<DbWindowOrder[]> {
    return clone(this.windowOrders);
  }

  async listRiderRuns(): Promise<DbRiderRun[]> {
    return clone(this.riderRuns);
  }

  async listShelfBags(): Promise<DbShelfBag[]> {
    return clone(this.shelfBags);
  }

  async listPools(): Promise<DbPool[]> {
    return clone(this.pools);
  }

  async listPoolMembers(): Promise<DbPoolMember[]> {
    return clone(this.poolMembers);
  }

  async listSquads(): Promise<DbSquad[]> {
    return clone(this.squads);
  }

  async listSquadMembers(): Promise<DbSquadMember[]> {
    return clone(this.squadMembers);
  }

  async recordReelMatch(match: Omit<DbReelMatch, "id" | "createdAt">): Promise<DbReelMatch> {
    const created: DbReelMatch = {
      ...clone(match),
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.reelMatches.push(created);
    return clone(created);
  }

  async listReelMatches(): Promise<DbReelMatch[]> {
    return clone(this.reelMatches);
  }

  async recordEvalRun(run: Omit<DbEvalRun, "id">): Promise<DbEvalRun> {
    const created: DbEvalRun = { ...clone(run), id: crypto.randomUUID() };
    this.evalRuns.push(created);
    return clone(created);
  }

  async getLatestEvalRun(): Promise<DbEvalRun | null> {
    const last = this.evalRuns[this.evalRuns.length - 1];
    return last ? clone(last) : null;
  }
}
