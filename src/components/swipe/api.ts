import { z } from "zod";
import type { Diet, Persona } from "@/contracts/common";
import {
  Plan,
  PlanWeek,
  RankedResponse,
  Subscription,
  type RankedDish,
} from "@/contracts/engine";
import { Cart, MenuItem, type MenuItem as MenuItemType } from "@/contracts/swiggy";
import { apiGet, apiPost } from "@/lib/client/api";
import type { SwipeCardItem } from "./types";

const MenuItemList = z.array(MenuItem);
const SubscriptionMeResponse = z.object({
  subscription: Subscription.nullable(),
  plan: Plan.nullable(),
});
const PicksResultSchema = z.object({
  updatedCount: z.number().int(),
  signalsRecorded: z.number().int(),
});

function fromRankedDish(dish: RankedDish): SwipeCardItem {
  return {
    id: dish.id,
    name: dish.name,
    restaurantId: dish.restaurantId ?? dish.id,
    restaurantName: dish.restaurantName,
    pricePaise: dish.finalPricePaise,
    originalPricePaise: dish.originalPricePaise,
    proteinG: dish.proteinG,
    kcal: dish.kcal,
    gramsPer10Rupees: dish.gramsPer10Rupees,
    dietTags: dish.dietTags,
    rating: null,
    distanceKm: dish.distanceKm,
    category: null,
  };
}

function fromMenuItem(item: MenuItemType): SwipeCardItem {
  return {
    id: item.id,
    name: item.name,
    restaurantId: item.restaurantId,
    restaurantName: item.restaurantId.replace(/^r_/, "").replace(/_/g, " "),
    pricePaise: item.pricePaise,
    originalPricePaise: null,
    proteinG: item.proteinG,
    kcal: item.kcal,
    gramsPer10Rupees:
      item.proteinG && item.pricePaise > 0
        ? Number(((item.proteinG / item.pricePaise) * 1000).toFixed(1))
        : null,
    dietTags: item.dietTags,
    rating: item.rating,
    distanceKm: null,
    category: item.category,
  };
}

function matchesDietFallback(item: MenuItemType, diet: Diet): boolean {
  if (diet === "nonveg" || diet === "other") return true;
  if (diet === "veg") return item.isVeg || item.dietTags.includes("veg");
  if (diet === "egg") {
    return item.isVeg || item.dietTags.includes("veg") || item.dietTags.includes("egg");
  }
  return item.dietTags.includes(diet);
}

/**
 * Loads the swipe deck from `/api/dishes/ranked` (using persona diet and active plan price cap),
 * falling back to `/api/swiggy/menu-search` (filtered by diet & maxPrice) if ranked returns empty or errors.
 */
export async function loadSwipeDeck(diet: Diet): Promise<SwipeCardItem[]> {
  let maxPriceRupees: number | undefined;
  try {
    const sub = await apiGet("/api/subscriptions/me", SubscriptionMeResponse);
    if (sub.plan?.pricePerMealPaise) {
      maxPriceRupees = Math.ceil(sub.plan.pricePerMealPaise / 100) + 160;
    }
  } catch {
    // Proceed without price cap if subscription lookup fails
  }

  try {
    const params = new URLSearchParams({
      diet,
      meal: "true",
      limit: "30",
    });
    if (maxPriceRupees !== undefined) {
      params.set("maxPrice", String(maxPriceRupees));
    }
    const ranked = await apiGet(`/api/dishes/ranked?${params.toString()}`, RankedResponse);
    if (ranked.items.length > 0) {
      return ranked.items.map(fromRankedDish);
    }
  } catch {
    // Fall back to menu-search
  }

  const menuItems = await apiGet(
    "/api/swiggy/menu-search?query=bowl&lat=19.0646&lng=72.8355",
    MenuItemList,
  );
  return menuItems
    .filter((item) => matchesDietFallback(item, diet))
    .filter((item) =>
      maxPriceRupees === undefined ? true : item.pricePaise <= maxPriceRupees * 100,
    )
    .map(fromMenuItem);
}

export function loadPlanWeek(): Promise<PlanWeek> {
  return apiGet("/api/plan-week", PlanWeek);
}

export function savePlanPick(date: string, slot: "lunch" | "dinner", dishId: string) {
  return apiPost("/api/plan-week/picks", PicksResultSchema, {
    picks: [{ date, slot, dishId }],
    signals: [],
  });
}

/**
 * Fire-and-forget skip signal recorded for recommendation tuning.
 */
export function sendSkipSignal(dishId: string): void {
  void apiPost("/api/plan-week/picks", PicksResultSchema, {
    picks: [],
    signals: [{ dishId, signal: "skip" }],
  }).catch(() => {
    // Fire-and-forget: ignore network failures
  });
}

export function loadCart(): Promise<Cart> {
  return apiGet("/api/swiggy/cart", Cart);
}

export function updateCartItem(
  itemId: string,
  restaurantId: string,
  quantity: number,
): Promise<Cart> {
  return apiPost("/api/swiggy/cart", Cart, {
    items: [{ itemId, restaurantId, quantity }],
  });
}

const eatlistKey = (persona: Persona) => `eatlist:${persona}`;

export function loadEatlist(persona: Persona): SwipeCardItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(eatlistKey(persona));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SwipeCardItem[]) : [];
  } catch {
    return [];
  }
}

export function saveEatlist(persona: Persona, items: SwipeCardItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(eatlistKey(persona), JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage errors
  }
}
