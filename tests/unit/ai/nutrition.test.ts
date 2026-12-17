import { describe, expect, it } from "vitest";
import { TABLE, middle, nutritionOf, perPerson } from "@/lib/ai/nutrition";
import { whyHealthier } from "@/lib/ai/reel/healthier";
import { fixtures } from "@/lib/swiggy/mock/fixtures";

const dish = (name: string, more: { description?: string; category?: string; kcal?: number; proteinG?: number } = {}) => ({ name, description: null, category: null, kcal: null, proteinG: null, ...more });

describe("nutrition estimates (D-030)", () => {
  it("uses the restaurant's own numbers when it lists them", () => {
    expect(nutritionOf(dish("Paneer Bowl", { kcal: 480, proteinG: 32 }))).toMatchObject({ source: "listed", kcal: [480, 480], proteinG: [32, 32], carbsG: null, grams: null });
  });

  it("gives a range for the portion, and says which portion", () => {
    const n = nutritionOf(dish("Butter Chicken"))!;
    expect(n).toMatchObject({ source: "estimate", grams: 320, servings: 1 });
    expect(n.kcal[0]).toBeLessThan(n.kcal[1]);
  });

  it("reads the size from the menu: 1 kg of biryani feeds three", () => {
    const kg = nutritionOf(dish("Chicken Biryani (1 kg)"))!;
    expect(kg).toMatchObject({ grams: 1000, servings: 3, kcal: [1360, 2040] });
    expect(perPerson(kg).kcal).toBeCloseTo(middle(kg.kcal) / 3);
    expect(nutritionOf(dish("Chicken Biryani", { description: "Dum cooked, 500 gm" }))!.grams).toBe(500);
    expect(nutritionOf(dish("Chicken Biryani (Mini)"))!.grams).toBe(240);
    expect(nutritionOf(dish("Veg Steamed Momos (8 pcs)"))!.grams).toBe(220);
  });

  it("does not take an ingredient's weight for the portion", () => {
    expect(nutritionOf(dish("Chicken Biryani", { description: "with 35 g protein" }))!.grams).toBe(400);
  });

  it("says nothing about a dish it doesn't know", () => expect(nutritionOf(dish("Chef's Surprise"))).toBeNull());

  it.each(TABLE.map((row) => [row[0].source, row] as const))("adds up: %s", (_, [, kcal, protein, carbs, fat]) => {
    expect(Math.abs(4 * protein + 4 * carbs + 9 * fat - kcal) / kcal).toBeLessThan(0.1);
  });

  it("is close to what restaurants list", () => {
    const listed = [...fixtures().items.values()].filter((i) => i.kcal !== null);
    const near = listed.filter((i) => {
      const n = nutritionOf({ ...i, kcal: null });
      return n && Math.abs(middle(n.kcal) / i.kcal! - 1) <= 0.3;
    });
    expect(near.length / listed.length).toBeGreaterThan(0.85);
  });
});

describe("the better option", () => {
  const butterChicken = dish("Butter Chicken Rice Box");
  it("names the cooking and the gain", () => {
    expect(whyHealthier(dish("Chicken Steamed Momos (8 pcs)"), butterChicken)).toBe("Steamed, about 250 kcal less than Butter Chicken Rice Box");
    expect(whyHealthier(dish("Grilled Chicken Salad"), null)).toBe("Salad");
  });
  it("is never fried, a drink, a snack or worse than the dish itself", () => {
    expect(whyHealthier(dish("Chicken Fried Momos"), butterChicken)).toBeNull();
    expect(whyHealthier(dish("Sprout Juice"), butterChicken)).toBeNull();
    expect(whyHealthier(dish("Egg White Omelette (2 whites)"), butterChicken)).toBeNull();
    expect(whyHealthier(dish("Grilled Chicken Rice Bowl"), dish("Grilled Chicken Salad"))).toBeNull();
  });
});
