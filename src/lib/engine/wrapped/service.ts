import type { Persona } from "@/contracts/common";
import type { Milestone, Wrapped } from "@/contracts/engine";
import type { Order } from "@/contracts/swiggy";
import { getDb, getUserForPersona } from "@/lib/db";
import { ECONOMICS_CONSTANTS } from "@/lib/engine/economics/constants";
import { toIstDateString } from "@/lib/engine/plans/service";
import { getGateway } from "@/lib/swiggy/gateway";

const MILESTONE_ORDER_FLOOR_PAISE = 14900; // ₹149 minimum order floor per P4.4

async function safeListGatewayOrders(persona: Persona, limit = 50): Promise<Order[]> {
  try {
    return await getGateway(persona).listOrders({ limit });
  } catch {
    return [];
  }
}

export async function getWrappedForPersona(
  persona: Persona,
  requestedMonth?: string,
  now = new Date(),
): Promise<Wrapped> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const month = requestedMonth ?? toIstDateString(now).slice(0, 7);

  const [allMeals, allWallet, dishes, userMilestones, windowOrders, gatewayOrders] = await Promise.all([
    db.listPlanMeals(),
    db.listWalletEntries(),
    db.listDishes(),
    db.listMilestones(user.id),
    db.listWindowOrders(),
    safeListGatewayOrders(persona, 50),
  ]);

  const dishMap = new Map(dishes.map((d) => [d.id, d]));

  const userMonthMeals = allMeals.filter(
    (m) =>
      m.userId === user.id &&
      m.date.startsWith(month) &&
      (m.status === "delivered" || m.status === "planned"),
  );
  const userMonthOrders = windowOrders.filter(
    (o) => o.userId === user.id && o.createdAt.startsWith(month),
  );
  const userGatewayMonthOrders = gatewayOrders.filter(
    (o) => o.placedAt.startsWith(month) && o.status !== "CANCELLED",
  );

  const totalUserInteractions =
    userMonthMeals.length + userMonthOrders.length + userGatewayMonthOrders.length;
  const campusFallback = totalUserInteractions < 2;

  const monthDeliveredMeals = allMeals.filter(
    (m) => m.date.startsWith(month) && m.status === "delivered",
  );
  const targetMeals = campusFallback
    ? monthDeliveredMeals.length > 0
      ? monthDeliveredMeals
      : allMeals.filter((m) => m.status === "delivered")
    : userMonthMeals;

  const targetWallet = campusFallback
    ? allWallet.filter((w) => w.createdAt.startsWith(month))
    : allWallet.filter((w) => w.userId === user.id && w.createdAt.startsWith(month));

  const passMeals = targetMeals.length;
  const dishCounts = new Map<string, number>();
  let proteinTotalG = 0;

  for (const m of targetMeals) {
    const dish = m.dishId ? dishMap.get(m.dishId) : undefined;
    const name = m.dishName ?? dish?.name;
    if (name) dishCounts.set(name, (dishCounts.get(name) ?? 0) + 1);
    proteinTotalG += dish?.proteinG ?? 22;
  }

  if (!campusFallback) {
    for (const order of userGatewayMonthOrders) {
      for (const item of order.items) {
        dishCounts.set(item.name, (dishCounts.get(item.name) ?? 0) + item.quantity);
        proteinTotalG += 18 * item.quantity;
      }
    }
  }

  let topDish: string | null = null;
  let topCount = 0;
  for (const [name, cnt] of dishCounts.entries()) {
    if (cnt > topCount) {
      topCount = cnt;
      topDish = name;
    }
  }

  if (campusFallback && !topDish) {
    const fallbackAll = allMeals.filter((m) => m.status === "delivered");
    const counts = new Map<string, number>();
    for (const m of fallbackAll) {
      if (m.dishName) counts.set(m.dishName, (counts.get(m.dishName) ?? 0) + 1);
    }
    for (const [name, cnt] of counts.entries()) {
      if (cnt > topCount) {
        topCount = cnt;
        topDish = name;
      }
    }
  }

  // Savings vs ordering solo: platform fee + single delivery avoided per batched Pass meal
  const perMealSavedPaise =
    ECONOMICS_CONSTANTS.platformFeeInclGstPaise.value +
    ECONOMICS_CONSTANTS.singleDeliveryCostPaise.value;
  const savedVsSoloPaise = passMeals * perMealSavedPaise;

  const creditEarnedPaise = targetWallet
    .filter((w) => w.kind === "skip_credit" || w.kind === "late_skip_credit" || w.kind === "refund")
    .reduce((sum, w) => sum + Math.max(0, w.amountPaise), 0);

  const creditUsedPaise = targetWallet
    .filter((w) => w.kind === "redeem_food" || w.kind === "redeem_dineout")
    .reduce((sum, w) => sum + Math.abs(w.amountPaise), 0);

  // Compute campus percentile among synthetic students
  const mealsPerUser = new Map<string, number>();
  for (const m of allMeals) {
    if (m.date.startsWith(month) && m.status === "delivered") {
      mealsPerUser.set(m.userId, (mealsPerUser.get(m.userId) ?? 0) + 1);
    }
  }
  const countsArr = Array.from(mealsPerUser.values());
  const userScore = campusFallback ? 0 : userMonthMeals.length + userGatewayMonthOrders.length;
  const belowCount = countsArr.filter((c) => c <= userScore).length;
  const campusPercentile =
    campusFallback || countsArr.length === 0
      ? null
      : Math.round((belowCount / countsArr.length) * 100);

  const nextMilestoneObj = userMilestones.find((m) => m.unlockedAt === null) ?? userMilestones[0] ?? null;

  return {
    month,
    campusFallback,
    topDish,
    passMeals,
    proteinTotalG: Math.round(proteinTotalG),
    savedVsSoloPaise,
    creditEarnedPaise,
    creditUsedPaise,
    campusPercentile,
    nextMilestone: nextMilestoneObj
      ? `${nextMilestoneObj.title} (${nextMilestoneObj.progress}/${nextMilestoneObj.target})`
      : null,
  };
}

