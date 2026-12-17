/**
 * Reel to Order step 2: what the reel shows → something orderable. Code only, no AI.
 * Every dish, restaurant, slot and product in the answer comes from the gateway in this request.
 */
import type { ReelMatch } from "@/contracts/ai";
import type { Diet } from "@/contracts/common";
import type { DineoutRestaurant, DineoutSlot, InstamartProduct, MenuItem, Restaurant } from "@/contracts/swiggy";
import type { SwiggyGateway } from "@/lib/swiggy/gateway";
import { suitsDiet, suitsIngredient } from "../guardrails";
import type { ReelExtraction } from "./extract";
import { HEALTHIER_TERMS, proteinShare, whyHealthier, type Food } from "./healthier";
import { dishSimilarity, distinct, placeSimilarity, searchTerms, tokens } from "./match";

/** Below this we show guesses instead of a match. */
export const MIN_CONFIDENCE = 0.6;
/** At or above: the same dish, or the same restaurant. */
export const SAME_NAME = 0.7;
/** In another city a similar name is usually a different restaurant, so the names must be all but equal. */
const SAME_NAME_ELSEWHERE = 0.9;
/** Between this and SAME_NAME a dish is shown as "nearest match". Lower is not shown. */
const NEAREST_NAME = 0.4;
const MAX_NEARBY = 5;
const MAX_HEALTHIER = 2;
const MAX_SLOTS = 3;
const DINEOUT_GUESTS = 2;
const HOME_CITY = /\b(mumbai|bombay|thane)\b/i;

export type ReelContext = { gw: SwiggyGateway; at: { lat: number; lng: number }; diet: Diet; healthier?: boolean; now?: number };
type Nearby = ReelMatch["nearby"];
const DIET_WORD: Record<Diet, string> = { veg: "vegetarian", jain: "Jain", vegan: "vegan", egg: "egg or vegetarian", nonveg: "non-veg", other: "vegetarian" };

export async function resolveReel(x: ReelExtraction, ctx: ReelContext): Promise<ReelMatch> {
  const match = await findMatch(x, ctx);
  const isDish = match.outcome === "same_restaurant" || match.outcome === "nearby_match";
  if (!ctx.healthier || !isDish) return match;
  const instead = match.sameRestaurant?.item ?? match.nearby[0]?.item ?? (x.dishName ? { name: x.dishName, description: null, category: null, kcal: null, proteinG: null } : null);
  return { ...match, healthier: await findHealthier(x, instead, ctx) };
}

async function findMatch(x: ReelExtraction, ctx: ReelContext): Promise<ReelMatch> {
  const base: ReelMatch = {
    outcome: "no_food", dishName: x.dishName, restaurantName: x.restaurantName, confidence: x.confidence, guesses: [], sameRestaurant: null,
    nearby: [], dineout: null, recipeCart: null, saveToEatlist: null, dietNote: null,
    alsoFits: [], healthier: null, seen: null,
  };
  if (x.subject === "not_food") return { ...base, dishName: null, restaurantName: null };
  if (x.confidence < MIN_CONFIDENCE || !(x.dishName || x.restaurantName || x.subject === "place")) {
    return { ...base, outcome: "unsure", guesses: distinct([x.dishName, ...x.guesses]).slice(0, 3) };
  }

  if (x.subject === "recipe") {
    const recipe = await recipeCart(x, ctx);
    if (recipe) return { ...base, outcome: "recipe", ...recipe };
  }
  const eatlist = x.restaurantName || x.city || x.locationText ? { name: (x.restaurantName ?? x.dishName)!, city: x.city ?? x.locationText } : null;
  const saveToEatlist = eatlist?.name ? eatlist : null;
  if (x.subject === "place") {
    const found = await findTable(x, ctx);
    if (found) {
      const dietNote = ctx.diet === "nonveg" ? null : `Dineout doesn't list diets for each dish, so check the menu for ${DIET_WORD[ctx.diet]} options.`;
      return { ...base, outcome: "dineout", dineout: found.dineout, saveToEatlist: found.samePlace ? null : saveToEatlist, dietNote };
    }
  }

  const wish = wishFor(x, ctx.diet);
  const place = x.restaurantName ? await findSameRestaurant(x, wish, ctx) : null;
  if (place?.item) {
    const same = { ...place, item: place.item };
    // A closed restaurant can't deliver now, so open ones are offered next to it.
    const nearby = same.restaurant.isOpen ? [] : await findNearby(x, wish, ctx);
    return { ...base, outcome: "same_restaurant", sameRestaurant: same, nearby, dietNote: wish.note };
  }
  const nearby = await findNearby(x, wish, ctx);
  const dietNote = wish.altered && !nearby.length ? `${x.dishName} isn't ${DIET_WORD[ctx.diet]}, and we found nothing close to it nearby.` : wish.note;
  const alsoFits = nearby.length ? [] : await anythingThatFits(ctx);
  // A place that does deliver here, but has nothing for this diet, isn't one to save for a trip.
  return { ...base, outcome: "nearby_match", nearby, saveToEatlist: place ? null : saveToEatlist, dietNote, alsoFits };
}

