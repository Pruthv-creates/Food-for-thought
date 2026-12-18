import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetMemoryDb } from "@/lib/db";
import {
  getPicksDeadlineForWeek,
  getPlanWeekForPersona,
  savePlanWeekPicks,
  subscribePersona,
  updateSubscriptionForPersona,
} from "@/lib/engine/plans/service";
import { evaluateFifoLedger } from "@/lib/engine/wallet/service";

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
});
