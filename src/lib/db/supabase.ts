import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Persona } from "@/contracts/common";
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

function assertOk<T>(data: T | null, error: { message: string } | null, context: string): T {
  if (error) throw new Error(`[supabase:${context}] ${error.message}`);
  if (data === null) throw new Error(`[supabase:${context}] unexpected null response`);
  return data;
}

export function createSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== "undefined" && !process.env.VITEST) {
    throw new Error("Supabase service-role client must never run in the browser");
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for DB_MODE=supabase");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapUser(r: Record<string, unknown>): DbUser {
  return {
    id: String(r.id),
    name: String(r.name),
    year: r.year === null || r.year === undefined ? null : Number(r.year),
    residenceType: r.residence_type as DbUser["residenceType"],
    diet: r.diet as DbUser["diet"],
    proteinGoal: Boolean(r.protein_goal),
    hostelId: r.hostel_id ? String(r.hostel_id) : null,
    dropPointId: r.drop_point_id ? String(r.drop_point_id) : null,
    studentVerified: Boolean(r.student_verified),
    onboarded: Boolean(r.onboarded),
    personaKey: (r.persona_key as Persona | null) ?? null,
    isSynthetic: Boolean(r.is_synthetic),
  };
}

function mapKitchen(r: Record<string, unknown>): DbKitchen {
  return {
    id: String(r.id),
    name: String(r.name),
    fssaiNumber: r.fssai_number ? String(r.fssai_number) : null,
    licenceTier: (r.licence_tier as DbKitchen["licenceTier"]) ?? null,
    status: r.status as DbKitchen["status"],
    dailyCap: Number(r.daily_cap),
    rating: r.rating === null || r.rating === undefined ? null : Number(r.rating),
    safetyComplaints7d: Number(r.safety_complaints_7d ?? 0),
    isSynthetic: Boolean(r.is_synthetic),
  };
}

function mapPlan(r: Record<string, unknown>): DbPlan {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    tier: r.tier as DbPlan["tier"],
    slots: r.slots as DbPlan["slots"],
    mealsPerMonth: Number(r.meals_per_month),
    pricePerMealPaise: Number(r.price_per_meal_paise),
    passFeePaise: Number(r.pass_fee_paise),
    isSynthetic: Boolean(r.is_synthetic),
  };
}

function mapSubscription(r: Record<string, unknown>): DbSubscription {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    planId: String(r.plan_id),
    status: r.status as DbSubscription["status"],
    lockedPricePerMealPaise: Number(r.locked_price_per_meal_paise),
    startsOn: String(r.starts_on),
    endsOn: String(r.ends_on),
    pausedUntil: r.paused_until ? String(r.paused_until) : null,
    isSynthetic: Boolean(r.is_synthetic),
  };
}

function mapWallet(r: Record<string, unknown>): DbWalletEntry {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    amountPaise: Number(r.amount_paise),
    kind: r.kind as DbWalletEntry["kind"],
    refId: r.ref_id ? String(r.ref_id) : null,
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
    metadata: (r.metadata as Record<string, unknown>) ?? {},
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    createdAt: String(r.created_at),
    isSynthetic: Boolean(r.is_synthetic),
  };
}

export class SupabaseDb implements DbStore {
  public readonly mode = "supabase" as const;
  private readonly sb: SupabaseClient;

  constructor(client?: SupabaseClient) {
    this.sb = client ?? createSupabaseAdminClient();
  }

  async getUserByPersona(persona: Persona): Promise<DbUser | null> {
    const { data, error } = await this.sb.from("users").select("*").eq("persona_key", persona).maybeSingle();
    if (error) throw new Error(`[supabase:getUserByPersona] ${error.message}`);
    return data ? mapUser(data) : null;
  }

