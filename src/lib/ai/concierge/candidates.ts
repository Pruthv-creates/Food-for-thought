/** Concierge step 2a and 2b: find real dishes through the gateway, then filter them in code. */
import type { ConstraintCard } from "@/contracts/ai";
import type { Diet } from "@/contracts/common";
import type { MenuItem, Restaurant } from "@/contracts/swiggy";
import type { SwiggyGateway } from "@/lib/swiggy/gateway";
import { hasAvoided, suitsDiet } from "../guardrails";

const MIN_MEAL_KCAL = 300;
const MAX_MENUS = 14;
/** Swiggy limits how often we may call it. */
const MAX_LIVE_MENUS = 5;
/** Never a meal on its own, whatever the calories. */
const EXTRAS = /\b(breads?|drinks?|beverages?|desserts?|sweets?|chai|tea|coffee|shakes?|sides?|accompaniments?)\b/i;
/** Enough for a bite, not for a meal. */
const LIGHT = /\b(snacks?|starters?|soups?|kebabs?|appetizers?)\b/i;
const EXTRA_NAMES = /\b(jeera|plain|steamed) rice\b/i;

export type Dish = MenuItem & { restaurant: Restaurant; craving: boolean };
export type Found = {
  /** Everything the gateway returned in this request. A dish outside this map does not exist. */
  known: Map<string, MenuItem>;
  /** Full meals that fit diet and allergies, at open restaurants, before the deadline check. */
  meals: Dish[];
  /** Small bites, used only to show what a very small budget can buy. */
  light: Dish[];
};

/** The diets to respect. Without one we keep it veg, unless the craving itself names meat or egg. */
export function dietsOf(card: ConstraintCard): { diets: Diet[]; assumed: boolean } {
  if (card.diet.length) return { diets: card.diet, assumed: false };
  const craving = card.cuisineHints.join(" ");
  if (/\b(chicken|mutton|fish|prawns?|keema|kebabs?|non.?veg)\b/i.test(craving)) return { diets: ["nonveg"], assumed: true };
  return { diets: [/\beggs?\b/i.test(craving) ? "egg" : "veg"], assumed: true };
}

export async function findDishes(gw: SwiggyGateway, card: ConstraintCard, at: { lat: number; lng: number }): Promise<Found> {
  const hints = card.cuisineHints.slice(0, 4);
  const queries = [...hints, ...(card.proteinPreference === "high" ? ["protein"] : [])];
  const [nearby, byRestaurant, byDish] = await Promise.all([
    gw.searchRestaurants({ query: "", ...at }),
    Promise.all(hints.map((query) => gw.searchRestaurants({ query, ...at }))),
    Promise.all(queries.map((query) => gw.searchMenu({ query, ...at }))),
  ]);
  const restaurants = new Map([...byRestaurant.flat(), ...nearby].map((r) => [r.id, r]));
  const open = [...restaurants.values()].filter((r) => r.isOpen).slice(0, gw.mode === "live" ? MAX_LIVE_MENUS : MAX_MENUS);
  const answers = await Promise.allSettled(open.map((r) => gw.getMenu(r.id)));
  const menus = answers.flatMap((a) => (a.status === "fulfilled" ? [a.value] : []));
  // One menu that does not load is no reason to give up. If none loads, the student should hear why.
  const failed = answers.find((a) => a.status === "rejected");
  if (failed && !menus.length) throw failed.reason;

  const known = new Map<string, MenuItem>();
  for (const i of [...byDish.flat(), ...menus.flatMap((m) => m.categories.flatMap((c) => c.items))]) known.set(i.id, i);

  // A dish matches a craving by its own text, or because its restaurant serves that cuisine.
  const wanted = new Set(byDish.slice(0, hints.length).flat().map((i) => i.id));
  const servesCuisine = (r: Restaurant) => r.cuisines.some((c) => hints.some((h) => c.toLowerCase().includes(h.toLowerCase())));

  const { diets } = dietsOf(card);
  const openIds = new Map(open.map((r) => [r.id, r]));
  const meals: Dish[] = [];
  const light: Dish[] = [];
  for (const i of known.values()) {
    const restaurant = openIds.get(i.restaurantId);
    if (!restaurant || !i.inStock || !diets.some((d) => suitsDiet(i, d)) || hasAvoided(i, card.allergies)) continue;
    const kind = i.category ?? i.name;
    if (EXTRAS.test(kind) || EXTRA_NAMES.test(i.name)) continue;
    const dish: Dish = { ...i, restaurant, craving: wanted.has(i.id) || servesCuisine(restaurant) };
    (LIGHT.test(kind) || (i.kcal !== null && i.kcal < MIN_MEAL_KCAL) ? light : meals).push(dish);
  }
  return { known, meals, light };
}

/** Higher is better. Cravings first, then protein when asked for, then rating. */
export function scoreDish(d: Dish, card: ConstraintCard): number {
  const protein = card.proteinPreference !== "high" ? 0 : d.proteinG !== null ? d.proteinG / 10 : /\b(paneer|chicken|egg|soya|tofu|dal|rajma|chole|chana)\b/i.test(d.name) ? 1.2 : 0;
  return (d.craving ? 5 : 0) + protein + (d.rating ?? d.restaurant.rating ?? 3.5) / 2;
}
