import type { Diet, Persona } from "@/contracts/common";
import { BatchPreview } from "@/contracts/engine";
import type {
  PicksRequest,
  PlanMeal,
  PlanWeek,
  Subscription,
  SubscriptionAction,
} from "@/contracts/engine";
import { ApiError } from "@/lib/api/respond";
import {
  getDb,
  getUserForPersona,
  toPlanContract,
  toSubscriptionContract,
  type DbDish,
  type DbPlanMeal,
  type DbUser,
} from "@/lib/db";
import type { z } from "zod";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toIstDateString(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function isoWeekFromDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function mondayOfIsoWeek(week: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!match) throw new ApiError("BAD_REQUEST", `Invalid ISO week format: ${week}`, 400);
  const year = Number(match[1]);
  const weekNum = Number(match[2]);
  if (weekNum < 1 || weekNum > 53) throw new ApiError("BAD_REQUEST", `Invalid ISO week number: ${week}`, 400);

  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * 86400000);
  const targetMonday = new Date(week1Monday.getTime() + (weekNum - 1) * 7 * 86400000);
  return targetMonday.toISOString().slice(0, 10);
}

/**
 * Picks for week W close on the Wednesday of week W-1 at 20:00:00 IST.
 */
export function getPicksDeadlineForWeek(week: string): string {
  const monday = mondayOfIsoWeek(week);
  const priorWednesday = addDays(monday, -5);
  return `${priorWednesday}T20:00:00+05:30`;
}

export function getNextWednesday8PmIst(now: Date): string {
  const istDate = toIstDateString(now);
  const [y, m, d] = istDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=Sun..3=Wed..6=Sat
  const daysUntilWed = (3 - dow + 7) % 7;
  const candidateDate = addDays(istDate, daysUntilWed);
  const candidateIso = `${candidateDate}T20:00:00+05:30`;
  if (now.getTime() <= new Date(candidateIso).getTime()) {
    return candidateIso;
  }
  return `${addDays(candidateDate, 7)}T20:00:00+05:30`;
}

export function dishMatchesDiet(dish: DbDish, diet: Diet): boolean {
  if (diet === "jain") return dish.dietTags.includes("jain");
  if (diet === "vegan") return dish.dietTags.includes("vegan");
  if (diet === "veg") {
    return dish.dietTags.includes("veg") || dish.dietTags.includes("jain") || dish.dietTags.includes("vegan");
  }
  if (diet === "egg") {
    return !dish.dietTags.includes("nonveg");
  }
  return true;
}

export function selectRotationDish(
  dishes: DbDish[],
  diet: Diet,
  tier: "basic" | "protein",
  seedIndex: number,
): DbDish | null {
  const compatible = dishes.filter((d) => dishMatchesDiet(d, diet) && d.nutritionSource !== "none");
  const pool =
    tier === "protein"
      ? compatible.filter((d) => (d.proteinG ?? 0) >= 20)
      : compatible;
  const effective = pool.length > 0 ? pool : compatible.length > 0 ? compatible : dishes;
  if (effective.length === 0) return null;
  return effective[seedIndex % effective.length];
}

export async function subscribePersona(
  persona: Persona,
  planId: string,
  now = new Date(),
): Promise<{ subscription: Subscription; plan: ReturnType<typeof toPlanContract>; mealsCreated: number }> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const plan = await db.getPlanById(planId);
  if (!plan) throw new ApiError("NOT_FOUND", `Plan not found: ${planId}`, 404);

  // Cancel any prior active/paused subscription cleanly if switching tiers
  const existing = await db.getActiveOrLatestSubscription(user.id);
  if (existing && (existing.status === "active" || existing.status === "paused")) {
    await db.updateSubscription(existing.id, { status: "cancelled" });
  }

  const startsOn = toIstDateString(now);
  const endsOn = addDays(startsOn, 30);

  const sub = await db.createSubscription({
    userId: user.id,
    planId: plan.id,
    status: "active",
    lockedPricePerMealPaise: plan.pricePerMealPaise,
    startsOn,
    endsOn,
    pausedUntil: null,
    isSynthetic: false,
  });

  const dishes = await db.listDishes();
  const slots: Array<"lunch" | "dinner"> = plan.slots === "lunch_dinner" ? ["lunch", "dinner"] : ["dinner"];
  const generatedMeals: DbPlanMeal[] = [];
  let seq = 0;

  for (let offset = 0; offset <= 30; offset++) {
    const dateStr = addDays(startsOn, offset);
    const dow = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;

    for (const slot of slots) {
      const slotStartsAt = `${dateStr}T${slot === "lunch" ? "13:00:00" : "20:00:00"}+05:30`;
      if (new Date(slotStartsAt).getTime() <= now.getTime()) continue;
      const dish = selectRotationDish(dishes, user.diet, plan.tier, seq++);
      generatedMeals.push({
        id: "",
        subscriptionId: sub.id,
        userId: user.id,
        dropPointId: user.dropPointId,
        date: dateStr,
        slot,
        slotStartsAt,
        dishId: dish?.id ?? null,
        dishName: dish?.name ?? "Chef Rotation Meal",
        kitchenName: dish?.kitchenName ?? "Campus Kitchen",
        pricePaise: plan.pricePerMealPaise,
        status: "planned",
        skippedAt: null,
        isSynthetic: false,
      });
    }
  }

  const saved = await db.upsertPlanMeals(generatedMeals);

  return {
    subscription: toSubscriptionContract(sub),
    plan: toPlanContract(plan),
    mealsCreated: saved.length,
  };
}