// ---------- Dishes ----------

/** The names to look for. When the reel dish breaks the student's diet these are the closest allowed dishes. */
type Wish = { names: string[]; altered: boolean; note: string | null };

const VAGUE = /^(masala|fried|fry|spicy|plain|rice|curry|box|bowl|combo|hot|mini|gravy|dry)$/;

export function wishFor(x: ReelExtraction, diet: Diet): Wish {
  const dish = x.dishName;
  if (!dish) return { names: [], altered: false, note: null };
  const meat = !suitsIngredient(dish, "egg") || x.dishKind === "nonveg";
  const egg = !suitsIngredient(dish, "veg") || x.dishKind === "egg";
  const breaks = diet !== "nonveg" && (meat || (egg && diet !== "egg") || !suitsIngredient(dish, diet));
  const word = DIET_WORD[diet];
  if (!breaks) {
    const unconfirmed = (diet === "jain" || diet === "vegan") && !new RegExp(`\\b${diet}\\b`, "i").test(`${dish} ${x.visibleText}`);
    return { names: [dish], altered: false, note: unconfirmed ? `The reel doesn't say this ${dish} is ${word}, so we only looked at ${word} dishes.` : null };
  }
  const allowed = tokens(dish).filter((w) => suitsIngredient(w, diet));
  // "Masala Omelette" without the egg is just "masala", which says nothing about what to look for.
  const telling = allowed.some((w) => !VAGUE.test(w));
  const swaps = !telling ? [] : diet === "egg" ? ["egg", "paneer", "veg"] : diet === "vegan" ? ["tofu", "veg"] : ["paneer", "veg"];
  return { names: swaps.map((s) => [s, ...allowed].join(" ")), altered: true, note: `${dish} isn't ${word}, so we picked the closest ${word} dish.` };
}

const score = (item: MenuItem, wish: Wish) => Math.max(0, ...wish.names.map((n) => dishSimilarity(n, item.name)));
const byRating = (a: { rating: number | null }, b: { rating: number | null }) => (b.rating ?? 0) - (a.rating ?? 0);
const isElsewhere = (x: ReelExtraction) => x.city !== null && !HOME_CITY.test(`${x.city} ${x.locationText ?? ""}`);

function bestPlace<R extends { name: string }>(places: R[], x: ReelExtraction): R | null {
  const least = isElsewhere(x) ? SAME_NAME_ELSEWHERE : SAME_NAME;
  const [top] = places.map((r) => ({ r, s: placeSimilarity(x.restaurantName!, r.name) })).sort((a, b) => b.s - a.s);
  return top && top.s >= least ? top.r : null;
}

