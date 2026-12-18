import fs from "node:fs";
import path from "node:path";
import type { Diet, Persona } from "@/contracts/common";
import type { RankedDish, RankedResponse } from "@/contracts/engine";
import { getDb, type DbDish } from "@/lib/db";
import { dishMatchesDiet } from "@/lib/engine/plans/service";
import { getGateway, swiggyMode } from "@/lib/swiggy/gateway";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MEAL_MIN_KCAL = 300;
const DEFAULT_MAX_DISTANCE_KM = 3.0;
const RELAXED_MAX_DISTANCE_KM = 6.0;
const CAMPUS_LAT = Number(process.env.CAMPUS_LAT ?? 19.0646);
const CAMPUS_LNG = Number(process.env.CAMPUS_LNG ?? 72.8355);

let swiggyDishCache: { loadedAt: number; dishes: DbDish[] } | null = null;

interface RawFixtureRestaurant {
  id?: string;
  name?: string;
  distanceKm?: number | null;
  lat?: number;
  lng?: number;
}

interface RawFixtureMenuItem {
  id?: string;
  restaurantId?: string;
  name?: string;
  pricePaise?: number;
  originalPricePaise?: number | null;
  proteinG?: number | null;
  kcal?: number | null;
  isVeg?: boolean;
  dietTags?: Diet[];
  nutritionSource?: "label" | "estimate" | "none";
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/**
 * Loads Swiggy dishes from `fixtures/swiggy/` (supports both array and `{ restaurants }` /
 * `{ categories: [{ items }] }` shapes), cached for 10 minutes per P4.4.
 */
export function loadCachedSwiggyFixtureDishes(nowMs = Date.now()): DbDish[] {
  if (swiggyDishCache && nowMs - swiggyDishCache.loadedAt < CACHE_TTL_MS) {
    return swiggyDishCache.dishes;
  }

  const dishes: DbDish[] = [];
  try {
    const restPath = path.join(process.cwd(), "fixtures", "swiggy", "restaurants.json");
    const menusDir = path.join(process.cwd(), "fixtures", "swiggy", "menus");
    if (!fs.existsSync(/*turbopackIgnore: true*/ restPath) || !fs.existsSync(/*turbopackIgnore: true*/ menusDir)) {
      swiggyDishCache = { loadedAt: nowMs, dishes: [] };
      return [];
    }

    const parsedRests = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ restPath, "utf-8")) as
      | RawFixtureRestaurant[]
      | { restaurants?: RawFixtureRestaurant[] };
    const rawRests = Array.isArray(parsedRests) ? parsedRests : (parsedRests.restaurants ?? []);
    const restMap = new Map<string, RawFixtureRestaurant>();
    for (const r of rawRests) {
      if (r.id) restMap.set(r.id, r);
    }

    for (const file of fs.readdirSync(/*turbopackIgnore: true*/ menusDir)) {
      if (!file.endsWith(".json")) continue;
      const parsedMenu = JSON.parse(
        fs.readFileSync(/*turbopackIgnore: true*/ path.join(menusDir, file), "utf-8"),
      ) as RawFixtureMenuItem[] | { categories?: Array<{ items?: RawFixtureMenuItem[] }> };
      const rawItems = Array.isArray(parsedMenu)
        ? parsedMenu
        : (parsedMenu.categories ?? []).flatMap((c) => c.items ?? []);

      for (const item of rawItems) {
        if (!item.id || !item.name || typeof item.pricePaise !== "number") continue;
        const rest = item.restaurantId ? restMap.get(item.restaurantId) : undefined;
        const inferredTags: Diet[] =
          Array.isArray(item.dietTags) && item.dietTags.length > 0
            ? item.dietTags
            : item.isVeg
              ? ["veg"]
              : ["nonveg"];

        const distKm =
          typeof rest?.distanceKm === "number"
            ? rest.distanceKm
            : typeof rest?.lat === "number" && typeof rest?.lng === "number"
              ? haversineKm(CAMPUS_LAT, CAMPUS_LNG, rest.lat, rest.lng)
              : 1.5;

        dishes.push({
          id: `swiggy-${item.id}`,
          source: "swiggy",
          swiggyRestaurantId: item.restaurantId ?? null,
          swiggyItemId: item.id,
          kitchenId: null,
          kitchenName: rest?.name ?? "Swiggy Partner Restaurant",
          name: item.name,
          pricePaise: item.pricePaise,
          originalPricePaise: item.originalPricePaise ?? null,
          proteinG: item.proteinG ?? null,
          kcal: item.kcal ?? null,
          dietTags: inferredTags,
          nutritionSource:
            item.proteinG !== null && item.proteinG !== undefined
              ? item.nutritionSource ?? "label"
              : "none",
          imageHint: null,
          distanceKm: distKm,
          isSynthetic: false,
        });
      }
    }
  } catch {
    // Graceful fallback if fixtures cannot be parsed
  }

  swiggyDishCache = { loadedAt: nowMs, dishes };
  return dishes;
}

