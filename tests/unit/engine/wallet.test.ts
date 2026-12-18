import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetMemoryDb } from "@/lib/db";
import { subscribePersona } from "@/lib/engine/plans/service";
import {
  evaluateFifoLedger,
  expireCredits,
  getWalletSummaryForPersona,
  redeemWalletForPersona,
  skipMealForPersona,
} from "@/lib/engine/wallet/service";

describe("skip credits, wallet ledger & redemption (P4.3)", () => {
  beforeEach(() => {
    resetMemoryDb();
  });

  it("T5 & T6: awards 100% credit >=12h ahead, 50% <12h ahead, rejects after start, and flags 5th skip", async () => {
    const plans = await getDb().listPlans();
    const proteinLd = plans.find((p) => p.tier === "protein" && p.slots === "lunch_dinner")!;
    const subNow = new Date("2026-12-14T08:00:00+05:30");
    const sub = await subscribePersona("riya", proteinLd.id, subNow);
    const meals = (await getDb().listPlanMeals({ subscriptionId: sub.subscription.id })).sort((a, b) =>
      a.slotStartsAt.localeCompare(b.slotStartsAt),
    );

    // T5: Skip >= 12h ahead -> 100% credit
    const meal0 = meals[0];
    const twentyHoursBefore = new Date(new Date(meal0.slotStartsAt).getTime() - 20 * 3600000);
    const earlyRes = await skipMealForPersona("riya", meal0.id, twentyHoursBefore);
    expect(earlyRes.kind).toBe("skip_credit");
    expect(earlyRes.creditPaise).toBe(proteinLd.pricePerMealPaise);
    expect(earlyRes.suggestSmallerPlan).toBe(false);

    // T6: Skip < 12h ahead -> 50% credit
    const meal1 = meals[1];
    const sixHoursBefore = new Date(new Date(meal1.slotStartsAt).getTime() - 6 * 3600000);
    const lateRes = await skipMealForPersona("riya", meal1.id, sixHoursBefore);
    expect(lateRes.kind).toBe("late_skip_credit");
    expect(lateRes.creditPaise).toBe(Math.round(proteinLd.pricePerMealPaise * 0.5));

    // After slot start -> 409
    const meal2 = meals[2];
    const afterStart = new Date(new Date(meal2.slotStartsAt).getTime() + 60000);
    await expect(skipMealForPersona("riya", meal2.id, afterStart)).rejects.toMatchObject({ status: 409 });

    // Skip 3 more in the same week to reach 5 skips -> suggestSmallerPlan: true
    const sameWeekMeals = meals.slice(3, 6);
    for (let i = 0; i < sameWeekMeals.length; i++) {
      const m = sameWeekMeals[i];
      const t = new Date(new Date(m.slotStartsAt).getTime() - 24 * 3600000);
      const r = await skipMealForPersona("riya", m.id, t);
      expect(r.suggestSmallerPlan).toBe(i === 2);
    }
  });

  it("T7 & T8: caps redemption at 50%, applies +20% Dineout boost only for 3+ guests, and is idempotent", async () => {
    const now = new Date("2026-12-18T12:00:00+05:30");
    const summaryBefore = await getWalletSummaryForPersona("riya", now);
    expect(summaryBefore.balancePaise).toBe(35700); // ₹357 seeded for Riya

    // T7: ₹200 order with ₹357 balance -> max ₹100 applied
    const r1 = await redeemWalletForPersona(
      "riya",
      { target: "food", orderAmountPaise: 20000, idempotencyKey: "idem-food-001" },
      now,
    );
    expect(r1.appliedPaise).toBe(10000);
    expect(r1.boostPaise).toBe(0);
    expect(r1.remainingBalancePaise).toBe(25700);

    // Idempotent repeat returns same result without deducting again
    const r1Repeat = await redeemWalletForPersona(
      "riya",
      { target: "food", orderAmountPaise: 20000, idempotencyKey: "idem-food-001" },
      now,
    );
    expect(r1Repeat).toEqual(r1);

    // T8 setup: grant extra credit so Riya can redeem ₹400 on ₹800 Dineout order
    const riya = (await getDb().getUserByPersona("riya"))!;
    await getDb().appendWalletEntry({
      userId: riya.id,
      amountPaise: 20000,
      kind: "skip_credit",
      refId: "extra-credit",
      idempotencyKey: null,
      metadata: {},
      expiresAt: "2027-02-15T23:59:59+05:30",
      createdAt: now.toISOString(),
      isSynthetic: false,
    });

    // Dineout with 2 guests -> NO boost
    const rNoBoost = await redeemWalletForPersona(
      "riya",
      { target: "dineout", orderAmountPaise: 10000, guests: 2, idempotencyKey: "idem-dine-2g" },
      now,
    );
    expect(rNoBoost.appliedPaise).toBe(5000);
    expect(rNoBoost.boostPaise).toBe(0);

    // T8: Redeem ₹400 on ₹800 Dineout with 4 guests -> ₹480 value (₹400 + ₹80 boost)
    const rBoost = await redeemWalletForPersona(
      "riya",
      { target: "dineout", orderAmountPaise: 80000, guests: 4, idempotencyKey: "idem-dine-4g" },
      now,
    );
    expect(rBoost.appliedPaise).toBe(40000);
    expect(rBoost.boostPaise).toBe(8000);
    expect(rBoost.appliedPaise + rBoost.boostPaise).toBe(48000);

    const ledger = await getDb().listWalletEntries(riya.id);
    const boostRow = ledger.find((e) => e.kind === "boost");
    expect(boostRow?.metadata?.swiggySharePaise).toBe(4000);
    expect(boostRow?.metadata?.restaurantSharePaise).toBe(4000);
  });

  it("consumes credits FIFO and expires credits after 60 days", async () => {
    const db = getDb();
    const kabir = (await db.getUserByPersona("kabir"))!;
    const t0 = new Date("2026-12-01T10:00:00+05:30");
    await db.appendWalletEntry({
      userId: kabir.id,
      amountPaise: 10000,
      kind: "skip_credit",
      refId: "lot-old",
      idempotencyKey: null,
      metadata: {},
      expiresAt: "2027-01-30T23:59:59+05:30",
      createdAt: t0.toISOString(),
      isSynthetic: false,
    });
    await db.appendWalletEntry({
      userId: kabir.id,
      amountPaise: 15000,
      kind: "skip_credit",
      refId: "lot-new",
      idempotencyKey: null,
      metadata: {},
      expiresAt: "2027-02-15T23:59:59+05:30",
      createdAt: "2026-12-16T10:00:00+05:30",
      isSynthetic: false,
    });

    // Redeem ₹80 -> consumes ₹80 from lot-old, leaving ₹20 in lot-old + ₹150 in lot-new
    await redeemWalletForPersona(
      "kabir",
      { target: "food", orderAmountPaise: 16000, idempotencyKey: "kabir-fifo-1" },
      new Date("2026-12-17T10:00:00+05:30"),
    );

    const beforeExpiry = evaluateFifoLedger(
      await db.listWalletEntries(kabir.id),
      new Date("2027-01-29T10:00:00+05:30"),
    );
    expect(beforeExpiry.balancePaise).toBe(17000);

    // After lot-old expires on 2027-01-30, only remaining ₹20 expires, leaving ₹150 from lot-new
    const expiredRows = await expireCredits(kabir.id, new Date("2027-02-01T10:00:00+05:30"));
    expect(expiredRows.length).toBe(1);
    expect(expiredRows[0].amountPaise).toBe(-2000);

    const afterExpiry = await getWalletSummaryForPersona("kabir", new Date("2027-02-01T10:00:00+05:30"));
    expect(afterExpiry.balancePaise).toBe(15000);
  });
});
