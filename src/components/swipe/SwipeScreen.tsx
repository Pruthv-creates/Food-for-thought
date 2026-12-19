"use client";

import React, { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { Bookmark, Check, RotateCcw, X } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  SegmentedControl,
  Skeleton,
  useToast,
} from "@/components/ui";
import { ApiError, useActivePersona } from "@/lib/client/api";
import { useProfile } from "@/lib/client/hooks";
import {
  loadCart,
  loadEatlist,
  loadPlanWeek,
  loadSwipeDeck,
  saveEatlist,
  savePlanPick,
  sendSkipSignal,
  updateCartItem,
} from "./api";
import { PlanMiniCalendar } from "./PlanMiniCalendar";
import { createInitialSwipeState, getNextEmptySlotIndex, swipeReducer } from "./reducer";
import { SwipeCard } from "./SwipeCard";
import { SwipeSummarySheet, TopFivePicksView } from "./SwipeSummarySheet";
import type { SwipeCardItem, SwipeDirection, SwipeMode } from "./types";

export interface SwipeScreenProps {
  initialMode?: SwipeMode;
}

/**
 * Interactive `/swipe?mode=plan|order` screen with framer-motion drag cards,
 * keyboard arrows, 3-step undo, 10-card summary, and 20-card Top 5 fallback.
 */