export function clearSwiggyDishCache(): void {
  swiggyDishCache = null;
}

let liveGatewayCache: { loadedAt: number; dishes: DbDish[] } | null = null;

/**
 * Queries live Swiggy MCP via getGateway(persona) when SWIGGY_MODE=live,
 * falling back cleanly to cached fixtures if MCP is unavailable.
 */
export async function loadSwiggyDishesViaGateway(
  persona: Persona = "riya",
  nowMs = Date.now(),
): Promise<DbDish[]> {
  if (swiggyMode() !== "live") {
    return loadCachedSwiggyFixtureDishes(nowMs);
  }
  if (liveGatewayCache && nowMs - liveGatewayCache.loadedAt < CACHE_TTL_MS) {
    return liveGatewayCache.dishes;
  }

  try {
    const gw = getGateway(persona);
    const [restaurants, items] = await Promise.all([
      gw.searchRestaurants({ query: "", lat: CAMPUS_LAT, lng: CAMPUS_LNG }),
      gw.searchMenu({ query: "protein", lat: CAMPUS_LAT, lng: CAMPUS_LNG }),
    ]);
    const restMap = new Map(restaurants.map((r) => [r.id, r]));
    const mapped: DbDish[] = items.map((item) => {
      const rest = restMap.get(item.restaurantId);
      const tags: Diet[] =
        item.dietTags.length > 0 ? item.dietTags : item.isVeg ? ["veg"] : ["nonveg"];
      return {
        id: `swiggy-${item.id}`,
        source: "swiggy",
        swiggyRestaurantId: item.restaurantId,
        swiggyItemId: item.id,
        kitchenId: null,
        kitchenName: rest?.name ?? "Swiggy Partner",
        name: item.name,
        pricePaise: item.pricePaise,
        originalPricePaise: null,
        proteinG: item.proteinG,
        kcal: item.kcal,
        dietTags: tags,
        nutritionSource: item.proteinG !== null ? "label" : "none",
        imageHint: null,
        distanceKm: rest?.distanceKm ?? 1.5,
        isSynthetic: false,
      };
    });
    liveGatewayCache = { loadedAt: nowMs, dishes: mapped };
    return mapped;
  } catch {
    return loadCachedSwiggyFixtureDishes(nowMs);
  }
}

export function computeGramsPer10Rupees(proteinG: number, finalPricePaise: number): number {
  if (finalPricePaise <= 0) return 0;
  return Math.round((proteinG / (finalPricePaise / 1000)) * 10) / 10;
}

export interface RankDishesOptions {
  persona?: Persona;
  diet?: Diet;
  maxPriceRupees?: number;
  meal?: boolean;
  limit?: number;
  extraDishes?: DbDish[];
}

