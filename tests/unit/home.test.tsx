import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HomeScreen } from "@/components/home";
import { invalidateApiCache, setActivePersona } from "@/lib/client/api";

const RIYA_PROFILE = {
  id: "u_riya",
  persona: "riya",
  name: "Riya Sharma",
  year: 2,
  residenceType: "pg_no_meals",
  diet: "veg",
  proteinGoal: true,
  hostelId: "h_tsec_pg_north",
  dropPointId: "TSEC Gate Shelf",
  studentVerified: true,
  onboarded: true,
};

const KABIR_PROFILE = {
  ...RIYA_PROFILE,
  id: "u_kabir",
  persona: "kabir",
  name: "Kabir Mehta",
  residenceType: "family",
  diet: "nonveg",
  proteinGoal: false,
};

const PLANS = [
  {
    id: "plan_basic",
    name: "Basic Pass",
    tier: "basic",
    slots: "lunch_dinner",
    mealsPerMonth: 40,
    pricePerMealPaise: 9900,
    passFeePaise: 9900,
  },
];

const SUBSCRIPTION_ACTIVE = {
  subscription: {
    id: "sub_1",
    userId: "u_riya",
    planId: "plan_basic",
    status: "active",
    startsOn: "2026-12-01",
    endsOn: "2026-12-31",
  },
  plan: PLANS[0],
};

const PLAN_WEEK = {
  week: "2026-W51",
  picksCloseAt: "2026-12-23T20:00:00+05:30",
  picksOpen: true,
  meals: [
    {
      id: "pm_1",
      date: "2026-12-18",
      slot: "lunch",
      slotStartsAt: "2026-12-18T13:00:00+05:30",
      dishId: "d1",
      dishName: "Paneer Tikka Power Bowl",
      kitchenName: "Protein Bowl Lab",
      pricePaise: 24900,
      status: "planned",
    },
  ],
  batches: [
    {
      dropPointId: "TSEC Gate Shelf",
      date: "2026-12-18",
      slot: "lunch",
      booked: 12,
      belowMinimum: false,
    },
  ],
};

const RANKED_DISHES = {
  items: [
    {
      id: "d1",
      source: "swiggy",
      name: "Paneer Tikka Power Bowl",
      restaurantName: "Protein Bowl Lab",
      restaurantId: "r_protein_bowl_lab",
      finalPricePaise: 24900,
      originalPricePaise: 28900,
      proteinG: 32,
      kcal: 610,
      dietTags: ["veg"],
      gramsPer10Rupees: 1.3,
      nutritionSource: "label",
      distanceKm: 0.6,
    },
    {
      id: "d2",
      source: "swiggy",
      name: "Soya Chunk Masala Bowl",
      restaurantName: "Protein Bowl Lab",
      restaurantId: "r_protein_bowl_lab",
      finalPricePaise: 19900,
      originalPricePaise: null,
      proteinG: 28,
      kcal: 520,
      dietTags: ["veg"],
      gramsPer10Rupees: 1.4,
      nutritionSource: "label",
      distanceKm: 0.6,
    },
  ],
  excluded: { noNutrition: 0, dietUnconfirmed: 0, belowMealKcal: 0, overPrice: 0 },
  relaxed: null,
};

const WINDOWS = [
  {
    id: "win_1pm",
    dropPointId: "TSEC Main Gate Shelf",
    label: "1 PM lunch window",
    slotAt: new Date(Date.now() + 55 * 60_000).toISOString(),
    cutoffAt: new Date(Date.now() + 18 * 60_000).toISOString(),
    status: "open",
    minOrders: 8,
    ordersJoined: 6,
    windowFeePaise: 500,
  },
];

const NEARBY_POOLS = {
  pools: [
    {
      id: "pool_1",
      hostId: "u_riya",
      hostelId: "TSEC PG North",
      restaurantId: "r_protein_bowl_lab",
      restaurantName: "Protein Bowl Lab",
      expiresAt: new Date(Date.now() + 11 * 60_000).toISOString(),
      status: "open",
      members: [
        {
          userId: "u_riya",
          alias: "Riya S., Block B",
          items: [],
          amountPaise: 24900,
          paid: true,
          isHost: true,
          countsTowardTier: true,
        },
      ],
      totalPaise: 24900,
      tierDiscountPct: 10,
      nextTierAtPaise: 50000,
      deliveryFeePerMemberPaise: 1300,
    },
  ],
};

const WALLET_RIYA = {
  balancePaise: 11000,
  expiringSoon: { amountPaise: 5500, on: "2026-12-28" },
  nonCashable: true,
};

function okJson(data: unknown) {
  return new Response(JSON.stringify({ ok: true, data }), { status: 200 });
}

