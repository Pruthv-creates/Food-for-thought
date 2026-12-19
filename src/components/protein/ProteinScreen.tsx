"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Flag,
  Info,
  MapPin,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { Diet } from "@/contracts/common";
import { RankedResponse, type RankedDish } from "@/contracts/engine";
import { Cart } from "@/contracts/swiggy";
import { apiGet, apiPost, useApi } from "@/lib/client/api";
import { useProfile } from "@/lib/client/hooks";
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  PriceTag,
  SegmentedControl,
  Skeleton,
  cn,
  useToast,
} from "@/components/ui";
import { DIET_LABELS } from "@/components/shell";
import {
  filterRankedItems,
  formatExcludedSummary,
  formatProteinScore,
  formatRelaxedNotice,
  MAX_PROTEIN_PRICE,
  MIN_PROTEIN_PRICE,
  parseProteinFilters,
  PROTEIN_DIET_OPTIONS,
  toProteinSearchParams,
  toRankedApiQuery,
  type ProteinFilters,
} from "./filters";

export interface ProteinScreenProps {
  initialQuery?: Record<string, string | undefined>;
}

/**
 * `/protein` — Protein-per-₹10 ranked dish explorer with URL-synced filters,
 * transparent exclusion counts, relaxation notice, and nutrition detail BottomSheet.
 */
