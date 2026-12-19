import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  filterRankedItems,
  formatExcludedSummary,
  formatProteinScore,
  parseProteinFilters,
  ProteinScreen,
  toProteinSearchParams,
  toRankedApiQuery,
} from "@/components/protein";
import { ToastProvider } from "@/components/ui";
import { invalidateApiCache, setActivePersona } from "@/lib/client/api";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    push: vi.fn(),
  }),
}));

describe("protein filter & formatting helpers", () => {
  it("maps URL query params and persona default diet to API query", () => {
    const parsedDefault = parseProteinFilters(new URLSearchParams(""), "jain");
    expect(parsedDefault).toEqual({
      diet: "jain",
      maxPrice: 250,
      meal: true,
      within3km: true,
    });
    expect(toRankedApiQuery(parsedDefault)).toBe(
      "/api/dishes/ranked?diet=jain&maxPrice=250&meal=true&limit=30",
    );

    const parsedExplicit = parseProteinFilters(
      new URLSearchParams("diet=egg&maxPrice=180&meal=false&dist=all"),
      "veg",
    );
    expect(parsedExplicit).toEqual({
      diet: "egg",
      maxPrice: 180,
      meal: false,
      within3km: false,
    });
    expect(toProteinSearchParams(parsedExplicit).toString()).toBe(
      "diet=egg&maxPrice=180&meal=false&dist=all",
    );
  });

  it("formats protein-per-₹10 score and excluded counts", () => {
    expect(formatProteinScore(2.24)).toBe("2.2g");
    expect(formatProteinScore(1)).toBe("1.0g");
    expect(
      formatExcludedSummary({
        noNutrition: 4,
        dietUnconfirmed: 2,
        belowMealKcal: 1,
        overPrice: 3,
      }),
    ).toBe("10 dishes hidden: 4 no nutrition data / 2 diet tag not confirmed");
  });

  it("never keeps a dish without a confirmed jain tag under jain filter (PRD T3)", () => {
    const filtered = filterRankedItems(
      [
        {
          id: "swiggy-1",
          source: "swiggy",
          name: "Veg Thali",
          restaurantName: "Annapurna",
          restaurantId: "r_annapurna",
          finalPricePaise: 15000,
          originalPricePaise: null,
          proteinG: 20,
          kcal: 500,
          dietTags: ["veg"],
          gramsPer10Rupees: 1.3,
          nutritionSource: "label",
          distanceKm: 1.2,
        },
        {
          id: "swiggy-2",
          source: "swiggy",
          name: "Jain Paneer Bowl",
          restaurantName: "Mahavir",
          restaurantId: "r_mahavir",
          finalPricePaise: 18000,
          originalPricePaise: null,
          proteinG: 22,
          kcal: 520,
          dietTags: ["veg", "jain"],
          gramsPer10Rupees: 1.2,
          nutritionSource: "label",
          distanceKm: 0.9,
        },
      ],
      { diet: "jain", maxPrice: 250, meal: true, within3km: true },
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe("Jain Paneer Bowl");
  });
});

function okJson(data: unknown) {
  return new Response(JSON.stringify({ ok: true, data }), { status: 200 });
}

describe("ProteinScreen integration", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    setActivePersona("riya");
    invalidateApiCache();
    replaceMock.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("renders ranked rows, excluded footer, relaxation notice, bottom sheet, and Add to cart", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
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
      if (url.startsWith("/api/dishes/ranked")) {
        return okJson({
          items: [
            {
              id: "swiggy-r_protein_bowl_lab_i01",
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
          ],
          excluded: {
            noNutrition: 5,
            dietUnconfirmed: 3,
            belowMealKcal: 2,
            overPrice: 1,
          },
          relaxed: { field: "maxPrice", from: 140, to: 180 },
        });
      }
      if (url === "/api/swiggy/cart") {
        return okJson({
          items: [],
          restaurantIds: ["r_protein_bowl_lab"],
          itemTotalPaise: 24900,
          deliveryFeePaise: 0,
          platformFeePaise: 0,
          taxesPaise: 0,
          discountPaise: 0,
          totalPaise: 24900,
          couponCode: null,
          confirmToken: null,
        });
      }
      return okJson(null);
    });
    global.fetch = fetchMock;

    render(
      <ToastProvider>
        <ProteinScreen />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Paneer Tikka Power Bowl")).toBeInTheDocument();
      expect(screen.getByText("1.3g")).toBeInTheDocument();
      expect(screen.getByTestId("protein-relaxed-banner")).toHaveTextContent(
        "Relaxed budget to ₹180",
      );
      expect(screen.getByTestId("protein-excluded-footer")).toHaveTextContent(
        "11 dishes hidden: 5 no nutrition data / 3 diet tag not confirmed",
      );
    });

    // Add to cart strips swiggy- prefix for MockGateway compatibility
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /add paneer tikka power bowl to cart/i }),
      );
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/swiggy/cart",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              itemId: "r_protein_bowl_lab_i01",
              restaurantId: "r_protein_bowl_lab",
              quantity: 1,
            },
          ],
        }),
      }),
    );

    // Tap row -> opens BottomSheet with nutrition source & Report wrong label
    fireEvent.click(screen.getByText("Paneer Tikka Power Bowl"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Restaurant label")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /report wrong label/i }));
    expect(screen.getByText(/Label flagged for review/i)).toBeInTheDocument();
  });
});
