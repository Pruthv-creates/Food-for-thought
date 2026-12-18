import { describe, expect, it } from "vitest";
import { generateSyntheticDataset, loadSurveyShares } from "../../../scripts/generate-synthetic";
import { MemoryDb } from "@/lib/db";

describe("synthetic generator & memory db (P4.1)", () => {
  it("produces identical output and hash for the same seed", () => {
    const a = generateSyntheticDataset({ seed: 20261218, anchorDate: "2026-12-18" });
    const b = generateSyntheticDataset({ seed: 20261218, anchorDate: "2026-12-18" });
    expect(a.hash).toBe(b.hash);
    expect(a.users.length).toBe(b.users.length);
    expect(a.planMeals.length).toBe(b.planMeals.length);
  });

  it("matches survey-shares.json distributions within ±2%", () => {
    const shares = loadSurveyShares();
    const ds = generateSyntheticDataset({ shares });
    const students = ds.users.filter((u) => u.personaKey !== "ops" && u.personaKey !== "admin");
    expect(students.length).toBe(shares.totalStudents);

    for (const [resType, targetShare] of Object.entries(shares.residenceShares)) {
      const actualShare = students.filter((s) => s.residenceType === resType).length / students.length;
      expect(Math.abs(actualShare - targetShare)).toBeLessThanOrEqual(0.02);
    }

    for (const [diet, targetShare] of Object.entries(shares.dietShares)) {
      const actualShare = students.filter((s) => s.diet === diet).length / students.length;
      expect(Math.abs(actualShare - targetShare)).toBeLessThanOrEqual(0.02);
    }
  });

  it("preserves referential integrity in memory mode", async () => {
    const ds = generateSyntheticDataset();
    const db = new MemoryDb(ds);

    const users = await db.listUsers();
    const dropPoints = await db.listDropPoints();
    const hostels = await db.listHostels();
    const kitchens = await db.listKitchens();
    const dishes = await db.listDishes();
    const subs = await db.listSubscriptions();
    const plans = await db.listPlans();
    const meals = await db.listPlanMeals();

    const dpIds = new Set(dropPoints.map((d) => d.id));
    const hostelIds = new Set(hostels.map((h) => h.id));
    const kitchenIds = new Set(kitchens.map((k) => k.id));
    const dishIds = new Set(dishes.map((d) => d.id));
    const userIds = new Set(users.map((u) => u.id));
    const planIds = new Set(plans.map((p) => p.id));
    const subIds = new Set(subs.map((s) => s.id));

    expect(dropPoints.filter((d) => d.kind === "locker").length).toBe(1);
    expect(dropPoints.filter((d) => d.kind === "shelf").length).toBe(5);

    for (const h of hostels) {
      expect(dpIds.has(h.dropPointId)).toBe(true);
    }
    for (const u of users) {
      if (u.hostelId) expect(hostelIds.has(u.hostelId)).toBe(true);
    }
    for (const d of dishes) {
      if (d.kitchenId) expect(kitchenIds.has(d.kitchenId)).toBe(true);
    }
    for (const s of subs) {
      expect(userIds.has(s.userId)).toBe(true);
      expect(planIds.has(s.planId)).toBe(true);
    }
    for (const m of meals) {
      expect(subIds.has(m.subscriptionId)).toBe(true);
      expect(userIds.has(m.userId)).toBe(true);
      if (m.dishId) expect(dishIds.has(m.dishId)).toBe(true);
    }
  });
});
