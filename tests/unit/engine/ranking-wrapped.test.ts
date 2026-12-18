import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetMemoryDb } from "@/lib/db";
import { subscribePersona } from "@/lib/engine/plans/service";
import { computeGramsPer10Rupees, getRankedDishes } from "@/lib/engine/ranking/service";
import { getMilestonesForPersona, getWrappedForPersona } from "@/lib/engine/wrapped/service";

describe("protein ranking, wrapped & milestones (P4.4)", () => {
  beforeEach(() => {
    resetMemoryDb();
  });

  it("computes grams per ₹10 accurately", () => {
    expect(computeGramsPer10Rupees(32, 12900)).toBe(2.5);
    expect(computeGramsPer10Rupees(34, 9900)).toBe(3.4);
  });

  it("T3: filters strictly by confirmed Jain tag, maxPrice, and reports excluded counts", async () => {
    const res = await getRankedDishes({
      diet: "jain",
      maxPriceRupees: 150,
      meal: true,
      limit: 20,
      extraDishes: [],
    });

    expect(res.items.length).toBeGreaterThan(0);
    for (const item of res.items) {
      expect(item.dietTags.includes("jain")).toBe(true);
      expect(item.finalPricePaise).toBeLessThanOrEqual(15000);
      expect((item.kcal ?? 0) >= 300).toBe(true);
    }
    // Sorted descending by gramsPer10Rupees
    for (let i = 1; i < res.items.length; i++) {
      expect(res.items[i - 1].gramsPer10Rupees).toBeGreaterThanOrEqual(res.items[i].gramsPer10Rupees);
    }
    expect(res.excluded.noNutrition).toBeGreaterThan(0);
    expect(res.excluded.dietUnconfirmed).toBeGreaterThan(0);
  });

  it("relaxes maxPrice in ₹20 steps when fewer than 5 results match", async () => {
    const res = await getRankedDishes({
      diet: "jain",
      maxPriceRupees: 95,
      meal: true,
      limit: 20,
      extraDishes: [],
    });

    expect(res.relaxed).not.toBeNull();
    expect(res.relaxed?.field).toBe("maxPrice");
    expect(res.relaxed?.from).toBe(95);
    expect(res.relaxed?.to).toBeGreaterThan(95);
    expect(res.items.length).toBeGreaterThanOrEqual(5);
  });

  it("returns personalized Wrapped from Swiggy gateway orders and campusFallback when < 2 orders", async () => {
    const kabirWrapped = await getWrappedForPersona("kabir", "2026-12");
    expect(kabirWrapped.campusFallback).toBe(false);
    expect(kabirWrapped.topDish).not.toBeNull();

    const opsFallback = await getWrappedForPersona("ops", "2026-12");
    expect(opsFallback.campusFallback).toBe(true);
    expect(opsFallback.passMeals).toBeGreaterThan(0);
    expect(opsFallback.topDish).not.toBeNull();
  });

  it("Wrapped counts Pass meals only once their slot has started, and never borrows another month", async () => {
    const plan = (await getDb().listPlans()).find((p) => p.slots === "lunch_dinner")!;
    const friday = new Date("2026-12-18T10:00:00+05:30");
    await subscribePersona("riya", plan.id, friday);
    expect((await getWrappedForPersona("riya", "2026-12", friday)).passMeals).toBe(0);
    const monday = new Date("2026-12-21T14:00:00+05:30");
    expect((await getWrappedForPersona("riya", "2026-12", monday)).passMeals).toBe(3);

    expect(await getWrappedForPersona("ops", "2025-01")).toMatchObject({ campusFallback: true, passMeals: 0, topDish: null });
  });

  it("enforces ₹149 minimum order floor for biryani milestone", async () => {
    const ms = await getMilestonesForPersona("riya", [
      { amountPaise: 12000, items: [{ name: "Mini Chicken Biryani" }] }, // < ₹149 ignored
      { amountPaise: 14900, items: [{ name: "Veg Dum Biryani" }] }, // >= ₹149 counted
      { amountPaise: 22000, items: [{ name: "Paneer Biryani" }] }, // >= ₹149 counted
    ]);
    const biryani = ms.find((m) => m.kind === "biryani_15");
    expect(biryani?.progress).toBe(2);
  });
});