export function ProteinScreen({ initialQuery = {} }: ProteinScreenProps) {
  const router = useRouter();
  const { toast } = useToast();
  const profileQuery = useProfile();

  const initialFilters = useMemo(() => {
    const params = {
      get: (k: string) => initialQuery[k] ?? null,
    };
    return parseProteinFilters(params, profileQuery.data?.diet);
  }, [initialQuery, profileQuery.data?.diet]);

  const [dietOverride, setDietOverride] = useState<Diet | "all" | undefined>(
    () => {
      if (initialQuery.diet === "all") return "all";
      const parsed = Diet.safeParse(initialQuery.diet);
      return parsed.success ? parsed.data : undefined;
    },
  );
  const [filterBase, setFilterBase] = useState<Omit<ProteinFilters, "diet">>({
    maxPrice: initialFilters.maxPrice,
    meal: initialFilters.meal,
    within3km: initialFilters.within3km,
  });
  const [selectedDish, setSelectedDish] = useState<RankedDish | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<string[]>([]);

  const personaDiet = profileQuery.data?.diet;
  const resolvedDiet: Diet | undefined =
    dietOverride === "all"
      ? undefined
      : (dietOverride ?? (personaDiet && personaDiet !== "other" ? personaDiet : undefined));

  const filters: ProteinFilters = useMemo(
    () => ({ ...filterBase, diet: resolvedDiet }),
    [filterBase, resolvedDiet],
  );

  const updateFilters = (patch: Partial<ProteinFilters>, explicitDiet = false) => {
    let nextDiet = resolvedDiet;
    if (explicitDiet) {
      nextDiet = patch.diet;
      setDietOverride(patch.diet ?? "all");
    }
    setFilterBase((prev) => {
      const nextBase = {
        maxPrice: patch.maxPrice ?? prev.maxPrice,
        meal: patch.meal ?? prev.meal,
        within3km: patch.within3km ?? prev.within3km,
      };
      const qs = toProteinSearchParams({ ...nextBase, diet: nextDiet }).toString();
      router.replace(`/protein?${qs}`);
      return nextBase;
    });
  };

  const apiPath = toRankedApiQuery(filters);
  const rankedQuery = useApi(`protein:${apiPath}`, () =>
    apiGet(apiPath, RankedResponse),
  );

  const visibleItems = useMemo(
    () => filterRankedItems(rankedQuery.data?.items ?? [], filters),
    [rankedQuery.data?.items, filters],
  );

  const relaxedNotice = formatRelaxedNotice(rankedQuery.data?.relaxed ?? null);

  const handleAddToCart = async (dish: RankedDish) => {
    if (addingId) return;
    if (!dish.restaurantId) {
      toast({
        title: "Kitchen meal",
        description: "Subscribe to Hostel Pass in /plan to schedule kitchen meals.",
        variant: "info",
      });
      return;
    }

    setAddingId(dish.id);
    try {
      const itemId = dish.id.replace(/^swiggy-/, "");
      await apiPost("/api/swiggy/cart", Cart, {
        items: [{ itemId, restaurantId: dish.restaurantId, quantity: 1 }],
      });
      toast({
        title: `Added ${dish.name}`,
        description: `From ${dish.restaurantName}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Couldn't add to cart",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleReportLabel = (dish: RankedDish) => {
    if (!reportedIds.includes(dish.id)) {
      setReportedIds((prev) => [...prev, dish.id]);
    }
    toast({
      title: "Label flagged for review",
      description: `Thanks — we'll double-check ${dish.name}'s nutrition info.`,
      variant: "info",
    });
    setSelectedDish(null);
  };

  return (
    <div className="space-y-4 pb-2">
      {/* Header */}
      <header className="space-y-1">
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink">
          Best protein for your money
        </h1>
        <p className="text-[13px] font-semibold text-muted">
          Grams of protein per ₹10, on the final price after offers
        </p>
      </header>

      {/* Filters */}
      <Card className="space-y-3.5" data-testid="protein-filters">
        {/* Diet chips */}
        <div className="flex flex-wrap gap-2">
          {PROTEIN_DIET_OPTIONS.map((diet) => {
            const active = filters.diet === diet;
            return (
              <Chip
                key={diet}
                diet={diet}
                selected={active}
                onClick={() =>
                  updateFilters({ diet: active ? undefined : diet }, true)
                }
              >
                {DIET_LABELS[diet]}
              </Chip>
            );
          })}
        </div>

        {/* Max price slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[13px]">
            <label htmlFor="protein-max-price" className="font-bold text-ink">
              Max price
            </label>
            <span className="font-extrabold text-brand-text tnum">
              Up to ₹{filters.maxPrice}
            </span>
          </div>
          <input
            id="protein-max-price"
            type="range"
            min={MIN_PROTEIN_PRICE}
            max={MAX_PROTEIN_PRICE}
            step={10}
            value={filters.maxPrice}
            onChange={(e) =>
              updateFilters({ maxPrice: Number(e.target.value) })
            }
            className="w-full accent-brand cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-semibold text-muted tnum">
            <span>₹{MIN_PROTEIN_PRICE}</span>
            <span>₹{MAX_PROTEIN_PRICE}</span>
          </div>
        </div>

        {/* Meals/Snacks + Distance <= 3 km */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            ariaLabel="Meal size"
            value={filters.meal ? "meal" : "snack"}
            onChange={(v) => updateFilters({ meal: v === "meal" })}
            options={[
              { value: "meal", label: "Meals (≥300 kcal)" },
              { value: "snack", label: "Snacks" },
            ]}
          />

          <button
            type="button"
            aria-pressed={filters.within3km}
            onClick={() => updateFilters({ within3km: !filters.within3km })}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-bold transition-colors cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              filters.within3km
                ? "border-brand bg-brand-soft text-brand-text"
                : "border-border-strong bg-surface text-ink",
            )}
          >
            <MapPin size={14} strokeWidth={2} aria-hidden="true" />
            ≤ 3 km
          </button>
        </div>
      </Card>

      {/* Relaxation notice */}
      {relaxedNotice && (
        <div
          role="status"
          data-testid="protein-relaxed-banner"
          className="flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3.5 py-2.5 text-[13px] font-bold text-brand-text"
        >
          <Info size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
          <span>{relaxedNotice}</span>
        </div>
      )}

      {/* Results list */}
      {rankedQuery.isLoading && !rankedQuery.data ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rect" className="h-24" />
          ))}
        </div>
      ) : rankedQuery.error ? (
        <Card className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <AlertCircle size={18} strokeWidth={1.75} className="text-danger shrink-0" aria-hidden="true" />
            <span>Couldn&apos;t load protein rankings.</span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void rankedQuery.refresh()}>
            Retry
          </Button>
        </Card>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="No matching dishes"
          description="Try raising the max price or switching between Meals and Snacks."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                updateFilters({
                  diet: undefined,
                  maxPrice: MAX_PROTEIN_PRICE,
                  meal: false,
                  within3km: false,
                }, true)
              }
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <ol className="space-y-2.5" aria-label="Ranked protein dishes">
          {visibleItems.map((dish, idx) => {
            const primaryDiet = dish.dietTags.find((d) => d !== "other");
            return (
              <li key={dish.id}>
                <Card
                  interactive
                  onClick={() => setSelectedDish(dish)}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-canvas text-[12px] font-extrabold text-ink border border-border tnum">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="truncate text-[15px] font-extrabold text-ink">
                          {dish.name}
                        </h2>
                        {primaryDiet && (
                          <Chip
                            diet={primaryDiet}
                            selected={false}
                            className="min-h-[24px] px-2 py-0.5 text-[10px] pointer-events-none"
                            tabIndex={-1}
                          >
                            {DIET_LABELS[primaryDiet]}
                          </Chip>
                        )}
                      </div>

                      <p className="truncate text-[12px] text-muted">
                        {dish.restaurantName}
                        {dish.distanceKm !== null ? ` · ${dish.distanceKm.toFixed(1)} km` : ""}
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                        <PriceTag
                          finalPaise={dish.finalPricePaise}
                          mrpPaise={dish.originalPricePaise ?? undefined}
                          size="sm"
                          showSavings={false}
                        />
                        <span className="text-[12px] font-bold text-ink tnum">
                          {dish.proteinG}g protein
                          {dish.kcal !== null ? ` · ${dish.kcal} kcal` : ""}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div className="text-right tnum">
                      <span className="block text-[18px] font-extrabold leading-none text-fresh-text">
                        {formatProteinScore(dish.gramsPer10Rupees)}
                      </span>
                      <span className="text-[10px] font-bold text-muted">
                        per ₹10
                      </span>
                    </div>

                    <Button
                      size="sm"
                      variant="primary"
                      loading={addingId === dish.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleAddToCart(dish);
                      }}
                      aria-label={`Add ${dish.name} to cart`}
                      leftIcon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
                    >
                      Add
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {/* Transparency footer */}
      {rankedQuery.data && (
        <footer
          data-testid="protein-excluded-footer"
          className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[12px] font-semibold text-muted tnum"
        >
          {formatExcludedSummary(rankedQuery.data.excluded)}
        </footer>
      )}

      {/* Nutrition source & report BottomSheet */}
      <BottomSheet
        open={Boolean(selectedDish)}
        onClose={() => setSelectedDish(null)}
        title={selectedDish?.name}
        description={selectedDish?.restaurantName}
      >
        {selectedDish && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center tnum">
              <Card padding="sm">
                <p className="text-[11px] font-semibold text-muted">Score</p>
                <p className="text-[16px] font-extrabold text-fresh-text">
                  {formatProteinScore(selectedDish.gramsPer10Rupees)}/₹10
                </p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold text-muted">Protein</p>
                <p className="text-[16px] font-extrabold text-ink">
                  {selectedDish.proteinG}g
                </p>
              </Card>
              <Card padding="sm">
                <p className="text-[11px] font-semibold text-muted">Calories</p>
                <p className="text-[16px] font-extrabold text-ink">
                  {selectedDish.kcal ?? "—"}
                </p>
              </Card>
            </div>

            <div className="flex items-center gap-2 rounded-md border border-border bg-canvas px-3 py-2.5 text-[13px]">
              <ShieldCheck size={18} strokeWidth={1.75} className="text-fresh-text shrink-0" aria-hidden="true" />
              <span>
                Nutrition source:{" "}
                <strong className="font-extrabold text-ink">
                  {selectedDish.nutritionSource === "label"
                    ? "Restaurant label"
                    : "Estimate"}
                </strong>
              </span>
            </div>

            <div className="flex gap-2">
              <Button
                variant="secondary"
                fullWidth
                disabled={reportedIds.includes(selectedDish.id)}
                onClick={() => handleReportLabel(selectedDish)}
                leftIcon={<Flag size={16} strokeWidth={1.75} aria-hidden="true" />}
              >
                {reportedIds.includes(selectedDish.id)
                  ? "Label reported"
                  : "Report wrong label"}
              </Button>
              <Button
                variant="primary"
                fullWidth
                loading={addingId === selectedDish.id}
                onClick={() => void handleAddToCart(selectedDish)}
              >
                Add to cart
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