/** `item` is null when the place delivers but nothing there fits the diet: better a nearby dish the student can eat. */
async function findSameRestaurant(x: ReelExtraction, wish: Wish, { gw, at, diet }: ReelContext): Promise<{ restaurant: Restaurant; item: MenuItem | null; nearestMatch: boolean } | null> {
  const found = await Promise.all([gw.searchRestaurants({ query: "", ...at }), gw.searchRestaurants({ query: x.restaurantName!, ...at })]);
  const restaurant = bestPlace([...new Map(found.flat().map((r) => [r.id, r])).values()], x);
  if (!restaurant) return null;
  const menu = await gw.getMenu(restaurant.id);
  const [best] = menu.categories
    .flatMap((c) => c.items)
    .filter((i) => i.inStock && suitsDiet(i, diet))
    .map((item) => ({ item, s: score(item, wish) }))
    .sort((a, b) => b.s - a.s || byRating(a.item, b.item));
  return { restaurant, item: best?.item ?? null, nearestMatch: wish.altered || !best || best.s < SAME_NAME };
}

async function findNearby(x: ReelExtraction, wish: Wish, ctx: ReelContext): Promise<Nearby> {
  const { gw, at, diet } = ctx;
  if (!wish.names.length) return sameCuisine(x, ctx);
  const terms = [...new Set(wish.names.flatMap(searchTerms))].slice(0, 6);
  const [restaurants, ...dishes] = await Promise.all([gw.searchRestaurants({ query: "", ...at }), ...terms.map((query) => gw.searchMenu({ query, ...at }))]);
  const open = new Map(restaurants.filter((r) => r.isOpen).map((r) => [r.id, r]));
  const best = new Map<string, { restaurant: Restaurant; item: MenuItem; s: number }>();
  for (const item of dishes.flat()) {
    const restaurant = open.get(item.restaurantId);
    const s = score(item, wish);
    if (!restaurant || !item.inStock || s < NEAREST_NAME || !suitsDiet(item, diet)) continue;
    if (s > (best.get(restaurant.id)?.s ?? 0)) best.set(restaurant.id, { restaurant, item, s });
  }
  const all = [...best.values()];
  const exact = all.filter((c) => c.s >= SAME_NAME);
  const chosen = exact.length ? exact : all;
  if (!chosen.length) return sameCuisine(x, ctx);
  return chosen
    .sort((a, b) => byRating(a.restaurant, b.restaurant))
    .slice(0, MAX_NEARBY)
    .sort((a, b) => a.item.pricePaise - b.item.pricePaise)
    .map(({ restaurant, item }) => ({ restaurant, item, nearestMatch: wish.altered || !exact.length }));
}

type Found = { restaurant: Restaurant; item: MenuItem };

/** In-stock dishes for this diet at open restaurants, found with any of `terms`. */
async function search(terms: string[], { gw, at, diet }: ReelContext): Promise<Found[]> {
  const [restaurants, ...dishes] = await Promise.all([gw.searchRestaurants({ query: "", ...at }), ...terms.map((query) => gw.searchMenu({ query, ...at }))]);
  const open = new Map(restaurants.filter((r) => r.isOpen).map((r) => [r.id, r]));
  return [...new Map(dishes.flat().map((i) => [i.id, i])).values()].flatMap((item) => {
    const restaurant = open.get(item.restaurantId);
    return restaurant && item.inStock && suitsDiet(item, diet) ? [{ restaurant, item }] : [];
  });
}

/** The first dish of each restaurant. */
const onePerPlace = (found: Found[]) => found.filter((f, i) => found.findIndex((g) => g.restaurant.id === f.restaurant.id) === i);

const DIET_TERMS: Record<Diet, string[]> = {
  vegan: ["vegan", "tofu", "chana", "falafel"], jain: ["jain"], veg: ["paneer", "dal"], other: ["paneer", "dal"], egg: ["egg", "paneer"], nonveg: [],
};
const EXTRA = /\b(drinks?|desserts?|shakes?|coffee|chai|breads?|sides?|snacks?|soups?)\b/i;