describe("HomeScreen", () => {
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

  it("renders all 6 sections with real API contracts for subscribed persona", async () => {
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/me")) return okJson(RIYA_PROFILE);
      if (url.startsWith("/api/subscriptions/me")) return okJson(SUBSCRIPTION_ACTIVE);
      if (url.startsWith("/api/plans")) return okJson(PLANS);
      if (url.startsWith("/api/plan-week")) return okJson(PLAN_WEEK);
      if (url.startsWith("/api/dishes/ranked")) return okJson(RANKED_DISHES);
      if (url.startsWith("/api/windows")) return okJson(WINDOWS);
      if (url.startsWith("/api/pools/nearby")) return okJson(NEARBY_POOLS);
      if (url.startsWith("/api/wallet")) return okJson(WALLET_RIYA);
      return new Response(JSON.stringify({ ok: false, error: { code: "NOT_FOUND", message: "missing" } }), {
        status: 404,
      });
    });

    render(<HomeScreen />);

    const nextMeal = screen.getByTestId("home-next-meal");
    const quickActions = screen.getByTestId("home-quick-actions");
    const proteinScroller = screen.getByTestId("home-protein-scroller");
    const dropWindow = screen.getByTestId("home-drop-window");
    const nearbyPools = screen.getByTestId("home-nearby-pools");
    const walletStrip = screen.getByTestId("home-wallet-strip");

    await waitFor(() => {
      expect(within(nextMeal).getByText(/Hi Riya/i)).toBeInTheDocument();
      expect(within(nextMeal).getByText("Paneer Tikka Power Bowl")).toBeInTheDocument();
      expect(within(quickActions).getByText("Ask Campus AI")).toBeInTheDocument();
      expect(within(quickActions).getByText("Reel to order")).toBeInTheDocument();
      expect(within(proteinScroller).getByText("Paneer Tikka Power Bowl")).toBeInTheDocument();
      expect(within(proteinScroller).getByText("Soya Chunk Masala Bowl")).toBeInTheDocument();
      expect(within(dropWindow).getByText("1 PM lunch window")).toBeInTheDocument();
      expect(within(nearbyPools).getByText("Protein Bowl Lab")).toBeInTheDocument();
      expect(within(walletStrip).getByText(/₹55 expiring soon/i)).toBeInTheDocument();
    });
  });

  it("renders Hostel Pass promo from /api/plans and empty states when lists are empty", async () => {
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/me")) return okJson(KABIR_PROFILE);
      if (url.startsWith("/api/subscriptions/me")) return okJson({ subscription: null, plan: null });
      if (url.startsWith("/api/plans")) return okJson(PLANS);
      if (url.startsWith("/api/dishes/ranked")) {
        return okJson({
          items: [],
          excluded: { noNutrition: 0, dietUnconfirmed: 0, belowMealKcal: 0, overPrice: 0 },
          relaxed: null,
        });
      }
      if (url.startsWith("/api/windows")) return okJson([]);
      if (url.startsWith("/api/pools/nearby")) return okJson({ pools: [] });
      if (url.startsWith("/api/wallet")) {
        return okJson({ balancePaise: 4500, expiringSoon: null, nonCashable: true });
      }
      return okJson(null);
    });

    render(<HomeScreen />);

    await waitFor(() => {
      expect(screen.getByText(/Meals from ₹99, skip anytime, credit back/i)).toBeInTheDocument();
      expect(screen.getByText(/No protein matches/i)).toBeInTheDocument();
      expect(screen.getByText(/No open drop windows/i)).toBeInTheDocument();
      expect(screen.getByText(/No pools open right now/i)).toBeInTheDocument();
    });
  });

  it("shows section error states on API failure and updates on persona change + refresh", async () => {
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const persona = new Headers(init?.headers).get("x-persona") ?? "riya";

      if (url.startsWith("/api/me")) {
        return okJson(persona === "kabir" ? KABIR_PROFILE : RIYA_PROFILE);
      }
      if (url.startsWith("/api/subscriptions/me")) {
        return okJson({ subscription: null, plan: null });
      }
      if (url.startsWith("/api/plans")) return okJson(PLANS);
      if (url.startsWith("/api/dishes/ranked")) {
        return new Response(
          JSON.stringify({ ok: false, error: { code: "INTERNAL", message: "db error" } }),
          { status: 500 },
        );
      }
      if (url.startsWith("/api/windows")) return okJson([]);
      if (url.startsWith("/api/pools/nearby")) return okJson({ pools: [] });
      if (url.startsWith("/api/wallet")) return okJson(WALLET_RIYA);
      return okJson(null);
    });

    render(<HomeScreen />);

    await waitFor(() => {
      expect(screen.getByText(/Hi Riya/i)).toBeInTheDocument();
      expect(screen.getByText(/Couldn't load protein rankings/i)).toBeInTheDocument();
    });

    await act(async () => {
      setActivePersona("kabir");
    });

    await waitFor(() => {
      expect(screen.getByText(/Hi Kabir/i)).toBeInTheDocument();
    });

    const callsBefore = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.length;
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /refresh home feed/i }));
    });
    expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(callsBefore);
  });
});
