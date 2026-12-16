// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Diet } from "@/contracts/common";
import { DineoutRestaurant, InstamartProduct, MenuItem, PaymentOption, Restaurant } from "@/contracts/swiggy";
import { campus, distanceKm, fixtures, rawFixtures } from "@/lib/swiggy/mock/fixtures";

describe("Swiggy fixtures (mock data)", () => {
  const fx = fixtures();

  it("every file loads and is marked as mock data", () => {
    const files = [rawFixtures.restaurants, rawFixtures.coupons, rawFixtures.payments, rawFixtures.dineout, rawFixtures.instamart, rawFixtures.history, ...rawFixtures.menus];
    for (const f of files) expect((f as { _note: string })._note).toMatch(/^mock data/);
  });

  it("parses with the contract schemas", () => {
    for (const r of fx.restaurants) Restaurant.parse({ ...r, distanceKm: 1 });
    for (const i of fx.items.values()) MenuItem.parse(i);
    for (const p of fx.payments) PaymentOption.parse(p);
    for (const d of fx.dineout) DineoutRestaurant.parse({ ...d, distanceKm: 1 });
    for (const p of fx.instamart) InstamartProduct.parse(p);
  });

  it("has 14 restaurants within 3 km of campus, each with a 12–20 item menu", () => {
    expect(fx.restaurants).toHaveLength(14);
    for (const r of fx.restaurants) {
      expect(distanceKm(r, campus())).toBeLessThanOrEqual(3);
      const count = fx.menus.get(r.id)!.categories.reduce((n, c) => n + c.items.length, 0);
      expect(count).toBeGreaterThanOrEqual(12);
      expect(count).toBeLessThanOrEqual(20);
    }
  });

  it("has unique ids, integer paise prices and consistent diet tags", () => {
    const ids = [...fx.items.keys()];
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of fx.items.values()) {
      expect(Number.isInteger(i.pricePaise) && i.pricePaise > 0).toBe(true);
      for (const t of i.dietTags) Diet.parse(t);
      if (i.dietTags.includes("jain")) expect(i.dietTags).toContain("veg");
      if (i.dietTags.includes("nonveg") || i.dietTags.includes("egg")) expect(i.isVeg).toBe(false);
      else expect(i.isVeg).toBe(true);
    }
  });

  it("has enough protein and Jain dishes for the protein list and Jain concierge", () => {
    const items = [...fx.items.values()];
    expect(items.filter((i) => (i.proteinG ?? 0) >= 15).length).toBeGreaterThanOrEqual(25);
    expect(items.filter((i) => i.dietTags.includes("jain")).length).toBeGreaterThanOrEqual(15);
  });

  it("has 6 Dineout restaurants, 40 Instamart products and history for the three student personas", () => {
    expect(fx.dineout).toHaveLength(6);
    expect(fx.instamart).toHaveLength(40);
    expect(new Set(fx.history.map((h) => h.persona))).toEqual(new Set(["riya", "kabir", "meera"]));
  });

  it("keeps Meera's history Jain and Riya's vegetarian", () => {
    for (const h of fx.history) {
      const tags = h.items.map((i) => fx.items.get(i.itemId)!.dietTags);
      if (h.persona === "meera") for (const t of tags) expect(t).toContain("jain");
      if (h.persona === "riya") for (const t of tags) expect(t).toContain("veg");
    }
  });
});