/** Nothing like the reel dish fits this diet. An empty page helps nobody, so: the best meals that do fit. */
async function anythingThatFits(ctx: ReelContext): Promise<Found[]> {
  if (!DIET_TERMS[ctx.diet].length) return [];
  const found = (await search(DIET_TERMS[ctx.diet], ctx)).filter((f) => !EXTRA.test(f.item.category ?? ""));
  return onePerPlace(found.sort((a, b) => byRating(a.item, b.item))).slice(0, 3);
}

/** Dishes that are better for you than `instead`, those most like the reel first. At most two from one restaurant. */
async function findHealthier(x: ReelExtraction, instead: Food | null, ctx: ReelContext): Promise<NonNullable<ReelMatch["healthier"]>> {
  const { names } = wishFor(x, ctx.diet);
  const wanted = new Set(names.flatMap(tokens).filter((w) => !VAGUE.test(w)));
  const alike = (i: MenuItem) => tokens(i.name).filter((w) => wanted.has(w)).length;
  const found = await search([...new Set([...names.slice(0, 1).flatMap(searchTerms).slice(0, 2), ...HEALTHIER_TERMS])], ctx);
  const perPlace = new Map<string, number>();
  return found
    .flatMap((f) => {
      const why = f.item.id === (instead as Partial<MenuItem> | null)?.id ? null : whyHealthier(f.item, instead);
      return why ? [{ ...f, why }] : [];
    })
    .sort((a, b) => alike(b.item) - alike(a.item) || proteinShare(b.item) - proteinShare(a.item) || byRating(a.item, b.item))
    .filter(({ restaurant: { id } }) => {
      perPlace.set(id, (perPlace.get(id) ?? 0) + 1);
      return perPlace.get(id)! <= 2;
    })
    .slice(0, MAX_HEALTHIER);
}

/** Nobody nearby sells anything like it: the best meal at up to three restaurants of the same cuisine. */
async function sameCuisine({ cuisine }: ReelExtraction, { gw, at, diet }: ReelContext): Promise<Nearby> {
  if (!cuisine) return [];
  const places = (await gw.searchRestaurants({ query: cuisine, ...at })).filter((r) => r.isOpen).sort(byRating).slice(0, 3);
  const menus = await Promise.all(places.map((r) => gw.getMenu(r.id)));
  return menus
    .flatMap(({ restaurant, categories }) => {
      const [item] = categories.flatMap((c) => c.items).filter((i) => i.inStock && suitsDiet(i, diet) && (i.kcal ?? 0) >= 300).sort(byRating);
      return item ? [{ restaurant, item, nearestMatch: true }] : [];
    })
    .sort((a, b) => a.item.pricePaise - b.item.pricePaise);
}

// ---------- Dine-in ----------

const MEAT_FIRST = /\b(seafood|barbecue|bbq|steak\w*)\b/i;

async function findTable(x: ReelExtraction, ctx: ReelContext): Promise<{ dineout: NonNullable<ReelMatch["dineout"]>; samePlace: boolean } | null> {
  const { gw, at, diet } = ctx;
  const queries = ["", ...(x.restaurantName ? [x.restaurantName] : [])];
  const found = (await Promise.all(queries.map((query) => gw.dineoutSearch({ query, ...at })))).flat();
  const all = [...new Map(found.map((r) => [r.id, r])).values()];
  const place = x.restaurantName ? bestPlace(all, x) : null;
  const seen = new Set(tokens([x.restaurantName, x.cuisine, x.dishName, x.visibleText].join(" ")));
  const alike = (r: DineoutRestaurant) => new Set(tokens([r.name, ...r.cuisines].join(" ")).filter((w) => seen.has(w))).size;
  const others = all
    .filter((r) => r !== place && (diet === "nonveg" || !r.cuisines.some((c) => MEAT_FIRST.test(c))))
    .sort((a, b) => alike(b) - alike(a) || byRating(a, b))
    .slice(0, 3);
  for (const restaurant of place ? [place, ...others] : others) {
    const slots = await nextSlots(restaurant.id, ctx);
    if (slots.length) return { dineout: { restaurant, slots }, samePlace: restaurant === place };
  }
  return null;
}