export function SwipeScreen({ initialMode = "plan" }: SwipeScreenProps) {
  const router = useRouter();
  const { toast } = useToast();
  const persona = useActivePersona();
  const profileQuery = useProfile();

  const [mode, setMode] = useState<SwipeMode>(initialMode);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [picksOpen, setPicksOpen] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const [state, dispatch] = useReducer(
    swipeReducer,
    createInitialSwipeState(initialMode),
  );

  const submittingRef = useRef(false);
  const personaSeqRef = useRef(0);

  const diet = profileQuery.data?.diet ?? "veg";

  // Load deck + mode-specific state whenever persona, diet, mode, or retry changes
  useEffect(() => {
    const seq = ++personaSeqRef.current;
    submittingRef.current = false;
    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled || seq !== personaSeqRef.current) return;
      setLoading(true);
      setError(null);
      dispatch({ type: "INIT", mode, deck: [] });

      try {
        const [deck, planWeek, cart] = await Promise.all([
          loadSwipeDeck(diet),
          mode === "plan" ? loadPlanWeek().catch(() => null) : Promise.resolve(null),
          mode === "order" ? loadCart().catch(() => null) : Promise.resolve(null),
        ]);

        if (cancelled || seq !== personaSeqRef.current) return;

        setPicksOpen(planWeek ? planWeek.picksOpen : true);
        dispatch({
          type: "INIT",
          mode,
          deck,
          planWeek,
          cartRestaurantIds: cart?.restaurantIds ?? [],
          savedItems: loadEatlist(persona),
        });
      } catch (err) {
        if (cancelled || seq !== personaSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load dishes.");
      } finally {
        if (!cancelled && seq === personaSeqRef.current) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [persona, diet, mode, reloadTick]);

  const handleModeChange = (next: SwipeMode) => {
    setMode(next);
    router.replace(`/swipe?mode=${next}`);
  };

  const handleSwipe = useCallback(
    async (direction: SwipeDirection) => {
      if (submittingRef.current) return;
      const card = state.deck[state.currentIndex];
      if (!card) return;

      // Capture slot/restaurant state before optimistic dispatch
      const targetSlotIdx =
        mode === "plan" && direction === "right"
          ? getNextEmptySlotIndex(state.planSlots)
          : -1;
      const targetSlot =
        targetSlotIdx !== -1 ? state.planSlots[targetSlotIdx] : null;
      const wouldExceedRestaurants =
        mode === "order" &&
        direction === "right" &&
        !state.cartRestaurantIds.includes(card.restaurantId) &&
        state.cartRestaurantIds.length >= 5;

      dispatch({ type: "SWIPE", direction });

      if (direction === "left") {
        sendSkipSignal(card.id);
        return;
      }

      if (direction === "up" || wouldExceedRestaurants) {
        const nextSaved = [card, ...state.savedItems.filter((s) => s.id !== card.id)];
        saveEatlist(persona, nextSaved);
        toast({
          title: wouldExceedRestaurants
            ? "Multi-restaurant limit (5 max)"
            : `Saved ${card.name}`,
          description: wouldExceedRestaurants
            ? "Added to your Eatlist instead."
            : "Added to your Eatlist.",
          variant: wouldExceedRestaurants ? "warning" : "info",
        });
        return;
      }

      // Right swipe persistence with optimistic rollback on error
      const activeSeq = personaSeqRef.current;
      submittingRef.current = true;
      try {
        if (mode === "plan") {
          if (!targetSlot) {
            toast({
              title: "Weekly plan full",
              description: "All 14 slots are already filled.",
              variant: "warning",
            });
            return;
          }
          await savePlanPick(targetSlot.date, targetSlot.slot, card.id);
          if (activeSeq !== personaSeqRef.current) return;
          toast({
            title: `Added to ${targetSlot.slot}`,
            description: `${card.name} · ${targetSlot.date}`,
            variant: "success",
          });
        } else {
          await updateCartItem(card.id, card.restaurantId, 1);
          if (activeSeq !== personaSeqRef.current) return;
          toast({
            title: `Added ${card.name}`,
            description: `From ${card.restaurantName}`,
            variant: "success",
          });
        }
      } catch (err) {
        if (activeSeq !== personaSeqRef.current) return;
        const message =
          err instanceof ApiError
            ? err.message
            : "Could not save pick. Rolled back.";
        dispatch({ type: "ROLLBACK_LAST", reason: message });
        toast({ title: "Pick not saved", description: message, variant: "error" });
      } finally {
        if (activeSeq === personaSeqRef.current) {
          submittingRef.current = false;
        }
      }
    },
    [state.deck, state.currentIndex, state.planSlots, state.cartRestaurantIds, state.savedItems, mode, persona, toast],
  );

  const handleUndo = useCallback(async () => {
    const last = state.history[state.history.length - 1];
    if (!last || submittingRef.current) return;

    if (
      mode === "plan" &&
      last.direction === "right" &&
      last.assignedSlotIndex !== null
    ) {
      toast({
        title: "Can't undo saved Pass pick here",
        description: "Swap or skip this meal from /plan instead.",
        variant: "warning",
      });
      return;
    }

    dispatch({ type: "UNDO" });

    if (last.direction === "up" || last.routedToSavedDueToLimit) {
      saveEatlist(
        persona,
        state.savedItems.filter((s) => s.id !== last.item.id),
      );
      return;
    }

    if (last.direction === "right" && mode === "order") {
      try {
        await updateCartItem(last.item.id, last.item.restaurantId, 0);
      } catch {
        // Best-effort cart reversal
      }
    }
  }, [state.history, state.savedItems, mode, persona, toast]);

  const handleTopFivePick = async (item: SwipeCardItem) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      if (mode === "plan") {
        const slotIdx = getNextEmptySlotIndex(state.planSlots);
        if (slotIdx === -1) {
          toast({ title: "Weekly plan full", variant: "warning" });
          return;
        }
        const slot = state.planSlots[slotIdx];
        await savePlanPick(slot.date, slot.slot, item.id);
        toast({ title: `Added ${item.name} to ${slot.slot}`, variant: "success" });
      } else {
        await updateCartItem(item.id, item.restaurantId, 1);
        toast({ title: `Added ${item.name} to cart`, variant: "success" });
      }
      dispatch({ type: "DISMISS_TOP_FIVE" });
    } catch (err) {
      toast({
        title: "Could not add dish",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      submittingRef.current = false;
    }
  };

  // Desktop keyboard arrows
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        void handleSwipe("right");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        void handleSwipe("left");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        void handleSwipe("up");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSwipe]);

  const visibleCards = state.deck.slice(state.currentIndex, state.currentIndex + 2);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[20px] font-extrabold tracking-tight text-ink">
          Swipe to {mode === "plan" ? "plan" : "order"}
        </h1>
        <SegmentedControl
          ariaLabel="Swipe mode"
          value={mode}
          onChange={(v) => handleModeChange(v as SwipeMode)}
          options={[
            { value: "plan", label: "Plan" },
            { value: "order", label: "Order" },
          ]}
        />
      </div>

      {mode === "plan" && (
        <PlanMiniCalendar slots={state.planSlots} picksOpen={picksOpen} />
      )}

      {state.limitWarning && (
        <div
          role="status"
          className="rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-[12px] font-bold text-ink"
        >
          {state.limitWarning}
        </div>
      )}

      {loading ? (
        <Skeleton variant="card" className="h-[340px]" />
      ) : error ? (
        <Card className="space-y-3 text-center">
          <p className="text-[14px] text-muted">{error}</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Retry
          </Button>
        </Card>
      ) : state.showTopFive ? (
        <TopFivePicksView
          dishes={state.deck}
          onPick={(item) => void handleTopFivePick(item)}
          onKeepSwiping={() => dispatch({ type: "DISMISS_TOP_FIVE" })}
        />
      ) : visibleCards.length === 0 ? (
        <EmptyState
          title="You've seen every dish!"
          description="Check your summary or reload the deck to browse again."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {state.history.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Undo last swipe"
                  onClick={() => void handleUndo()}
                  leftIcon={<RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />}
                >
                  Undo ({state.history.length})
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => dispatch({ type: "OPEN_SUMMARY" })}
              >
                View summary
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setReloadTick((t) => t + 1)}
              >
                Reload deck
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="relative h-[340px] w-full">
            <AnimatePresence>
              {visibleCards
                .slice()
                .reverse()
                .map((item, reverseIdx) => {
                  const isTop = reverseIdx === visibleCards.length - 1;
                  return (
                    <SwipeCard
                      key={item.id}
                      item={item}
                      isTop={isTop}
                      stackOffset={isTop ? 0 : 1}
                      onSwipe={(dir) => void handleSwipe(dir)}
                    />
                  );
                })}
            </AnimatePresence>
          </div>

          {/* Accessible action bar */}
          <div className="flex items-center justify-center gap-3 pt-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={state.history.length === 0}
              onClick={() => void handleUndo()}
              aria-label="Undo last swipe"
              leftIcon={<RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              Undo ({state.history.length})
            </Button>

            <button
              type="button"
              onClick={() => void handleSwipe("left")}
              aria-label="Skip dish"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger-soft text-danger shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger cursor-pointer"
            >
              <X size={22} strokeWidth={2.25} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleSwipe("up")}
              aria-label="Save to Eatlist"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-blush/40 bg-blush-soft text-blush-text shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blush cursor-pointer"
            >
              <Bookmark size={20} strokeWidth={2} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleSwipe("right")}
              aria-label={mode === "plan" ? "Add to weekly plan" : "Add to cart"}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-fresh text-on-fresh shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fresh cursor-pointer"
            >
              <Check size={22} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      <SwipeSummarySheet
        open={state.showSummarySheet}
        onClose={() => dispatch({ type: "DISMISS_SUMMARY" })}
        mode={mode}
        planSlots={state.planSlots}
        cartItems={state.cartItems}
        deck={state.deck.slice(state.currentIndex)}
      />
    </div>
  );
}
