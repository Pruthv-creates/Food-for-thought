import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PlanWeek } from "@/contracts/engine";
import {
  createInitialSwipeState,
  MAX_UNDO_HISTORY,
  SwipeScreen,
  swipeReducer,
  type SwipeCardItem,
} from "@/components/swipe";
import { ToastProvider } from "@/components/ui";
import { invalidateApiCache, setActivePersona } from "@/lib/client/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
  }),
}));

function makeDish(idx: number, restaurantId = `r_${idx}`): SwipeCardItem {
  return {
    id: `dish_${idx}`,
    name: `Dish ${idx}`,
    restaurantId,
    restaurantName: `Kitchen ${restaurantId}`,
    pricePaise: 15000,
    originalPricePaise: null,
    proteinG: 24,
    kcal: 480,
    gramsPer10Rupees: 1.6,
    dietTags: ["veg"],
    rating: 4.4,
    distanceKm: 0.5,
    category: "Bowls",
  };
}

function makePlanWeek(filledCount = 1): PlanWeek {
  const meals = Array.from({ length: 14 }, (_, idx) => {
    const day = String(15 + Math.floor(idx / 2)).padStart(2, "0");
    const slot = idx % 2 === 0 ? ("lunch" as const) : ("dinner" as const);
    const isFilled = idx < filledCount;
    return {
      id: `pm_${idx}`,
      date: `2026-12-${day}`,
      slot,
      slotStartsAt: `2026-12-${day}T13:00:00+05:30`,
      dishId: isFilled ? `existing_${idx}` : null,
      dishName: isFilled ? `Existing ${idx}` : null,
      kitchenName: isFilled ? "Existing Kitchen" : null,
      pricePaise: 9900,
      status: "planned" as const,
    };
  });

  return {
    week: "2026-W51",
    picksCloseAt: "2026-12-16T20:00:00+05:30",
    picksOpen: true,
    meals,
    batches: [],
  };
}

describe("swipeReducer", () => {
  it("caps undo history at 3 cards and restores state on UNDO", () => {
    const deck = Array.from({ length: 6 }, (_, i) => makeDish(i));
    let state = createInitialSwipeState("plan", deck, makePlanWeek(0));

    for (let i = 0; i < 5; i += 1) {
      state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    }

    expect(state.currentIndex).toBe(5);
    expect(state.history).toHaveLength(MAX_UNDO_HISTORY);
    expect(state.planSlots.filter((s) => s.dishId !== null)).toHaveLength(5);

    state = swipeReducer(state, { type: "UNDO" });
    expect(state.currentIndex).toBe(4);
    expect(state.planSlots[4].dishId).toBeNull();
    expect(state.history).toHaveLength(2);
  });

  it("skips occupied plan slots and warns when all 14 slots are full", () => {
    const deck = [makeDish(1), makeDish(2)];
    // 13 of 14 slots already occupied
    let state = createInitialSwipeState("plan", deck, makePlanWeek(13));

    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    expect(state.planSlots[13].dishId).toBe("dish_1");
    expect(state.limitWarning).toBeNull();

    // 2nd swipe has no empty slots left
    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    expect(state.limitWarning).toMatch(/all 14 weekly slots/i);
  });

  it("enforces the 5-restaurant limit in order mode and routes 6th to saved", () => {
    const deck = Array.from({ length: 6 }, (_, i) => makeDish(i, `rest_${i}`));
    let state = createInitialSwipeState("order", deck);

    for (let i = 0; i < 5; i += 1) {
      state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    }
    expect(state.cartRestaurantIds).toHaveLength(5);
    expect(state.savedItems).toHaveLength(0);

    // 6th distinct restaurant routes to savedItems with warning
    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    expect(state.cartRestaurantIds).toHaveLength(5);
    expect(state.savedItems).toHaveLength(1);
    expect(state.savedItems[0].id).toBe("dish_5");
    expect(state.limitWarning).toMatch(/5 max/i);
  });

  it("counts pre-existing cart restaurants toward the 5-restaurant limit and preserves them on UNDO", () => {
    const deck = [makeDish(1, "rest_existing"), makeDish(2, "rest_new")];
    let state = createInitialSwipeState(
      "order",
      deck,
      null,
      ["rest_existing", "rest_a", "rest_b", "rest_c", "rest_d"],
    );

    // Adding from pre-existing restaurant succeeds (still 5)
    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    expect(state.cartRestaurantIds).toHaveLength(5);
    expect(state.cartItems).toHaveLength(1);

    // Undoing keeps rest_existing because it was already in the server cart
    state = swipeReducer(state, { type: "UNDO" });
    expect(state.cartRestaurantIds).toContain("rest_existing");
    expect(state.cartRestaurantIds).toHaveLength(5);

    // Swiping right on a 6th distinct restaurant routes to savedItems
    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    state = swipeReducer(state, { type: "SWIPE", direction: "right" });
    expect(state.savedItems.some((s) => s.id === "dish_2")).toBe(true);
  });

  it("triggers summary sheet after 10 cards and Top 5 picks after 20 skips", () => {
    const deck = Array.from({ length: 22 }, (_, i) => makeDish(i));
    let state = createInitialSwipeState("order", deck);

    for (let i = 0; i < 10; i += 1) {
      state = swipeReducer(state, { type: "SWIPE", direction: "left" });
    }
    expect(state.showSummarySheet).toBe(true);
    state = swipeReducer(state, { type: "DISMISS_SUMMARY" });

    for (let i = 10; i < 20; i += 1) {
      state = swipeReducer(state, { type: "SWIPE", direction: "left" });
    }
    expect(state.showTopFive).toBe(true);
    expect(state.showSummarySheet).toBe(false);
  });
});