async function nextSlots(restaurantId: string, { gw, now = Date.now() }: ReelContext): Promise<DineoutSlot[]> {
  const free: DineoutSlot[] = [];
  for (let day = 0; day < 3 && free.length < MAX_SLOTS; day++) {
    const date = new Date(now + (330 + day * 1440) * 60_000).toISOString().slice(0, 10); // IST
    free.push(...(await gw.dineoutSlots({ restaurantId, date, guests: DINEOUT_GUESTS })).filter((s) => s.available));
  }
  return free.slice(0, MAX_SLOTS);
}

// ---------- Recipe ----------

/** A product with one of these words is something else than the plain ingredient ("butter" is not peanut butter). */
const NOT_PLAIN = /^(peanut|butter|chocolate|chip|powder|sauce|pickle|juice|biscuit|cookie|ketchup|paste|shake|instant|almond|soy|soya|coconut|spring|sweet|puree|flour)$/;
const GROCERY: Record<string, string> = { chickpea: "kabuli chana", "kidney bean": "rajma", cilantro: "coriander", "bell pepper": "capsicum", yogurt: "curd", yoghurt: "curd" };
const PANTRY = /^(salt|water|sugar)$/i;

async function recipeCart(x: ReelExtraction, { gw, diet }: ReelContext): Promise<Pick<ReelMatch, "recipeCart" | "dietNote"> | null> {
  const swapFor = diet === "vegan" ? "tofu" : "paneer";
  const swapped: string[] = [];
  const left: string[] = [];
  const wanted = new Set<string>();
  for (const raw of x.ingredients) {
    const name = raw.toLowerCase();
    if (suitsIngredient(name, diet)) wanted.add(name);
    else if (!suitsIngredient(name, "veg") || (diet === "vegan" && name.includes("paneer"))) {
      swapped.push(name);
      wanted.add(swapFor);
    } else left.push(name);
  }
  const names = [...wanted];
  const hits = await Promise.all(names.map((n) => findProduct(gw, n)));
  const products = [...new Map(hits.filter((p) => p !== null).map((p) => [p.id, p])).values()];
  if (!products.length) return null;
  const cart = await gw.instamartCart(products.map((p) => ({ productId: p.id, quantity: 1 })));
  const changes = [...(swapped.length ? [`swapped ${swapped.join(" and ")} for ${swapFor}`] : []), ...(left.length ? [`left out ${left.join(", ")}`] : [])];
  return {
    recipeCart: {
      items: cart.items.map(({ product, quantity }) => ({ product, quantity })),
      totalPaise: cart.totalPaise,
      deliveryFeePaise: cart.deliveryFeePaise,
      missing: names.filter((n, i) => !hits[i] && !PANTRY.test(n)),
    },
    dietNote: changes.length ? `To keep it ${DIET_WORD[diet]}, we ${changes.join(" and ")}.` : null,
  };
}

async function findProduct(gw: SwiggyGateway, ingredient: string): Promise<InstamartProduct | null> {
  const name = GROCERY[ingredient.replace(/s$/, "")] ?? ingredient;
  const want = tokens(name);
  const last = want.at(-1);
  if (!last) return null;
  const found = (await Promise.all([...new Set([name, name.split(" ").at(-1)!])].map((query) => gw.instamartSearch({ query })))).flat();
  const plain = (a: string[], b: string[]) => a.every((w) => !NOT_PLAIN.test(w) || b.includes(w));
  const [best] = found
    .filter((p) => p.inStock)
    .map((product) => ({ product, words: tokens(product.name) }))
    .filter(({ words }) => words.includes(last) && plain(words, want) && plain(want, words))
    .map(({ product, words }) => ({ product, shared: want.filter((w) => words.includes(w)).length }))
    .sort((a, b) => b.shared - a.shared || a.product.pricePaise - b.product.pricePaise);
  return best?.product ?? null;
}
