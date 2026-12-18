import type { Diet, Persona, ResidenceType } from "@/contracts/common";
import type {
  DbDish,
  DbDropPoint,
  DbHostel,
  DbKitchen,
  DbMilestone,
  DbPlan,
  DbPlanMeal,
  DbPool,
  DbPoolMember,
  DbRiderRun,
  DbShelfBag,
  DbSquad,
  DbSquadMember,
  DbSubscription,
  DbUser,
  DbWalletEntry,
  DbWindow,
  DbWindowOrder,
} from "../../../scripts/generate-synthetic";

export type {
  DbDish,
  DbDropPoint,
  DbHostel,
  DbKitchen,
  DbMilestone,
  DbPlan,
  DbPlanMeal,
  DbPool,
  DbPoolMember,
  DbRiderRun,
  DbShelfBag,
  DbSquad,
  DbSquadMember,
  DbSubscription,
  DbUser,
  DbWalletEntry,
  DbWindow,
  DbWindowOrder,
};

export interface DbSwipeSkipSignal {
  id: string;
  userId: string;
  dishId: string;
  createdAt: string;
}

export interface DbReelMatch {
  id: string;
  userId: string;
  inputKind: "screenshot" | "link" | "caption";
  outcome: "same_restaurant" | "nearby_match" | "dineout" | "recipe" | "no_food" | "unsure";
  dishName: string | null;
  restaurantName: string | null;
  confidence: number;
  createdAt: string;
}

export interface DbEvalRun {
  id: string;
  runAt: string;
  total: number;
  inventedDishRate: number;
  violationRate: number;
  successRate: number;
  avgToolCalls: number;
  avgLatencyMs: number;
  costPaise: number;
  report: Record<string, unknown>;
}

export interface UpdateUserPatch {
  year?: number | null;
  residenceType?: ResidenceType;
  diet?: Diet;
  proteinGoal?: boolean;
  onboarded?: boolean;
}

export interface DbStore {
  readonly mode: "memory" | "supabase";

  // Users & Personas
  getUserByPersona(persona: Persona): Promise<DbUser | null>;
  getUserById(id: string): Promise<DbUser | null>;
  listUsers(): Promise<DbUser[]>;
  updateUser(id: string, patch: UpdateUserPatch): Promise<DbUser>;

  // Drop points & Hostels
  listDropPoints(): Promise<DbDropPoint[]>;
  listHostels(): Promise<DbHostel[]>;

  // Plans & Subscriptions
  listPlans(): Promise<DbPlan[]>;
  getPlanById(id: string): Promise<DbPlan | null>;
  listSubscriptions(): Promise<DbSubscription[]>;
  getActiveOrLatestSubscription(userId: string): Promise<DbSubscription | null>;
  createSubscription(sub: Omit<DbSubscription, "id">): Promise<DbSubscription>;
  updateSubscription(
    id: string,
    patch: Partial<Pick<DbSubscription, "status" | "endsOn" | "pausedUntil">>,
  ): Promise<DbSubscription>;

  // Plan Meals & Swipe Signals
  listPlanMeals(filter?: { subscriptionId?: string; userId?: string; fromDate?: string; toDate?: string }): Promise<DbPlanMeal[]>;
  getPlanMealById(id: string): Promise<DbPlanMeal | null>;
  upsertPlanMeals(meals: DbPlanMeal[]): Promise<DbPlanMeal[]>;
  updatePlanMeal(id: string, patch: Partial<DbPlanMeal>): Promise<DbPlanMeal>;
  addSkipSignals(userId: string, dishIds: string[]): Promise<void>;
  listSkipSignals(userId: string): Promise<DbSwipeSkipSignal[]>;

  // Wallet Ledger (append-only)
  listWalletEntries(userId?: string): Promise<DbWalletEntry[]>;
  findWalletByIdempotencyKey(key: string): Promise<DbWalletEntry | null>;
  appendWalletEntry(entry: Omit<DbWalletEntry, "id">): Promise<DbWalletEntry>;

  // Dishes & Kitchens
  listDishes(): Promise<DbDish[]>;
  getDishById(id: string): Promise<DbDish | null>;
  listKitchens(): Promise<DbKitchen[]>;
  getKitchenById(id: string): Promise<DbKitchen | null>;
  createKitchen(kitchen: Omit<DbKitchen, "id">): Promise<DbKitchen>;
  updateKitchen(id: string, patch: Partial<DbKitchen>): Promise<DbKitchen>;

  // Milestones, Wrapped & Ops aggregates
  listMilestones(userId: string): Promise<DbMilestone[]>;
  listWindows(): Promise<DbWindow[]>;
  listWindowOrders(): Promise<DbWindowOrder[]>;
  listRiderRuns(): Promise<DbRiderRun[]>;
  listShelfBags(): Promise<DbShelfBag[]>;
  listPools(): Promise<DbPool[]>;
  listPoolMembers(): Promise<DbPoolMember[]>;
  listSquads(): Promise<DbSquad[]>;
  listSquadMembers(): Promise<DbSquadMember[]>;

  // Cross-domain recording helpers (used by Pruthvi P3.5/P3.6 when ready)
  recordReelMatch(match: Omit<DbReelMatch, "id" | "createdAt">): Promise<DbReelMatch>;
  listReelMatches(): Promise<DbReelMatch[]>;
  recordEvalRun(run: Omit<DbEvalRun, "id">): Promise<DbEvalRun>;
  getLatestEvalRun(): Promise<DbEvalRun | null>;
}