export async function getMilestonesForPersona(
  persona: Persona,
  ordersOverride?: Array<{ amountPaise: number; items: Array<{ name: string }> }>,
): Promise<Milestone[]> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const [seeded, meals, windowOrders, gatewayOrders] = await Promise.all([
    db.listMilestones(user.id),
    db.listPlanMeals({ userId: user.id }),
    db.listWindowOrders(),
    ordersOverride ? Promise.resolve([] as Order[]) : safeListGatewayOrders(persona, 100),
  ]);

  const deliveredPassMeals = meals.filter((m) => m.status === "delivered").length;

  // Enforce ₹149 minimum order floor for order-based milestones
  const eligibleWindowOrders = windowOrders.filter(
    (o) => o.userId === user.id && o.amountPaise >= MILESTONE_ORDER_FLOOR_PAISE,
  );
  const eligibleGatewayBiryani = gatewayOrders.filter(
    (o) =>
      o.status !== "CANCELLED" &&
      o.totalPaise >= MILESTONE_ORDER_FLOOR_PAISE &&
      o.items.some((i) => i.name.toLowerCase().includes("biryani")),
  ).length;
  const eligibleOverrideBiryani = (ordersOverride ?? []).filter(
    (o) =>
      o.amountPaise >= MILESTONE_ORDER_FLOOR_PAISE &&
      o.items.some((i) => i.name.toLowerCase().includes("biryani")),
  ).length;

  const seededBiryani = seeded.find((m) => m.kind === "biryani_15");
  const seededStreak = seeded.find((m) => m.kind === "streak_7");
  const seededPass10 = seeded.find((m) => m.kind === "pass_10");

  const biryaniProgress = Math.min(
    15,
    ordersOverride
      ? eligibleOverrideBiryani
      : Math.max(eligibleGatewayBiryani, seededBiryani?.progress ?? eligibleWindowOrders.length),
  );
  const streakProgress = seededStreak?.progress ?? Math.min(7, deliveredPassMeals);
  const pass10Progress = Math.min(10, Math.max(seededPass10?.progress ?? 0, deliveredPassMeals));

  const nowIso = new Date().toISOString();

  return [
    {
      id: seededBiryani?.id ?? `ms-biryani-${user.id}`,
      kind: "biryani_15",
      title: "15th biryani this year",
      progress: biryaniProgress,
      target: 15,
      rewardText: "15% off next biryani (orders ≥ ₹149)",
      unlockedAt: biryaniProgress >= 15 ? (seededBiryani?.unlockedAt ?? nowIso) : null,
    },
    {
      id: seededStreak?.id ?? `ms-streak-${user.id}`,
      kind: "streak_7",
      title: "7-day streak",
      progress: streakProgress,
      target: 7,
      rewardText: "Surprise campus treat",
      unlockedAt: streakProgress >= 7 ? (seededStreak?.unlockedAt ?? nowIso) : null,
    },
    {
      id: seededPass10?.id ?? `ms-pass10-${user.id}`,
      kind: "pass_10",
      title: "10 Pass meals",
      progress: pass10Progress,
      target: 10,
      rewardText: "Free dessert on next order",
      unlockedAt: pass10Progress >= 10 ? (seededPass10?.unlockedAt ?? nowIso) : null,
    },
  ];
}
