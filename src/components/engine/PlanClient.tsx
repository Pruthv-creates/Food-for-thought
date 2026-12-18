"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Utensils,
  X,
  XCircle,
} from "lucide-react";
import type { Plan, PlanMeal, PlanWeek, RankedDish, RankedResponse, SkipResult, Subscription, UserProfile } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";
import { engineFetch, invalidateApiCache, useActivePersona } from "./clientFetch";

interface SubscriptionState {
  subscription: Subscription | null;
  plan: Plan | null;
}

function isoWeekWithOffset(weekOffset: number): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000 + weekOffset * 7 * 86400000);
  const dt = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function PlanClient() {
  const persona = useActivePersona();
  const [weekOffset, setWeekOffset] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subState, setSubState] = useState<SubscriptionState>({ subscription: null, plan: null });
  const [weekData, setWeekData] = useState<PlanWeek | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rankedDishes, setRankedDishes] = useState<RankedDish[]>([]);
  const [pickingMeal, setPickingMeal] = useState<PlanMeal | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [slotsFilter, setSlotsFilter] = useState<"lunch_dinner" | "dinner_only">("lunch_dinner");
  const [confirmPlan, setConfirmPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const fetchLatest = useCallback(async () => {
    const targetWeek = isoWeekWithOffset(weekOffset);
    const [planList, sub, week, me] = await Promise.all([
      engineFetch<Plan[]>("/api/plans", { persona }),
      engineFetch<SubscriptionState>("/api/subscriptions/me", { persona }),
      engineFetch<PlanWeek>(`/api/plan-week?week=${targetWeek}`, { persona }),
      engineFetch<UserProfile>("/api/me", { persona }),
    ]);
    const dishesRes = await engineFetch<RankedResponse>(
      `/api/dishes/ranked?diet=${me.diet}&meal=true&limit=12`,
      { persona },
    );
    return { planList, sub, week, me, dishes: dishesRes.items };
  }, [persona, weekOffset]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { planList, sub, week, me, dishes } = await fetchLatest();
      setPlans(planList);
      setSubState(sub);
      setWeekData(week);
      setProfile(me);
      setRankedDishes(dishes);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Hostel Pass");
    } finally {
      setLoading(false);
    }
  }, [fetchLatest]);

  useEffect(() => {
    let active = true;
    fetchLatest()
      .then(({ planList, sub, week, me, dishes }) => {
        if (!active) return;
        setPlans(planList);
        setSubState(sub);
        setWeekData(week);
        setProfile(me);
        setRankedDishes(dishes);
        setNowMs(Date.now());
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load Hostel Pass");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchLatest]);

  const filteredPlans = useMemo(
    () => plans.filter((p) => p.slots === slotsFilter),
    [plans, slotsFilter],
  );

  async function handleSubscribe(plan: Plan) {
    setBusyId(plan.id);
    setError(null);
    try {
      const res = await engineFetch<{ subscription: Subscription; plan: Plan; mealsCreated: number }>(
        "/api/subscriptions",
        {
          method: "POST",
          body: JSON.stringify({ planId: plan.id }),
        },
      );
      setConfirmPlan(null);
      setBanner(
        `Subscribed to ${res.plan.name}! ${res.mealsCreated} upcoming meals scheduled with diet rotation.`,
      );
      invalidateApiCache("/api/subscriptions/me");
      invalidateApiCache("/api/plan-week");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to subscribe");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubAction(action: "pause" | "resume" | "cancel") {
    setBusyId(`sub-${action}`);
    setError(null);
    try {
      const res = await engineFetch<{ subscription: Subscription; refundPaise: number }>(
        "/api/subscriptions/me",
        {
          method: "PATCH",
          body: JSON.stringify({ action }),
        },
      );
      if (action === "cancel" && res.refundPaise > 0) {
        setBanner(`Plan cancelled. Pro-rata ${formatINR(res.refundPaise)} credited to your wallet.`);
        invalidateApiCache("wallet");
      } else if (action === "pause") {
        setBanner("Pass paused for 7 days — unused meals carried forward.");
      } else {
        setBanner("Hostel Pass resumed!");
      }
      invalidateApiCache("me");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSkipMeal(mealId: string) {
    setBusyId(mealId);
    setError(null);
    try {
      const res = await engineFetch<SkipResult>(`/api/meals/${mealId}/skip`, {
        method: "POST",
      });
      const kindLabel = res.kind === "skip_credit" ? "100% skip credit" : "50% late-skip credit";
      const suggestMsg = res.suggestSmallerPlan
        ? " You skipped 5+ meals this week — consider switching to Dinner Only!"
        : "";
      setBanner(`+${formatINR(res.creditPaise)} added (${kindLabel}).${suggestMsg}`);
      invalidateApiCache("wallet");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not skip meal");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePickDishForMeal(meal: PlanMeal, dish: RankedDish) {
    setBusyId(`pick-${dish.id}`);
    setError(null);
    try {
      await engineFetch<{ updatedCount: number }>("/api/plan-week/picks", {
        method: "POST",
        persona,
        body: JSON.stringify({
          picks: [{ date: meal.date, slot: meal.slot, dishId: dish.id }],
          signals: [],
        }),
      });
      setPickerOpen(false);
      setPickingMeal(null);
      setBanner(`Updated ${meal.date} (${meal.slot}) to ${dish.name}.`);
      await loadAll();
    } catch (err) {
      setPickerOpen(false);
      setPickingMeal(null);
      setError(err instanceof Error ? err.message : "Could not update meal pick");
    } finally {
      setBusyId(null);
    }
  }

  const activeSub = subState.subscription;
  const isSubscribed = Boolean(activeSub && activeSub.status !== "cancelled");

  return (
    <div className="flex flex-col gap-4 pb-6 text-ink">
      {/* Page Subheader */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Hostel Pass</h1>
          <p className="text-xs text-muted">Monthly meal plan · Swiggy Campus</p>
        </div>
        <Link
          href="/wallet"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-fresh-soft px-3 text-xs font-bold text-fresh-text"
        >
          View Wallet
        </Link>
      </div>

      <div className="flex flex-col gap-4">
          {banner && (
            <div
              role="status"
              className="rounded-xl border border-fresh/40 bg-fresh-soft px-4 py-3 text-sm font-semibold text-fresh-text flex items-start justify-between gap-2"
            >
              <span>{banner}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setBanner(null)}
                className="shrink-0 p-1 text-fresh-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger flex items-center justify-between gap-2"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="rounded-lg bg-surface px-3 py-1.5 text-xs font-bold text-danger"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-36 rounded-2xl bg-brand-soft animate-pulse" />
              <div className="h-28 rounded-2xl bg-brand-soft animate-pulse" />
              <div className="h-28 rounded-2xl bg-brand-soft animate-pulse" />
            </div>
          ) : (
            <>
              {/* Hero Card */}
              <section className="rounded-2xl bg-[#3B2E26] text-[#FFEDE4] p-5 shadow-sm flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-brand uppercase">
                    <Sparkles className="h-4 w-4" />
                    {isSubscribed ? "Active Campus Pass" : "Hostel Pass"}
                  </span>
                  {activeSub && (
                    <span className="rounded-full bg-[#1BA672]/20 px-2.5 py-0.5 text-xs font-bold text-[#7CF7BC] uppercase">
                      {activeSub.status}
                    </span>
                  )}
                </div>

                {isSubscribed && subState.plan ? (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight">{subState.plan.name}</h2>
                    <p className="text-sm text-[#FFEDE4]/85 tnum">
                      {formatINR(subState.plan.pricePerMealPaise)}/meal locked · Zero platform fee · Valid till{" "}
                      {activeSub?.endsOn}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const firstPlanned = weekData?.meals.find((m) => m.status === "planned") ?? null;
                          setPickingMeal(firstPlanned);
                          setPickerOpen(true);
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-white"
                      >
                        Pick &amp; swap meals
                      </button>
                      {activeSub?.status === "active" ? (
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleSubAction("pause")}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white"
                        >
                          <PauseCircle className="h-4 w-4" />
                          Pause 7d
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleSubAction("resume")}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-fresh px-3 text-xs font-bold text-white"
                        >
                          <PlayCircle className="h-4 w-4" />
                          Resume
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleSubAction("cancel")}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-[#FFB4AB]"
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight tnum">
                      Meals from ₹99, zero platform fee
                    </h2>
                    <p className="text-sm text-[#FFEDE4]/85">
                      Batched to your hostel shelf at 1 PM & 8 PM. Skip any meal ≥12h early for 100% Swiggy credit back.
                    </p>
                  </>
                )}
              </section>

              {/* Tier Picker (always accessible to subscribe or switch tiers) */}
              <section aria-label="Choose a Pass tier" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold">
                    {isSubscribed ? "Switch Plan Tier" : "Pick Your Monthly Plan"}
                  </h2>
                  <div className="inline-flex rounded-xl bg-brand-soft p-1">
                    <button
                      type="button"
                      onClick={() => setSlotsFilter("lunch_dinner")}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold transition ${
                        slotsFilter === "lunch_dinner"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-muted"
                      }`}
                    >
                      Lunch + Dinner
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlotsFilter("dinner_only")}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold transition ${
                        slotsFilter === "dinner_only"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-muted"
                      }`}
                    >
                      Dinner Only
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {filteredPlans.map((plan) => {
                    const monthlyTotal = plan.mealsPerMonth * plan.pricePerMealPaise + plan.passFeePaise;
                    const isProtein = plan.tier === "protein";
                    const isCurrent = isSubscribed && subState.plan?.id === plan.id;

                    return (
                      <article
                        key={plan.id}
                        data-testid={`plan-card-${plan.tier}`}
                        className={`rounded-2xl bg-surface p-4 border shadow-xs flex flex-col gap-3 ${
                          isProtein ? "border-brand" : "border-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-extrabold">{plan.name}</h3>
                              {isProtein && (
                                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-text">
                                  HIGH PROTEIN
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted mt-0.5">
                              {plan.mealsPerMonth} meals/month · Pass fee {formatINR(plan.passFeePaise)}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-xl font-extrabold text-fresh-text tnum">
                              {formatINR(plan.pricePerMealPaise)}
                            </span>
                            <span className="block text-[11px] text-muted">per meal</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 font-semibold">
                            <ShieldCheck className="h-3.5 w-3.5 text-fresh-text" />
                            No platform fee on Pass meals
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-fresh-soft px-2.5 py-1 font-semibold text-fresh-text">
                            Skip anytime — credit back
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-border">
                          <div className="text-xs text-muted tnum">
                            Monthly total:{" "}
                            <strong className="text-sm text-ink">{formatINR(monthlyTotal)}</strong>
                          </div>
                          <button
                            type="button"
                            disabled={isCurrent || busyId !== null}
                            onClick={() => setConfirmPlan(plan)}
                            className={`min-h-[44px] rounded-xl px-4 text-sm font-bold transition ${
                              isCurrent
                                ? "bg-border text-muted cursor-default"
                                : "bg-brand text-white hover:bg-brand-hover"
                            }`}
                          >
                            {isCurrent ? "Current Plan" : "Subscribe"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Weekly Schedule */}
              <section aria-label="This week's meal plan" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-brand" />
                    <h2 className="text-base font-extrabold">
                      Weekly Meals {weekData ? `(${weekData.week})` : ""}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous week"
                      disabled={weekOffset <= 0}
                      onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                      className="min-h-[36px] min-w-[36px] rounded-lg border border-border-strong bg-surface px-2 text-xs font-bold disabled:opacity-40"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label="Next week"
                      disabled={weekOffset >= 4}
                      onClick={() => setWeekOffset((w) => Math.min(4, w + 1))}
                      className="min-h-[36px] min-w-[36px] rounded-lg border border-border-strong bg-surface px-2 text-xs font-bold disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                </div>
                {weekData && (
                  <p className="text-xs font-semibold text-muted">
                    {weekData.picksOpen
                      ? "Picks open till Wed 8 PM IST — tap Swap on any meal"
                      : "Picks locked for this week (Wed 8 PM cutoff passed) — tap › for open weeks"}
                  </p>
                )}

                {/* Drop-point Batch Fill Preview (P4.2) */}
                {weekData && weekData.batches.length > 0 && (() => {
                  const myDropBatches = profile?.dropPointId
                    ? weekData.batches.filter((b) => b.dropPointId === profile.dropPointId)
                    : weekData.batches;
                  const preview = (myDropBatches.length > 0 ? myDropBatches : weekData.batches).slice(0, 2);
                  return (
                    <div
                      data-testid="plan-batch-preview"
                      className="rounded-2xl bg-surface border border-border p-3.5 space-y-2 shadow-xs"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-ink">Your Drop-Point Batch Fill</span>
                        <span className="text-muted">Min 8 meals / run</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {preview.map((b) => {
                          const pct = Math.min(100, Math.round((b.booked / 8) * 100));
                          return (
                            <div
                              key={`${b.dropPointId}-${b.date}-${b.slot}`}
                              className="rounded-xl bg-canvas px-3 py-2 border border-border"
                            >
                              <div className="flex items-center justify-between text-[11px] font-bold tnum">
                                <span className="uppercase text-brand">
                                  {b.date.slice(5)} · {b.slot}
                                </span>
                                <span className={b.belowMinimum ? "text-brand-text" : "text-fresh-text"}>
                                  {b.booked}/8 {b.belowMinimum ? "· Merging" : "· Ready"}
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full rounded-full bg-brand-soft overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${b.belowMinimum ? "bg-brand" : "bg-fresh"}`}
                                  style={{ width: `${Math.max(8, pct)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Skip-the-Line Canteen quick link (P4.7) */}
                <Link
                  href="/canteen"
                  className="rounded-2xl bg-surface border border-border px-4 py-3 shadow-xs flex items-center justify-between gap-3 hover:border-brand"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-brand">
                      Commuting today?
                    </p>
                    <p className="text-sm font-extrabold text-ink">
                      Skip-the-Line Canteen Pre-Order
                    </p>
                    <p className="text-xs text-muted">
                      10-min pickup slots · OTP shelf collection
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-text">
                    Open →
                  </span>
                </Link>

                {!weekData || weekData.meals.length === 0 ? (
                  <div className="rounded-2xl bg-surface border border-border p-5 text-center">
                    <Utensils className="h-8 w-8 text-brand mx-auto mb-2" />
                    <p className="text-sm font-bold">No meals scheduled this week yet</p>
                    <p className="text-xs text-muted mt-1">
                      Subscribe to Basic or Protein Pass above to auto-fill weekday lunch & dinner slots.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {weekData.meals.map((meal) => {
                      const canSkip =
                        meal.status === "planned" &&
                        new Date(meal.slotStartsAt).getTime() > nowMs;
                      return (
                        <div
                          key={meal.id}
                          data-testid={`plan-meal-${meal.id}`}
                          className="rounded-2xl bg-surface border border-border p-3.5 shadow-xs flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-muted">
                              <span className="font-bold text-ink">{meal.date}</span>
                              <span>·</span>
                              <span className="uppercase font-bold text-brand">{meal.slot}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  meal.status === "planned"
                                    ? "bg-fresh-soft text-fresh-text"
                                    : meal.status === "delivered"
                                      ? "bg-border text-ink"
                                      : "bg-blush-soft text-danger"
                                }`}
                              >
                                {meal.status.replace("_", " ")}
                              </span>
                            </div>
                            <p className="text-sm font-bold truncate mt-0.5">
                              {meal.dishName ?? "Chef Rotation Meal"}
                            </p>
                            <p className="text-xs text-muted truncate tnum">
                              {meal.kitchenName ?? "Campus Kitchen"} · {formatINR(meal.pricePaise)}
                            </p>
                          </div>

                          {canSkip ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {weekData?.picksOpen && (
                                <button
                                  type="button"
                                  disabled={busyId !== null}
                                  onClick={() => {
                                    setPickingMeal(meal);
                                    setPickerOpen(true);
                                  }}
                                  className="min-h-[44px] rounded-xl border border-border-strong bg-surface px-2.5 text-xs font-bold text-ink hover:bg-brand-soft"
                                >
                                  Swap
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyId === meal.id}
                                onClick={() => void handleSkipMeal(meal.id)}
                                className="min-h-[44px] rounded-xl border border-border-strong bg-canvas px-3 text-xs font-bold text-brand-text hover:bg-brand-soft"
                              >
                                {busyId === meal.id ? "Skipping..." : "Skip"}
                              </button>
                            </div>
                          ) : meal.status === "skipped" || meal.status === "late_skip" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-fresh-text shrink-0">
                              <CheckCircle2 className="h-4 w-4" />
                              Credited
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-muted shrink-0">
                              <Clock className="h-3.5 w-3.5" />
                              Done
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        {pickerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pick or swap meal"
            className="fixed inset-0 z-50 bg-black/45 flex items-end justify-center"
          >
            <div className="w-full max-w-[430px] max-h-[80vh] rounded-t-3xl bg-surface p-5 shadow-xl flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold">
                    {pickingMeal
                      ? `Swap ${pickingMeal.date} · ${pickingMeal.slot.toUpperCase()}`
                      : "Pick a Pass Meal"}
                  </h3>
                  <p className="text-xs text-muted">
                    Diet: {profile?.diet.toUpperCase() ?? "VEG"} · Ranked by protein per ₹10
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close meal picker"
                  onClick={() => {
                    setPickerOpen(false);
                    setPickingMeal(null);
                  }}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-full bg-brand-soft"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {!weekData?.picksOpen ? (
                <div className="py-4 space-y-3">
                  <p className="text-sm text-muted">
                    Picks for {weekData?.week} closed on Wednesday 8:00 PM IST. Switch to an upcoming open week to customize your menu.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWeekOffset((w) => Math.max(2, w + 1));
                      setPickerOpen(false);
                      setPickingMeal(null);
                    }}
                    className="min-h-[44px] w-full rounded-xl bg-brand px-4 text-sm font-bold text-white"
                  >
                    Jump to Open Future Week
                  </button>
                </div>
              ) : !pickingMeal ? (
                <p className="text-sm text-muted py-4">
                  No upcoming planned slot found to swap. Subscribe or check next week&apos;s slots.
                </p>
              ) : (
                <div className="overflow-y-auto space-y-2 pr-1">
                  {rankedDishes
                    .filter((d) => d.source === "kitchen")
                    .slice(0, 8)
                    .map((dish) => (
                      <button
                        key={dish.id}
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handlePickDishForMeal(pickingMeal, dish)}
                        className="w-full min-h-[56px] rounded-2xl border border-border bg-canvas p-3 text-left flex items-center justify-between gap-3 hover:border-brand"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{dish.name}</p>
                          <p className="text-xs text-muted truncate">
                            {dish.restaurantName} · {dish.proteinG}g protein · {dish.kcal ?? "—"} kcal
                          </p>
                        </div>
                        <span className="shrink-0 rounded-xl bg-fresh-soft px-2.5 py-1 text-xs font-extrabold text-fresh-text tnum">
                          {dish.gramsPer10Rupees}g/₹10
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
        {confirmPlan && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Hostel Pass subscription"
            className="fixed inset-0 z-50 bg-black/45 flex items-end justify-center"
          >
            <div className="w-full max-w-[430px] rounded-t-3xl bg-surface p-5 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold">Confirm {confirmPlan.name}</h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setConfirmPlan(null)}
                  className="h-11 w-11 inline-flex items-center justify-center rounded-full bg-brand-soft"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="rounded-2xl bg-canvas border border-border p-4 space-y-2 text-sm tnum">
                <div className="flex justify-between">
                  <span className="text-muted">
                    {confirmPlan.mealsPerMonth} meals × {formatINR(confirmPlan.pricePerMealPaise)}
                  </span>
                  <span className="font-bold">
                    {formatINR(confirmPlan.mealsPerMonth * confirmPlan.pricePerMealPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Monthly Hostel Pass fee</span>
                  <span className="font-bold">{formatINR(confirmPlan.passFeePaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Platform fee on Pass meals</span>
                  <span className="font-bold text-fresh-text">₹0</span>
                </div>
                <div className="border-t border-border pt-2 flex justify-between text-base font-extrabold">
                  <span>Total (demo simulated)</span>
                  <span>
                    {formatINR(
                      confirmPlan.mealsPerMonth * confirmPlan.pricePerMealPaise +
                        confirmPlan.passFeePaise,
                    )}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={busyId === confirmPlan.id}
                onClick={() => void handleSubscribe(confirmPlan)}
                className="min-h-[48px] w-full rounded-2xl bg-brand text-white font-extrabold text-base shadow-sm"
              >
                {busyId === confirmPlan.id ? "Activating Pass..." : "Activate Hostel Pass"}
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