function evaluateDishes(
  allDishes: DbDish[],
  opts: { diet?: Diet; maxPricePaise: number | null; meal: boolean; maxDistanceKm: number },
) {
  const excluded = {
    noNutrition: 0,
    dietUnconfirmed: 0,
    belowMealKcal: 0,
    overPrice: 0,
  };
  const items: RankedDish[] = [];

  for (const d of allDishes) {
    if (d.distanceKm > opts.maxDistanceKm) continue;

    if (
      d.nutritionSource === "none" ||
      d.proteinG === null ||
      d.proteinG <= 0 ||
      (opts.meal && d.kcal === null)
    ) {
      excluded.noNutrition += 1;
      continue;
    }

    if (opts.diet && !dishMatchesDiet(d, opts.diet)) {
      excluded.dietUnconfirmed += 1;
      continue;
    }

    if (opts.meal && d.kcal !== null && d.kcal < MEAL_MIN_KCAL) {
      excluded.belowMealKcal += 1;
      continue;
    }

    if (opts.maxPricePaise !== null && d.pricePaise > opts.maxPricePaise) {
      excluded.overPrice += 1;
      continue;
    }

    items.push({
      id: d.id,
      source: d.source,
      name: d.name,
      restaurantName: d.kitchenName,
      restaurantId: d.swiggyRestaurantId ?? d.kitchenId,
      finalPricePaise: d.pricePaise,
      originalPricePaise: d.originalPricePaise,
      proteinG: d.proteinG,
      kcal: d.kcal,
      dietTags: d.dietTags,
      gramsPer10Rupees: computeGramsPer10Rupees(d.proteinG, d.pricePaise),
      nutritionSource: d.nutritionSource === "estimate" ? "estimate" : "label",
      distanceKm: d.distanceKm,
    });
  }

  items.sort((a, b) =>
    b.gramsPer10Rupees !== a.gramsPer10Rupees
      ? b.gramsPer10Rupees - a.gramsPer10Rupees
      : a.finalPricePaise - b.finalPricePaise,
  );

  return { items, excluded };
}

export async function getRankedDishes(options: RankDishesOptions): Promise<RankedResponse> {
  const db = getDb();
  const dbDishes = await db.listDishes();
  const swiggyDishes =
    options.extraDishes ?? (await loadSwiggyDishesViaGateway(options.persona ?? "riya"));
  const allDishes = [...dbDishes, ...swiggyDishes];

  const meal = options.meal ?? true;
  const limit = options.limit ?? 20;
  const initialMaxPaise =
    options.maxPriceRupees !== undefined ? options.maxPriceRupees * 100 : null;

  let current = evaluateDishes(allDishes, {
    diet: options.diet,
    maxPricePaise: initialMaxPaise,
    meal,
    maxDistanceKm: DEFAULT_MAX_DISTANCE_KM,
  });

  let relaxed: RankedResponse["relaxed"] = null;

  // Relax maxPrice in ₹20 steps up to +₹60 when fewer than 5 results
  if (current.items.length < 5 && options.maxPriceRupees !== undefined) {
    for (const step of [20, 40, 60]) {
      const relaxedRupees = options.maxPriceRupees + step;
      const attempt = evaluateDishes(allDishes, {
        diet: options.diet,
        maxPricePaise: relaxedRupees * 100,
        meal,
        maxDistanceKm: DEFAULT_MAX_DISTANCE_KM,
      });
      if (attempt.items.length > current.items.length) {
        current = attempt;
        relaxed = { field: "maxPrice", from: options.maxPriceRupees, to: relaxedRupees };
      }
      if (current.items.length >= 5) break;
    }
  }

  // If still fewer than 5 results, relax distance to 6 km
  if (current.items.length < 5) {
    const effectiveMaxPaise =
      relaxed?.field === "maxPrice"
        ? relaxed.to * 100
        : initialMaxPaise;
    const distAttempt = evaluateDishes(allDishes, {
      diet: options.diet,
      maxPricePaise: effectiveMaxPaise,
      meal,
      maxDistanceKm: RELAXED_MAX_DISTANCE_KM,
    });
    if (distAttempt.items.length > current.items.length) {
      current = distAttempt;
      relaxed = { field: "distance", from: DEFAULT_MAX_DISTANCE_KM, to: RELAXED_MAX_DISTANCE_KM };
    }
  }

  return {
    items: current.items.slice(0, limit),
    excluded: current.excluded,
    relaxed,
  };
}
