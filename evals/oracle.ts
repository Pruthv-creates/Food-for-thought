/**
 * The right answer for a case, worked out without the Concierge: it tries every possible bill at every restaurant.
 * It shares no code with src/lib/ai, so a mistake there cannot hide itself here.
 */
import fs from "node:fs";

type Item = { id: string; name: string; description: string | null; pricePaise: number; isVeg: boolean; dietTags: string[]; kcal: number | null; inStock: boolean; category: string };
type Restaurant = { id: string; name: string; isOpen: boolean; etaMinutes: number; deliveryFeePaise: number };
type Coupon = { kind: "flat" | "percent"; value: number; maxDiscountPaise: number | null; minOrderPaise: number; newUsersOnly: boolean };

const read = (file: string) => JSON.parse(fs.readFileSync(`fixtures/swiggy/${file}.json`, "utf8"));
const restaurants = (read("restaurants").restaurants as Restaurant[]).filter((r) => r.isOpen);
const coupons = (read("coupons").coupons as Coupon[]).filter((c) => !c.newUsersOnly); // Riya has ordered before
const menu = (id: string) =>
  (read(`menus/${id}`).categories as { name: string; items: Omit<Item, "category">[] }[]).flatMap((c) => c.items.map((i): Item => ({ ...i, category: c.name })));

/** One full meal per person (D-018): these are not meals. */
const NOT_A_MEAL = ["Desserts", "Drinks", "Sides", "Breads", "Soups", "Starters", "Snacks", "Kebabs", "Chai", "Coffee", "Shakes"];
const isMeal = (i: Item) => i.inStock && !NOT_A_MEAL.includes(i.category) && i.name !== "Jeera Rice" && (i.kcal === null || i.kcal >= 300);

function fits(i: Item, diet: string) {
  if (diet === "nonveg") return true;
  if (diet === "egg") return i.isVeg || (i.dietTags.includes("egg") && !i.dietTags.includes("nonveg"));
  return i.isVeg && (diet === "veg" || i.dietTags.includes(diet));
}

function bill(food: number, deliveryFee: number) {
  const discount = Math.max(
    0,
    ...coupons.filter((c) => food >= c.minOrderPaise).map((c) => (c.kind === "flat" ? Math.min(c.value, food) : Math.min(Math.floor((food * c.value) / 100), c.maxDiscountPaise ?? Infinity))),
  );
  return food + deliveryFee + 1758 + Math.round(food * 0.05) - discount;
}

export type Question = { people: number; budgetPaise: number; diets: string[]; forbidden: string[]; jainOnly: boolean; minutesLeft: number | null };

export function answer(q: Question): { outcome: "ok" | "over_budget" | "too_late" | "no_match"; cheapestPaise: number | null } {
  let anyMeal = false;
  let cheapest = Infinity;
  for (const r of restaurants) {
    const meals = menu(r.id).filter(
      (i) =>
        isMeal(i) &&
        q.diets.some((d) => fits(i, d)) &&
        (!q.jainOnly || i.dietTags.includes("jain")) &&
        !q.forbidden.some((w) => `${i.name} ${i.description ?? ""}`.toLowerCase().includes(w)),
    );
    if (!meals.length) continue;
    anyMeal = true;
    if (q.minutesLeft !== null && r.etaMinutes > q.minutesLeft) continue;
    for (const food of foodTotals(meals, q)) cheapest = Math.min(cheapest, bill(food, r.deliveryFeePaise));
  }
  if (!anyMeal) return { outcome: "no_match", cheapestPaise: null };
  if (cheapest === Infinity) return { outcome: "too_late", cheapestPaise: null };
  return { outcome: cheapest <= q.budgetPaise ? "ok" : "over_budget", cheapestPaise: cheapest };
}

/** Every food total that `people` dishes can add up to, with at least one dish for each diet. */
function foodTotals(meals: Item[], { people, diets }: Question): number[] {
  const all = people >= diets.length ? (1 << diets.length) - 1 : 0;
  const kinds = [...new Map(meals.map((i) => [`${i.pricePaise}|${cover(i, diets)}`, { price: i.pricePaise, mask: cover(i, diets) }])).values()];
  let reach = new Set(["0|0"]);
  for (let n = 0; n < people; n++) {
    const next = new Set<string>();
    for (const state of reach) {
      const [total, mask] = state.split("|").map(Number);
      for (const k of kinds) next.add(`${total + k.price}|${mask | k.mask}`);
    }
    reach = next;
  }
  return [...reach].map((s) => s.split("|").map(Number)).flatMap(([total, mask]) => ((mask & all) === all ? [total] : []));
}
const cover = (i: Item, diets: string[]) => diets.reduce((m, d, bit) => (fits(i, d) ? m | (1 << bit) : m), 0);