  async getUserById(id: string): Promise<DbUser | null> {
    const { data, error } = await this.sb.from("users").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[supabase:getUserById] ${error.message}`);
    return data ? mapUser(data) : null;
  }

  async listUsers(): Promise<DbUser[]> {
    const { data, error } = await this.sb.from("users").select("*");
    return assertOk(data, error, "listUsers").map(mapUser);
  }

  async updateUser(id: string, patch: UpdateUserPatch): Promise<DbUser> {
    const row: Record<string, unknown> = {};
    if (patch.year !== undefined) row.year = patch.year;
    if (patch.residenceType !== undefined) row.residence_type = patch.residenceType;
    if (patch.diet !== undefined) row.diet = patch.diet;
    if (patch.proteinGoal !== undefined) row.protein_goal = patch.proteinGoal;
    if (patch.onboarded !== undefined) row.onboarded = patch.onboarded;
    const { data, error } = await this.sb.from("users").update(row).eq("id", id).select("*").single();
    return mapUser(assertOk(data, error, "updateUser"));
  }

  async listDropPoints(): Promise<DbDropPoint[]> {
    const { data, error } = await this.sb.from("drop_points").select("*");
    return assertOk(data, error, "listDropPoints").map((r) => ({
      id: String(r.id),
      name: String(r.name),
      kind: r.kind as DbDropPoint["kind"],
      lat: Number(r.lat),
      lng: Number(r.lng),
      capacity: Number(r.capacity),
      staffed: Boolean(r.staffed),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listHostels(): Promise<DbHostel[]> {
    const { data, error } = await this.sb.from("hostels").select("*");
    return assertOk(data, error, "listHostels").map((r) => ({
      id: String(r.id),
      name: String(r.name),
      lat: Number(r.lat),
      lng: Number(r.lng),
      residents: Number(r.residents),
      dropPointId: String(r.drop_point_id),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listPlans(): Promise<DbPlan[]> {
    const { data, error } = await this.sb.from("plans").select("*");
    return assertOk(data, error, "listPlans").map(mapPlan);
  }

  async getPlanById(id: string): Promise<DbPlan | null> {
    const { data, error } = await this.sb.from("plans").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[supabase:getPlanById] ${error.message}`);
    return data ? mapPlan(data) : null;
  }

  async listSubscriptions(): Promise<DbSubscription[]> {
    const { data, error } = await this.sb.from("subscriptions").select("*");
    return assertOk(data, error, "listSubscriptions").map(mapSubscription);
  }

  async getActiveOrLatestSubscription(userId: string): Promise<DbSubscription | null> {
    const { data, error } = await this.sb
      .from("subscriptions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`[supabase:getActiveOrLatestSubscription] ${error.message}`);
    if (!data || data.length === 0) return null;
    const active = data.find((r) => r.status === "active" || r.status === "paused") ?? data[0];
    return mapSubscription(active);
  }

  async createSubscription(sub: Omit<DbSubscription, "id">): Promise<DbSubscription> {
    const { data, error } = await this.sb
      .from("subscriptions")
      .insert({
        user_id: sub.userId,
        plan_id: sub.planId,
        status: sub.status,
        locked_price_per_meal_paise: sub.lockedPricePerMealPaise,
        starts_on: sub.startsOn,
        ends_on: sub.endsOn,
        paused_until: sub.pausedUntil,
        is_synthetic: sub.isSynthetic,
      })
      .select("*")
      .single();
    return mapSubscription(assertOk(data, error, "createSubscription"));
  }

  async updateSubscription(
    id: string,
    patch: Partial<Pick<DbSubscription, "status" | "endsOn" | "pausedUntil">>,
  ): Promise<DbSubscription> {
    const row: Record<string, unknown> = {};
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.endsOn !== undefined) row.ends_on = patch.endsOn;
    if (patch.pausedUntil !== undefined) row.paused_until = patch.pausedUntil;
    const { data, error } = await this.sb.from("subscriptions").update(row).eq("id", id).select("*").single();
    return mapSubscription(assertOk(data, error, "updateSubscription"));
  }

  async listPlanMeals(filter?: {
    subscriptionId?: string;
    userId?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<DbPlanMeal[]> {
    let q = this.sb.from("plan_meals").select("*, dishes(name, kitchens(name))");
    if (filter?.subscriptionId) q = q.eq("subscription_id", filter.subscriptionId);
    if (filter?.userId) q = q.eq("user_id", filter.userId);
    if (filter?.fromDate) q = q.gte("date", filter.fromDate);
    if (filter?.toDate) q = q.lte("date", filter.toDate);
    const { data, error } = await q;
    return assertOk(data, error, "listPlanMeals").map((r) => {
      const dish = r.dishes as { name?: string; kitchens?: { name?: string } | null } | null;
      return {
        id: String(r.id),
        subscriptionId: String(r.subscription_id),
        userId: String(r.user_id),
        dropPointId: r.drop_point_id ? String(r.drop_point_id) : null,
        date: String(r.date),
        slot: r.slot as DbPlanMeal["slot"],
        slotStartsAt: String(r.slot_starts_at),
        dishId: r.dish_id ? String(r.dish_id) : null,
        dishName: dish?.name ?? null,
        kitchenName: dish?.kitchens?.name ?? null,
        pricePaise: Number(r.price_paise),
        status: r.status as DbPlanMeal["status"],
        skippedAt: r.skipped_at ? String(r.skipped_at) : null,
        isSynthetic: Boolean(r.is_synthetic),
      };
    });
  }

  async getPlanMealById(id: string): Promise<DbPlanMeal | null> {
    const { data, error } = await this.sb.from("plan_meals").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[supabase:getPlanMealById] ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      subscriptionId: String(data.subscription_id),
      userId: String(data.user_id),
      dropPointId: data.drop_point_id ? String(data.drop_point_id) : null,
      date: String(data.date),
      slot: data.slot as DbPlanMeal["slot"],
      slotStartsAt: String(data.slot_starts_at),
      dishId: data.dish_id ? String(data.dish_id) : null,
      dishName: null,
      kitchenName: null,
      pricePaise: Number(data.price_paise),
      status: data.status as DbPlanMeal["status"],
      skippedAt: data.skipped_at ? String(data.skipped_at) : null,
      isSynthetic: Boolean(data.is_synthetic),
    };
  }

  async upsertPlanMeals(meals: DbPlanMeal[]): Promise<DbPlanMeal[]> {
    if (meals.length === 0) return [];
    const rows = meals.map((m) => ({
      ...(m.id ? { id: m.id } : {}),
      subscription_id: m.subscriptionId,
      user_id: m.userId,
      drop_point_id: m.dropPointId,
      date: m.date,
      slot: m.slot,
      slot_starts_at: m.slotStartsAt,
      dish_id: m.dishId,
      price_paise: m.pricePaise,
      status: m.status,
      skipped_at: m.skippedAt,
      is_synthetic: m.isSynthetic,
    }));
    const { data, error } = await this.sb
      .from("plan_meals")
      .upsert(rows, { onConflict: "subscription_id,date,slot" })
      .select("*");
    return assertOk(data, error, "upsertPlanMeals").map((r, idx) => ({
      id: String(r.id),
      subscriptionId: String(r.subscription_id),
      userId: String(r.user_id),
      dropPointId: r.drop_point_id ? String(r.drop_point_id) : null,
      date: String(r.date),
      slot: r.slot as DbPlanMeal["slot"],
      slotStartsAt: String(r.slot_starts_at),
      dishId: r.dish_id ? String(r.dish_id) : null,
      dishName: meals[idx]?.dishName ?? null,
      kitchenName: meals[idx]?.kitchenName ?? null,
      pricePaise: Number(r.price_paise),
      status: r.status as DbPlanMeal["status"],
      skippedAt: r.skipped_at ? String(r.skipped_at) : null,
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async updatePlanMeal(id: string, patch: Partial<DbPlanMeal>): Promise<DbPlanMeal> {
    const row: Record<string, unknown> = {};
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.skippedAt !== undefined) row.skipped_at = patch.skippedAt;
    if (patch.dishId !== undefined) row.dish_id = patch.dishId;
    if (patch.date !== undefined) row.date = patch.date;
    if (patch.slotStartsAt !== undefined) row.slot_starts_at = patch.slotStartsAt;
    const { data, error } = await this.sb.from("plan_meals").update(row).eq("id", id).select("*").single();
    const r = assertOk(data, error, "updatePlanMeal");
    return {
      id: String(r.id),
      subscriptionId: String(r.subscription_id),
      userId: String(r.user_id),
      dropPointId: r.drop_point_id ? String(r.drop_point_id) : null,
      date: String(r.date),
      slot: r.slot as DbPlanMeal["slot"],
      slotStartsAt: String(r.slot_starts_at),
      dishId: r.dish_id ? String(r.dish_id) : null,
      dishName: patch.dishName ?? null,
      kitchenName: patch.kitchenName ?? null,
      pricePaise: Number(r.price_paise),
      status: r.status as DbPlanMeal["status"],
      skippedAt: r.skipped_at ? String(r.skipped_at) : null,
      isSynthetic: Boolean(r.is_synthetic),
    };
  }

  async addSkipSignals(userId: string, dishIds: string[]): Promise<void> {
    if (dishIds.length === 0) return;
    const { error } = await this.sb
      .from("swipe_skip_signals")
      .insert(dishIds.map((dishId) => ({ user_id: userId, dish_id: dishId })));
    if (error) throw new Error(`[supabase:addSkipSignals] ${error.message}`);
  }

  async listSkipSignals(userId: string): Promise<DbSwipeSkipSignal[]> {
    const { data, error } = await this.sb.from("swipe_skip_signals").select("*").eq("user_id", userId);
    return assertOk(data, error, "listSkipSignals").map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      dishId: String(r.dish_id),
      createdAt: String(r.created_at),
    }));
  }

  async listWalletEntries(userId?: string): Promise<DbWalletEntry[]> {
    let q = this.sb.from("wallet_ledger").select("*").order("created_at", { ascending: true });
    if (userId) q = q.eq("user_id", userId);
    const { data, error } = await q;
    return assertOk(data, error, "listWalletEntries").map(mapWallet);
  }

  async findWalletByIdempotencyKey(key: string): Promise<DbWalletEntry | null> {
    const { data, error } = await this.sb
      .from("wallet_ledger")
      .select("*")
      .eq("idempotency_key", key)
      .maybeSingle();
    if (error) throw new Error(`[supabase:findWalletByIdempotencyKey] ${error.message}`);
    return data ? mapWallet(data) : null;
  }

  async appendWalletEntry(entry: Omit<DbWalletEntry, "id">): Promise<DbWalletEntry> {
    const { data, error } = await this.sb
      .from("wallet_ledger")
      .insert({
        user_id: entry.userId,
        amount_paise: entry.amountPaise,
        kind: entry.kind,
        ref_id: entry.refId,
        idempotency_key: entry.idempotencyKey,
        metadata: entry.metadata,
        expires_at: entry.expiresAt,
        created_at: entry.createdAt,
        is_synthetic: entry.isSynthetic,
      })
      .select("*")
      .single();
    return mapWallet(assertOk(data, error, "appendWalletEntry"));
  }

  async listDishes(): Promise<DbDish[]> {
    const { data, error } = await this.sb.from("dishes").select("*, kitchens(name)");
    return assertOk(data, error, "listDishes").map((r) => {
      const kitchen = r.kitchens as { name?: string } | null;
      return {
        id: String(r.id),
        source: r.source as DbDish["source"],
        swiggyRestaurantId: r.swiggy_restaurant_id ? String(r.swiggy_restaurant_id) : null,
        swiggyItemId: r.swiggy_item_id ? String(r.swiggy_item_id) : null,
        kitchenId: r.kitchen_id ? String(r.kitchen_id) : null,
        kitchenName: kitchen?.name ?? "Campus Kitchen",
        name: String(r.name),
        pricePaise: Number(r.price_paise),
        originalPricePaise: r.original_price_paise === null ? null : Number(r.original_price_paise),
        proteinG: r.protein_g === null ? null : Number(r.protein_g),
        kcal: r.kcal === null ? null : Number(r.kcal),
        dietTags: (r.diet_tags as DbDish["dietTags"]) ?? [],
        nutritionSource: r.nutrition_source as DbDish["nutritionSource"],
        imageHint: r.image_hint ? String(r.image_hint) : null,
        distanceKm: Number(r.distance_km ?? 1.2),
        isSynthetic: Boolean(r.is_synthetic),
      };
    });
  }

  async getDishById(id: string): Promise<DbDish | null> {
    const list = await this.listDishes();
    return list.find((d) => d.id === id) ?? null;
  }

  async listKitchens(): Promise<DbKitchen[]> {
    const { data, error } = await this.sb.from("kitchens").select("*");
    return assertOk(data, error, "listKitchens").map(mapKitchen);
  }

  async getKitchenById(id: string): Promise<DbKitchen | null> {
    const { data, error } = await this.sb.from("kitchens").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[supabase:getKitchenById] ${error.message}`);
    return data ? mapKitchen(data) : null;
  }

  async createKitchen(kitchen: Omit<DbKitchen, "id">): Promise<DbKitchen> {
    const { data, error } = await this.sb
      .from("kitchens")
      .insert({
        name: kitchen.name,
        fssai_number: kitchen.fssaiNumber,
        licence_tier: kitchen.licenceTier,
        status: kitchen.status,
        daily_cap: kitchen.dailyCap,
        rating: kitchen.rating,
        safety_complaints_7d: kitchen.safetyComplaints7d,
        is_synthetic: kitchen.isSynthetic,
      })
      .select("*")
      .single();
    return mapKitchen(assertOk(data, error, "createKitchen"));
  }

  async updateKitchen(id: string, patch: Partial<DbKitchen>): Promise<DbKitchen> {
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.fssaiNumber !== undefined) row.fssai_number = patch.fssaiNumber;
    if (patch.licenceTier !== undefined) row.licence_tier = patch.licenceTier;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.dailyCap !== undefined) row.daily_cap = patch.dailyCap;
    if (patch.rating !== undefined) row.rating = patch.rating;
    if (patch.safetyComplaints7d !== undefined) row.safety_complaints_7d = patch.safetyComplaints7d;
    const { data, error } = await this.sb.from("kitchens").update(row).eq("id", id).select("*").single();
    return mapKitchen(assertOk(data, error, "updateKitchen"));
  }

  async listMilestones(userId: string): Promise<DbMilestone[]> {
    const { data, error } = await this.sb.from("milestones").select("*").eq("user_id", userId);
    return assertOk(data, error, "listMilestones").map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      kind: String(r.kind),
      title: String(r.title),
      progress: Number(r.progress),
      target: Number(r.target),
      rewardText: String(r.reward_text),
      unlockedAt: r.unlocked_at ? String(r.unlocked_at) : null,
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listWindows(): Promise<DbWindow[]> {
    const { data, error } = await this.sb.from("windows").select("*");
    return assertOk(data, error, "listWindows").map((r) => ({
      id: String(r.id),
      dropPointId: String(r.drop_point_id),
      label: String(r.label),
      slotAt: String(r.slot_at),
      cutoffAt: String(r.cutoff_at),
      status: r.status as DbWindow["status"],
      minOrders: Number(r.min_orders),
      windowFeePaise: Number(r.window_fee_paise),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listWindowOrders(): Promise<DbWindowOrder[]> {
    const { data, error } = await this.sb.from("window_orders").select("*");
    return assertOk(data, error, "listWindowOrders").map((r) => ({
      id: String(r.id),
      windowId: String(r.window_id),
      userId: String(r.user_id),
      restaurantId: String(r.restaurant_id),
      amountPaise: Number(r.amount_paise),
      status: String(r.status),
      isSynthetic: Boolean(r.is_synthetic),
      createdAt: String(r.created_at),
    }));
  }

  async listRiderRuns(): Promise<DbRiderRun[]> {
    const { data, error } = await this.sb.from("rider_runs").select("*");
    return assertOk(data, error, "listRiderRuns").map((r) => ({
      id: String(r.id),
      windowId: r.window_id ? String(r.window_id) : null,
      batchRef: String(r.batch_ref),
      riderName: String(r.rider_name),
      status: r.status as DbRiderRun["status"],
      guaranteedPayPaise: Number(r.guaranteed_pay_paise),
      ordersCount: Number(r.orders_count),
      startedAt: r.started_at ? String(r.started_at) : null,
      droppedAt: r.dropped_at ? String(r.dropped_at) : null,
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listShelfBags(): Promise<DbShelfBag[]> {
    const { data, error } = await this.sb.from("shelf_bags").select("*");
    return assertOk(data, error, "listShelfBags").map((r) => ({
      id: String(r.id),
      dropPointId: String(r.drop_point_id),
      orderRef: String(r.order_ref),
      userId: String(r.user_id),
      otp: String(r.otp),
      compartment: r.compartment ? String(r.compartment) : null,
      status: r.status as DbShelfBag["status"],
      placedAt: String(r.placed_at),
      holdUntil: String(r.hold_until),
      collectedAt: r.collected_at ? String(r.collected_at) : null,
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listPools(): Promise<DbPool[]> {
    const { data, error } = await this.sb.from("pools").select("*");
    return assertOk(data, error, "listPools").map((r) => ({
      id: String(r.id),
      hostId: String(r.host_id),
      hostelId: String(r.hostel_id),
      restaurantId: String(r.restaurant_id),
      restaurantName: String(r.restaurant_name),
      expiresAt: String(r.expires_at),
      status: r.status as DbPool["status"],
      tier: Number(r.tier),
      createdAt: String(r.created_at),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listPoolMembers(): Promise<DbPoolMember[]> {
    const { data, error } = await this.sb.from("pool_members").select("*");
    return assertOk(data, error, "listPoolMembers").map((r) => ({
      poolId: String(r.pool_id),
      userId: String(r.user_id),
      alias: String(r.alias),
      amountPaise: Number(r.amount_paise),
      paid: Boolean(r.paid),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listSquads(): Promise<DbSquad[]> {
    const { data, error } = await this.sb.from("squads").select("*");
    return assertOk(data, error, "listSquads").map((r) => ({
      id: String(r.id),
      hostId: String(r.host_id),
      dineoutRestaurantId: String(r.dineout_restaurant_id),
      restaurantName: String(r.restaurant_name),
      slotAt: String(r.slot_at),
      occasion: String(r.occasion),
      status: r.status as DbSquad["status"],
      depositPerHeadPaise: Number(r.deposit_per_head_paise),
      billPaise: r.bill_paise === null ? null : Number(r.bill_paise),
      discountPct: Number(r.discount_pct),
      createdAt: String(r.created_at),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async listSquadMembers(): Promise<DbSquadMember[]> {
    const { data, error } = await this.sb.from("squad_members").select("*");
    return assertOk(data, error, "listSquadMembers").map((r) => ({
      squadId: String(r.squad_id),
      userId: String(r.user_id),
      isStudent: Boolean(r.is_student),
      sharePaise: r.share_paise === null ? null : Number(r.share_paise),
      paid: Boolean(r.paid),
      arrived: Boolean(r.arrived),
      isSynthetic: Boolean(r.is_synthetic),
    }));
  }

  async recordReelMatch(match: Omit<DbReelMatch, "id" | "createdAt">): Promise<DbReelMatch> {
    const { data, error } = await this.sb
      .from("reel_matches")
      .insert({
        user_id: match.userId,
        input_kind: match.inputKind,
        outcome: match.outcome,
        dish_name: match.dishName,
        restaurant_name: match.restaurantName,
        confidence: match.confidence,
      })
      .select("*")
      .single();
    const r = assertOk(data, error, "recordReelMatch");
    return {
      id: String(r.id),
      userId: String(r.user_id),
      inputKind: r.input_kind as DbReelMatch["inputKind"],
      outcome: r.outcome as DbReelMatch["outcome"],
      dishName: r.dish_name ? String(r.dish_name) : null,
      restaurantName: r.restaurant_name ? String(r.restaurant_name) : null,
      confidence: Number(r.confidence),
      createdAt: String(r.created_at),
    };
  }

  async listReelMatches(): Promise<DbReelMatch[]> {
    const { data, error } = await this.sb.from("reel_matches").select("*");
    return assertOk(data, error, "listReelMatches").map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      inputKind: r.input_kind as DbReelMatch["inputKind"],
      outcome: r.outcome as DbReelMatch["outcome"],
      dishName: r.dish_name ? String(r.dish_name) : null,
      restaurantName: r.restaurant_name ? String(r.restaurant_name) : null,
      confidence: Number(r.confidence),
      createdAt: String(r.created_at),
    }));
  }

  async recordEvalRun(run: Omit<DbEvalRun, "id">): Promise<DbEvalRun> {
    const { data, error } = await this.sb
      .from("eval_runs")
      .insert({
        run_at: run.runAt,
        total: run.total,
        invented_dish_rate: run.inventedDishRate,
        violation_rate: run.violationRate,
        success_rate: run.successRate,
        avg_tool_calls: run.avgToolCalls,
        avg_latency_ms: run.avgLatencyMs,
        cost_paise: run.costPaise,
        report: run.report,
      })
      .select("*")
      .single();
    const r = assertOk(data, error, "recordEvalRun");
    return {
      id: String(r.id),
      runAt: String(r.run_at),
      total: Number(r.total),
      inventedDishRate: Number(r.invented_dish_rate),
      violationRate: Number(r.violation_rate),
      successRate: Number(r.success_rate),
      avgToolCalls: Number(r.avg_tool_calls),
      avgLatencyMs: Number(r.avg_latency_ms),
      costPaise: Number(r.cost_paise),
      report: (r.report as Record<string, unknown>) ?? {},
    };
  }

  async getLatestEvalRun(): Promise<DbEvalRun | null> {
    const { data, error } = await this.sb
      .from("eval_runs")
      .select("*")
      .order("run_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`[supabase:getLatestEvalRun] ${error.message}`);
    if (!data) return null;
    return {
      id: String(data.id),
      runAt: String(data.run_at),
      total: Number(data.total),
      inventedDishRate: Number(data.invented_dish_rate),
      violationRate: Number(data.violation_rate),
      successRate: Number(data.success_rate),
      avgToolCalls: Number(data.avg_tool_calls),
      avgLatencyMs: Number(data.avg_latency_ms),
      costPaise: Number(data.cost_paise),
      report: (data.report as Record<string, unknown>) ?? {},
    };
  }
}