export async function getSubscriptionForPersona(persona: Persona) {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const sub = await db.getActiveOrLatestSubscription(user.id);
  if (!sub) return { subscription: null, plan: null };
  const plan = await db.getPlanById(sub.planId);
  return {
    subscription: toSubscriptionContract(sub),
    plan: plan ? toPlanContract(plan) : null,
  };
}

export async function updateSubscriptionForPersona(
  persona: Persona,
  input: z.infer<typeof SubscriptionAction>,
  now = new Date(),
) {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const sub = await db.getActiveOrLatestSubscription(user.id);
  if (!sub) throw new ApiError("NOT_FOUND", "No subscription found for persona", 404);

  const today = toIstDateString(now);

  if (input.action === "pause") {
    if (sub.status === "cancelled") {
      throw new ApiError("CONFLICT", "Cannot pause a cancelled subscription", 409);
    }
    const pauseUntil = input.until ?? addDays(today, 7);
    if (pauseUntil <= today) {
      throw new ApiError("BAD_REQUEST", "Pause end date must be in the future", 400);
    }
    const pauseDays = Math.max(
      1,
      Math.round((new Date(`${pauseUntil}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86400000),
    );
    const newEndsOn = addDays(sub.endsOn, pauseDays);
    const updated = await db.updateSubscription(sub.id, {
      status: "paused",
      pausedUntil: pauseUntil,
      endsOn: newEndsOn,
    });

    // Carry forward planned meals falling in the pause window by pauseDays
    const meals = await db.listPlanMeals({ subscriptionId: sub.id });
    for (const m of meals) {
      if (m.status === "planned" && m.date >= today && m.date < pauseUntil) {
        const shiftedDate = addDays(m.date, pauseDays);
        const slotTime = m.slot === "lunch" ? "13:00:00" : "20:00:00";
        await db.updatePlanMeal(m.id, {
          date: shiftedDate,
          slotStartsAt: `${shiftedDate}T${slotTime}+05:30`,
        });
      }
    }

    return { subscription: toSubscriptionContract(updated), refundPaise: 0 };
  }

  if (input.action === "resume") {
    if (sub.status !== "paused") {
      throw new ApiError("CONFLICT", "Subscription is not paused", 409);
    }
    const updated = await db.updateSubscription(sub.id, {
      status: "active",
      pausedUntil: null,
    });
    return { subscription: toSubscriptionContract(updated), refundPaise: 0 };
  }

  // Cancel: pro-rata refund for remaining planned meals as credit
  if (sub.status === "cancelled") {
    return { subscription: toSubscriptionContract(sub), refundPaise: 0 };
  }

  const meals = await db.listPlanMeals({ subscriptionId: sub.id });
  const remainingPlanned = meals.filter(
    (m) => m.status === "planned" && new Date(m.slotStartsAt).getTime() > now.getTime(),
  );
  const refundPaise = remainingPlanned.length * sub.lockedPricePerMealPaise;

  for (const m of remainingPlanned) {
    await db.updatePlanMeal(m.id, { status: "skipped", skippedAt: now.toISOString() });
  }

  const updated = await db.updateSubscription(sub.id, {
    status: "cancelled",
    pausedUntil: null,
  });

  if (refundPaise > 0) {
    await db.appendWalletEntry({
      userId: user.id,
      amountPaise: refundPaise,
      kind: "refund",
      refId: sub.id,
      idempotencyKey: `cancel-refund-${sub.id}`,
      metadata: {
        cancelledMeals: remainingPlanned.length,
        pricePerMealPaise: sub.lockedPricePerMealPaise,
      },
      expiresAt: `${addDays(today, 60)}T23:59:59+05:30`,
      createdAt: now.toISOString(),
      isSynthetic: false,
    });
  }

  return { subscription: toSubscriptionContract(updated), refundPaise };
}

function toPlanMealContract(m: DbPlanMeal, dishById: Map<string, DbDish>): PlanMeal {
  const dish = m.dishId ? dishById.get(m.dishId) : undefined;
  return {
    id: m.id,
    date: m.date,
    slot: m.slot,
    slotStartsAt: m.slotStartsAt,
    dishId: m.dishId,
    dishName: m.dishName ?? dish?.name ?? null,
    kitchenName: m.kitchenName ?? dish?.kitchenName ?? null,
    pricePaise: m.pricePaise,
    status: m.status,
  };
}

export async function getPlanWeekForPersona(
  persona: Persona,
  requestedWeek?: string,
  now = new Date(),
): Promise<PlanWeek> {
  const db = getDb();
  const user: DbUser = await getUserForPersona(persona);
  const todayIst = toIstDateString(now);
  const week = requestedWeek ?? isoWeekFromDate(todayIst);
  const monday = mondayOfIsoWeek(week);
  const sunday = addDays(monday, 6);
  const picksCloseAt = getPicksDeadlineForWeek(week);
  const picksOpen = now.getTime() <= new Date(picksCloseAt).getTime();

  const [userMeals, allWeekMeals, dishes] = await Promise.all([
    db.listPlanMeals({ userId: user.id, fromDate: monday, toDate: sunday }),
    db.listPlanMeals({ fromDate: monday, toDate: sunday }),
    db.listDishes(),
  ]);

  const dishById = new Map(dishes.map((d) => [d.id, d]));
  const sortedMeals = [...userMeals]
    .sort((a, b) => (a.date === b.date ? (a.slot === "lunch" ? -1 : 1) : a.date.localeCompare(b.date)))
    .map((m) => toPlanMealContract(m, dishById));

  // Aggregate per drop-point per slot booked counts (exclude skipped/late_skip)
  const counts = new Map<string, z.infer<typeof BatchPreview>>();
  for (const m of allWeekMeals) {
    if (!m.dropPointId) continue;
    if (m.status === "skipped" || m.status === "late_skip") continue;
    const key = `${m.dropPointId}:${m.date}:${m.slot}`;
    const existing = counts.get(key);
    if (existing) {
      existing.booked += 1;
      existing.belowMinimum = existing.booked < 8;
    } else {
      counts.set(key, {
        dropPointId: m.dropPointId,
        date: m.date,
        slot: m.slot,
        booked: 1,
        belowMinimum: true,
      });
    }
  }

  return {
    week,
    picksCloseAt,
    picksOpen,
    meals: sortedMeals,
    batches: Array.from(counts.values()).sort((a, b) =>
      a.date === b.date ? a.dropPointId.localeCompare(b.dropPointId) : a.date.localeCompare(b.date),
    ),
  };
}

export async function savePlanWeekPicks(
  persona: Persona,
  input: z.infer<typeof PicksRequest>,
  now = new Date(),
) {
  const db = getDb();
  const user = await getUserForPersona(persona);

  // Store swipe-left skip signals even if no picks are provided
  if (input.signals.length > 0) {
    await db.addSkipSignals(
      user.id,
      input.signals.map((s) => s.dishId),
    );
  }

  if (input.picks.length === 0) {
    return { updatedCount: 0, signalsRecorded: input.signals.length };
  }

  const sub = await db.getActiveOrLatestSubscription(user.id);
  if (!sub || sub.status === "cancelled") {
    throw new ApiError("CONFLICT", "Active Hostel Pass subscription required before picking meals", 409);
  }
  const plan = await db.getPlanById(sub.planId);
  const pricePaise = sub.lockedPricePerMealPaise || plan?.pricePerMealPaise || 9900;

  // Validate Wednesday 8 PM IST cutoff per pick's ISO week
  for (const pick of input.picks) {
    const week = isoWeekFromDate(pick.date);
    const deadline = getPicksDeadlineForWeek(week);
    if (now.getTime() > new Date(deadline).getTime()) {
      throw new ApiError(
        "PICKS_CLOSED",
        `Picks for ${week} closed on Wednesday 8:00 PM IST. Next deadline: ${getNextWednesday8PmIst(now)}`,
        409,
        { week, closedAt: deadline, nextDeadlineAt: getNextWednesday8PmIst(now) },
      );
    }
  }

  const dishes = await db.listDishes();
  const dishMap = new Map(dishes.map((d) => [d.id, d]));

  const toUpsert: DbPlanMeal[] = [];
  for (const pick of input.picks) {
    const dish = dishMap.get(pick.dishId);
    if (!dish) {
      throw new ApiError("NOT_FOUND", `Dish not found: ${pick.dishId}`, 404);
    }
    if (!dishMatchesDiet(dish, user.diet)) {
      throw new ApiError("BAD_REQUEST", `Dish "${dish.name}" does not match ${user.diet} diet`, 400);
    }
    const slotStartsAt = `${pick.date}T${pick.slot === "lunch" ? "13:00:00" : "20:00:00"}+05:30`;
    toUpsert.push({
      id: "",
      subscriptionId: sub.id,
      userId: user.id,
      dropPointId: user.dropPointId,
      date: pick.date,
      slot: pick.slot,
      slotStartsAt,
      dishId: dish.id,
      dishName: dish.name,
      kitchenName: dish.kitchenName,
      pricePaise,
      status: "planned",
      skippedAt: null,
      isSynthetic: false,
    });
  }

  const saved = await db.upsertPlanMeals(toUpsert);
  return {
    updatedCount: saved.length,
    signalsRecorded: input.signals.length,
  };
}
