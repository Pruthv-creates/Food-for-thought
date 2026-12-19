import { Diet } from "@/contracts/common";
import type { RankedDish, RankedResponse } from "@/contracts/engine";
import type { DietVariant } from "@/components/ui";

export const MIN_PROTEIN_PRICE = 80;
export const MAX_PROTEIN_PRICE = 400;
export const DEFAULT_PROTEIN_PRICE = 250;

export const PROTEIN_DIET_OPTIONS: DietVariant[] = [
  "veg",
  "jain",
  "egg",
  "nonveg",
  "vegan",
];

export interface ProteinFilters {
  diet?: Diet;
  maxPrice: number;
  meal: boolean;
  within3km: boolean;
}

export function clampProteinPrice(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PROTEIN_PRICE;
  return Math.min(
    MAX_PROTEIN_PRICE,
    Math.max(MIN_PROTEIN_PRICE, Math.round(value)),
  );
}

/**
 * Parses URL search parameters into `ProteinFilters`, falling back to `defaultDiet`
 * when no `diet` query parameter is present.
 */
export function parseProteinFilters(
  params: { get: (key: string) => string | null },
  defaultDiet?: Diet,
): ProteinFilters {
  const rawDiet = params.get("diet");
  let diet: Diet | undefined;
  if (rawDiet === "all") {
    diet = undefined;
  } else if (rawDiet) {
    const parsed = Diet.safeParse(rawDiet);
    diet = parsed.success ? parsed.data : defaultDiet;
  } else {
    diet = defaultDiet && defaultDiet !== "other" ? defaultDiet : undefined;
  }

  const rawPrice = params.get("maxPrice");
  const maxPrice = rawPrice
    ? clampProteinPrice(Number(rawPrice))
    : DEFAULT_PROTEIN_PRICE;

  const rawMeal = params.get("meal");
  const meal = rawMeal === null ? true : rawMeal !== "false" && rawMeal !== "0";

  const rawDist = params.get("dist");
  const within3km = rawDist !== "all" && rawDist !== "false";

  return { diet, maxPrice, meal, within3km };
}

/**
 * Serializes `ProteinFilters` into URL query parameters.
 */
export function toProteinSearchParams(filters: ProteinFilters): URLSearchParams {
  const sp = new URLSearchParams();
  sp.set("diet", filters.diet ?? "all");
  sp.set("maxPrice", String(clampProteinPrice(filters.maxPrice)));
  sp.set("meal", String(filters.meal));
  sp.set("dist", filters.within3km ? "3" : "all");
  return sp;
}

/**
 * Builds the `/api/dishes/ranked` query string from UI filters.
 */
export function toRankedApiQuery(filters: ProteinFilters): string {
  const sp = new URLSearchParams();
  if (filters.diet) {
    sp.set("diet", filters.diet);
  }
  sp.set("maxPrice", String(clampProteinPrice(filters.maxPrice)));
  sp.set("meal", String(filters.meal));
  sp.set("limit", "30");
  return `/api/dishes/ranked?${sp.toString()}`;
}

/**
 * Formats protein-per-₹10 score consistently (e.g. `2.2g`).
 */
export function formatProteinScore(gramsPer10Rupees: number): string {
  if (!Number.isFinite(gramsPer10Rupees)) return "0.0g";
  return `${gramsPer10Rupees.toFixed(1)}g`;
}

/**
 * Formats the API `excluded` counts for the transparency footer.
 */
export function formatExcludedSummary(
  excluded: RankedResponse["excluded"],
): string {
  const totalHidden =
    excluded.noNutrition +
    excluded.dietUnconfirmed +
    excluded.belowMealKcal +
    excluded.overPrice;

  return `${totalHidden} dishes hidden: ${excluded.noNutrition} no nutrition data / ${excluded.dietUnconfirmed} diet tag not confirmed`;
}

/**
 * Formats the API `relaxed` notice when fewer than 5 results matched.
 */
export function formatRelaxedNotice(
  relaxed: RankedResponse["relaxed"],
): string | null {
  if (!relaxed) return null;
  if (relaxed.field === "maxPrice") {
    return `Relaxed budget to ₹${relaxed.to}`;
  }
  return `Relaxed distance to ${relaxed.to} km`;
}

/**
 * Applies client-side belt-and-suspenders guards:
 * - enforces `<= 3 km` when `within3km` is active
 * - never shows a dish under `jain` filter without a confirmed `"jain"` tag (PRD T3)
 */
export function filterRankedItems(
  items: RankedDish[],
  filters: ProteinFilters,
): RankedDish[] {
  return items.filter((dish) => {
    if (filters.diet === "jain" && !dish.dietTags.includes("jain")) {
      return false;
    }
    if (
      filters.within3km &&
      dish.distanceKm !== null &&
      dish.distanceKm > 3
    ) {
      return false;
    }
    return true;
  });
}