function okJson(data: unknown) {
  return new Response(JSON.stringify({ ok: true, data }), { status: 200 });
}

describe("SwipeScreen integration", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    setActivePersona("riya");
    invalidateApiCache();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("persists right-swipe pick, sends skip signal on left swipe, and rolls back on failure", async () => {
    let pickAttempt = 0;
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/me")) {
        return okJson({
          id: "u_riya",
          persona: "riya",
          name: "Riya",
          year: 2,
          residenceType: "pg_no_meals",
          diet: "veg",
          proteinGoal: true,
          hostelId: "h1",
          dropPointId: "dp1",
          studentVerified: true,
          onboarded: true,
        });
      }
      if (url.startsWith("/api/subscriptions/me")) {
        return okJson({ subscription: { id: "s1", userId: "u_riya", planId: "p1", status: "active", startsOn: "2026-12-01", endsOn: "2026-12-31" }, plan: { id: "p1", name: "Basic", tier: "basic", slots: "lunch_dinner", mealsPerMonth: 40, pricePerMealPaise: 9900, passFeePaise: 9900 } });
      }
      if (url.startsWith("/api/dishes/ranked")) {
        return okJson({
          items: [
            { id: "d1", source: "swiggy", name: "Paneer Bowl", restaurantName: "Bowl Lab", restaurantId: "r1", finalPricePaise: 19900, originalPricePaise: null, proteinG: 28, kcal: 500, dietTags: ["veg"], gramsPer10Rupees: 1.4, nutritionSource: "label", distanceKm: 0.5 },
            { id: "d2", source: "swiggy", name: "Soya Bowl", restaurantName: "Bowl Lab", restaurantId: "r1", finalPricePaise: 17900, originalPricePaise: null, proteinG: 26, kcal: 480, dietTags: ["veg"], gramsPer10Rupees: 1.5, nutritionSource: "label", distanceKm: 0.5 },
            { id: "d3", source: "swiggy", name: "Tofu Bowl", restaurantName: "Bowl Lab", restaurantId: "r1", finalPricePaise: 18900, originalPricePaise: null, proteinG: 25, kcal: 460, dietTags: ["veg"], gramsPer10Rupees: 1.3, nutritionSource: "label", distanceKm: 0.5 },
          ],
          excluded: { noNutrition: 0, dietUnconfirmed: 0, belowMealKcal: 0, overPrice: 0 },
          relaxed: null,
        });
      }
      if (url === "/api/plan-week") {
        return okJson(makePlanWeek(0));
      }
      if (url === "/api/plan-week/picks" && init?.method === "POST") {
        const body = JSON.parse(init.body as string);
        if (body.signals?.length > 0) {
          return okJson({ updatedCount: 0, signalsRecorded: 1 });
        }
        pickAttempt += 1;
        if (pickAttempt === 2) {
          return new Response(
            JSON.stringify({ ok: false, error: { code: "PICKS_CLOSED", message: "Picks closed Wed 8 PM" } }),
            { status: 409 },
          );
        }
        return okJson({ updatedCount: 1, signalsRecorded: 0 });
      }
      return okJson(null);
    });
    global.fetch = fetchMock;

    render(
      <ToastProvider>
        <SwipeScreen initialMode="plan" />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Picks close Wed 8 PM")).toBeInTheDocument();
      expect(screen.getByText("Paneer Bowl")).toBeInTheDocument();
    });

    // Left swipe sends skip signal
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /skip dish/i }));
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/plan-week/picks",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ picks: [], signals: [{ dishId: "d1", signal: "skip" }] }),
      }),
    );

    // Right swipe persists pick #1
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to weekly plan/i }));
    });
    expect(pickAttempt).toBe(1);

    // Persisted plan pick cannot be undone silently locally
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /undo last swipe/i }));
    });
    expect(screen.getByText(/Can't undo saved Pass pick here/i)).toBeInTheDocument();

    // 2nd right swipe hits 409 PICKS_CLOSED -> rolls back slot and shows error
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to weekly plan/i }));
    });
    expect(screen.getAllByText(/Picks closed Wed 8 PM/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Tofu Bowl")).toBeInTheDocument();
  });

  it("reverses order cart item with quantity:0 on undo and resets on persona change", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const persona = new Headers(init?.headers).get("x-persona") ?? "riya";

      if (url.startsWith("/api/me")) {
        return okJson({
          id: `u_${persona}`,
          persona,
          name: persona === "kabir" ? "Kabir" : "Riya",
          year: 2,
          residenceType: "pg_no_meals",
          diet: persona === "kabir" ? "nonveg" : "veg",
          proteinGoal: true,
          hostelId: "h1",
          dropPointId: "dp1",
          studentVerified: true,
          onboarded: true,
        });
      }
      if (url.startsWith("/api/subscriptions/me")) {
        return okJson({ subscription: null, plan: null });
      }
      if (url.startsWith("/api/dishes/ranked")) {
        const dishName = persona === "kabir" ? "Chicken Tikka" : "Paneer Bowl";
        return okJson({
          items: [
            { id: `${persona}_d1`, source: "swiggy", name: dishName, restaurantName: "Bowl Lab", restaurantId: "r1", finalPricePaise: 19900, originalPricePaise: null, proteinG: 28, kcal: 500, dietTags: [persona === "kabir" ? "nonveg" : "veg"], gramsPer10Rupees: 1.4, nutritionSource: "label", distanceKm: 0.5 },
          ],
          excluded: { noNutrition: 0, dietUnconfirmed: 0, belowMealKcal: 0, overPrice: 0 },
          relaxed: null,
        });
      }
      if (url === "/api/swiggy/cart") {
        return okJson({
          items: [],
          restaurantIds: ["r_existing_1"],
          itemTotalPaise: 0,
          deliveryFeePaise: 0,
          platformFeePaise: 0,
          taxesPaise: 0,
          discountPaise: 0,
          totalPaise: 0,
          couponCode: null,
          confirmToken: null,
        });
      }
      return okJson(null);
    });
    global.fetch = fetchMock;

    render(
      <ToastProvider>
        <SwipeScreen initialMode="order" />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Paneer Bowl")).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to cart/i }));
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /undo last swipe/i }));
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/swiggy/cart",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          items: [{ itemId: "riya_d1", restaurantId: "r1", quantity: 0 }],
        }),
      }),
    );

    // Persona switch resets deck and loads Kabir's dish
    await act(async () => {
      setActivePersona("kabir");
    });

    await waitFor(() => {
      expect(screen.getByText("Chicken Tikka")).toBeInTheDocument();
    });
  });
});
