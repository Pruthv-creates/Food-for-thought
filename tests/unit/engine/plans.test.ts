import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetMemoryDb } from "@/lib/db";
import {
  getPicksDeadlineForWeek,
  getPlanWeekForPersona,
  savePlanWeekPicks,
  subscribePersona,
  updateSubscriptionForPersona,
} from "@/lib/engine/plans/service";
import { evaluateFifoLedger, skipMealForPersona } from "@/lib/engine/wallet/service";

describe("plans, subscriptions & weekly picks (P4.2)", () => {
  beforeEach(() => {
    resetMemoryDb();
  });

  it("T4: subscribes Riya to Protein tier and auto-fills veg meals", async () => {
    const plans = await getDb().listPlans();
    const proteinLd = plans.find((p) => p.tier === "protein" && p.slots === "lunch_dinner");
    expect(proteinLd).toBeDefined();

    const now = new Date("2026-12-18T10:00:00+05:30");
    const res = await subscribePersona("riya", proteinLd!.id, now);
    expect(res.subscription.status).toBe("active");
    expect(res.mealsCreated).toBeGreaterThan(10);

    const meals = await getDb().listPlanMeals({ subscriptionId: res.subscription.id });
    const dishes = await getDb().listDishes();
    const dishMap = new Map(dishes.map((d) => [d.id, d]));

    for (const m of meals) {
      const dish = m.dishId ? dishMap.get(m.dishId) : undefined;
      expect(dish).toBeDefined();
      expect(dish!.dietTags.some((t) => t === "veg" || t === "jain" || t === "vegan")).toBe(true);
    }
  });

  it("auto-fills strictly Jain meals for Meera", async () => {
    const plans = await getDb().listPlans();
    const basicLd = plans.find((p) => p.tier === "basic" && p.slots === "lunch_dinner")!;
    const now = new Date("2026-12-18T10:00:00+05:30");
    const res = await subscribePersona("meera", basicLd.id, now);

    const meals = await getDb().listPlanMeals({ subscriptionId: res.subscription.id });
    const dishes = await getDb().listDishes();
    const dishMap = new Map(dishes.map((d) => [d.id, d]));

    for (const m of meals) {
      const dish = m.dishId ? dishMap.get(m.dishId) : undefined;
      expect(dish?.dietTags.includes("jain")).toBe(true);
    }
  });

  it("enforces Wednesday 8 PM IST picks cutoff and records swipe skip signals", async () => {
    const plans = await getDb().listPlans();
    const proteinLd = plans.find((p) => p.tier === "protein" && p.slots === "lunch_dinner")!;
    const subNow = new Date("2026-12-14T10:00:00+05:30"); // Mon W51
    await subscribePersona("riya", proteinLd.id, subNow);

    // 2026-W52 starts Mon 2026-12-21, so deadline is Wed 2026-12-16T20:00:00+05:30
    expect(getPicksDeadlineForWeek("2026-W52")).toBe("2026-12-16T20:00:00+05:30");

    const dishes = await getDb().listDishes();
    const vegDish = dishes.find((d) => d.dietTags.includes("veg") && d.nutritionSource !== "none")!;

    // Before cutoff -> succeeds
    const beforeCutoff = new Date("2026-12-16T19:55:00+05:30");
    const okRes = await savePlanWeekPicks(
      "riya",
      {
        picks: [{ date: "2026-12-21", slot: "lunch", dishId: vegDish.id }],
        signals: [{ dishId: "skipped-dish-1", signal: "skip" }],
      },
      beforeCutoff,
    );
    expect(okRes.updatedCount).toBe(1);
    expect(okRes.signalsRecorded).toBe(1);

    // After cutoff -> 409 PICKS_CLOSED
    const afterCutoff = new Date("2026-12-16T20:05:00+05:30");
    await expect(
      savePlanWeekPicks(
        "riya",
        {
          picks: [{ date: "2026-12-22", slot: "lunch", dishId: vegDish.id }],
          signals: [],
        },
        afterCutoff,
      ),
    ).rejects.toMatchObject({ code: "PICKS_CLOSED", status: 409 });
  });

  it("carries paused meals forward and refunds remaining meals pro-rata on cancel", async () => {
    const plans = await getDb().listPlans();
    const proteinLd = plans.find((p) => p.tier === "protein" && p.slots === "lunch_dinner")!;
    const now = new Date("2026-12-14T10:00:00+05:30");
    const subRes = await subscribePersona("riya", proteinLd.id, now);
    const originalEndsOn = subRes.subscription.endsOn;

    const pauseRes = await updateSubscriptionForPersona(
      "riya",
      { action: "pause", until: "2026-12-21" },
      now,
    );
    expect(pauseRes.subscription.status).toBe("paused");
    expect(pauseRes.subscription.endsOn > originalEndsOn).toBe(true);

    const resumeRes = await updateSubscriptionForPersona("riya", { action: "resume" }, now);
    expect(resumeRes.subscription.status).toBe("active");

    const user = (await getDb().getUserByPersona("riya"))!;
    const beforeBal = evaluateFifoLedger(await getDb().listWalletEntries(user.id), now).balancePaise;

    const cancelRes = await updateSubscriptionForPersona("riya", { action: "cancel" }, now);
    expect(cancelRes.subscription.status).toBe("cancelled");
    expect(cancelRes.refundPaise).toBeGreaterThan(0);

    const afterBal = evaluateFifoLedger(await getDb().listWalletEntries(user.id), now).balancePaise;
    expect(afterBal - beforeBal).toBe(cancelRes.refundPaise);
  });

  it("returns drop-point batch previews with belowMinimum flags", async () => {
    const week = await getPlanWeekForPersona("riya", "2026-W51", new Date("2026-12-18T10:00:00+05:30"));
    expect(week.batches.length).toBeGreaterThan(0);
    for (const b of week.batches) {
      expect(b.belowMinimum).toBe(b.booked < 8);
    }
  });

  describe("fixes from the PR #9 merge (D-040)", () => {
    const now = new Date("2026-12-14T10:00:00+05:30");
    const planOf = async (tier: "basic" | "protein", slots = "lunch_dinner") =>
      (await getDb().listPlans()).find((p) => p.tier === tier && p.slots === slots)!;
    const mealsOf = (subscriptionId: string) => getDb().listPlanMeals({ subscriptionId });

    it("a pause moves every meal to its own free weekday and loses none", async () => {
      const { subscription } = await subscribePersona("riya", (await planOf("protein")).id, now);
      const before = await mealsOf(subscription.id);
      const paused = await updateSubscriptionForPersona("riya", { action: "pause", until: "2026-12-19" }, now);
      const after = await mealsOf(subscription.id);

      expect(after).toHaveLength(before.length);
      expect(new Set(after.map((m) => `${m.date}:${m.slot}`)).size).toBe(after.length);
      for (const m of after) {
        expect(m.date >= "2026-12-19").toBe(true);
        expect([0, 6]).not.toContain(new Date(`${m.date}T00:00:00Z`).getUTCDay());
        expect(m.slotStartsAt.startsWith(m.date)).toBe(true);
        expect(m.date <= paused.subscription.endsOn).toBe(true);
      }
    });

    it("switching tier refunds the old plan and shows one meal per slot", async () => {
      const first = await subscribePersona("riya", (await planOf("protein")).id, now);
      const user = (await getDb().getUserByPersona("riya"))!;
      const before = evaluateFifoLedger(await getDb().listWalletEntries(user.id), now).balancePaise;
      await subscribePersona("riya", (await planOf("basic")).id, now);
      const after = evaluateFifoLedger(await getDb().listWalletEntries(user.id), now).balancePaise;
      expect(after - before).toBe(first.mealsCreated * first.plan.pricePerMealPaise);

      const week = await getPlanWeekForPersona("riya", "2026-W52", now);
      expect(week.meals).toHaveLength(10);
      expect(week.meals.every((m) => m.status === "planned")).toBe(true);

      // The refunded meals do not count as the student's own skips
      const skip = await skipMealForPersona("riya", week.meals[0].id, now);
      expect(skip.suggestSmallerPlan).toBe(false);
    });

    it("schedules exactly the meals the plan sells", async () => {
      for (const plan of await getDb().listPlans()) {
        resetMemoryDb();
        const { mealsCreated, subscription } = await subscribePersona("riya", plan.id, now);
        expect(mealsCreated).toBe(plan.mealsPerMonth);
        const meals = await mealsOf(subscription.id);
        expect(meals.every((m) => m.date <= subscription.endsOn)).toBe(true);
      }
    });

    it("refuses the plan you already have", async () => {
      const plan = await planOf("basic");
      await subscribePersona("riya", plan.id, now);
      await expect(subscribePersona("riya", plan.id, now)).rejects.toMatchObject({ status: 409 });
    });

    it("a skipped meal cannot be picked again, and picks cannot add meals", async () => {
      await subscribePersona("riya", (await planOf("basic", "dinner_only")).id, now);
      const week = await getPlanWeekForPersona("riya", "2026-W52", now);
      const meal = week.meals[0];
      await skipMealForPersona("riya", meal.id, now);
      const pick = (date: string, slot: "lunch" | "dinner") =>
        savePlanWeekPicks("riya", { picks: [{ date, slot, dishId: meal.dishId! }], signals: [] }, now);

      await expect(pick(meal.date, "dinner")).rejects.toMatchObject({ status: 409 });
      await expect(pick("2026-12-22", "lunch")).rejects.toMatchObject({ status: 409 });
      await expect(pick("2026-12-26", "dinner")).rejects.toMatchObject({ status: 409 });
      expect((await pick("2026-12-22", "dinner")).updatedCount).toBe(1);
    });
  });
});
