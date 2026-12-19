import type { PlanWeek } from "@/contracts/engine";
import {
  MAX_CART_RESTAURANTS,
  MAX_UNDO_HISTORY,
  SUMMARY_INTERVAL,
  TOP_FIVE_NO_RIGHT_THRESHOLD,
  type PlanSlotEntry,
  type SwipeAction,
  type SwipeCardItem,
  type SwipeMode,
  type SwipeState,
} from "./types";

/**
 * Normalizes `PlanWeek.meals` into up to 14 (7 days × 2 slots) calendar entries.
 * Slots that already have a `dishId` or non-planned status are marked `filled`
 * so swipes never overwrite occupied slots.
 */
export function buildPlanSlots(planWeek?: PlanWeek | null): PlanSlotEntry[] {
  if (!planWeek) return [];
  return planWeek.meals.slice(0, 14).map((m) => ({
    id: m.id,
    date: m.date,
    slot: m.slot,
    status: m.status,
    dishId: m.dishId,
    dishName: m.dishName,
    proteinG: null,
    pricePaise: m.pricePaise,
    filled: Boolean(m.dishId) || m.status !== "planned",
  }));
}

/**
 * Finds the index of the next open, unassigned `planned` slot.
 */
export function getNextEmptySlotIndex(slots: PlanSlotEntry[]): number {
  return slots.findIndex((s) => !s.filled && s.status === "planned" && !s.dishId);
}

export function createInitialSwipeState(
  mode: SwipeMode,
  deck: SwipeCardItem[] = [],
  planWeek?: PlanWeek | null,
  cartRestaurantIds: string[] = [],
  savedItems: SwipeCardItem[] = [],
): SwipeState {
  return {
    mode,
    deck,
    currentIndex: 0,
    swipedCount: 0,
    rightSwipeCount: 0,
    sinceSummaryCount: 0,
    showSummarySheet: false,
    showTopFive: false,
    planSlots: buildPlanSlots(planWeek),
    initialCartRestaurantIds: [...new Set(cartRestaurantIds)],
    cartRestaurantIds: [...new Set(cartRestaurantIds)],
    cartItems: [],
    savedItems,
    skippedIds: [],
    history: [],
    limitWarning: null,
  };
}

function appendHistory(
  history: SwipeState["history"],
  entry: SwipeState["history"][number],
): SwipeState["history"] {
  const next = [...history, entry];
  return next.length > MAX_UNDO_HISTORY
    ? next.slice(next.length - MAX_UNDO_HISTORY)
    : next;
}

/**
 * Pure reducer governing card stack progression, plan slot assignment,
 * 5-restaurant order limit, 3-step undo, 10-card summary, and 20-card Top 5 fallback.
 */
export function swipeReducer(state: SwipeState, action: SwipeAction): SwipeState {
  switch (action.type) {
    case "INIT":
      return createInitialSwipeState(
        action.mode,
        action.deck,
        action.planWeek,
        action.cartRestaurantIds ?? [],
        action.savedItems ?? [],
      );

    case "DISMISS_SUMMARY":
      return { ...state, showSummarySheet: false, sinceSummaryCount: 0 };

    case "OPEN_SUMMARY":
      return { ...state, showSummarySheet: true };

    case "DISMISS_TOP_FIVE":
      return { ...state, showTopFive: false };

    case "CLEAR_WARNING":
      return { ...state, limitWarning: null };

    case "SWIPE": {
      const card = state.deck[state.currentIndex];
      if (!card) return state;

      const nextIndex = state.currentIndex + 1;
      const swipedCount = state.swipedCount + 1;
      const sinceSummaryCount = state.sinceSummaryCount + 1;

      let rightSwipeCount = state.rightSwipeCount;
      let planSlots = state.planSlots;
      let cartRestaurantIds = state.cartRestaurantIds;
      let cartItems = state.cartItems;
      let savedItems = state.savedItems;
      let skippedIds = state.skippedIds;
      let limitWarning: string | null = null;
      let assignedSlotIndex: number | null = null;
      let previousSlotState: PlanSlotEntry | null = null;
      let routedToSavedDueToLimit = false;

      if (action.direction === "right") {
        rightSwipeCount += 1;

        if (state.mode === "plan") {
          const slotIdx = getNextEmptySlotIndex(state.planSlots);
          if (slotIdx !== -1) {
            assignedSlotIndex = slotIdx;
            previousSlotState = state.planSlots[slotIdx];
            planSlots = state.planSlots.map((slot, idx) =>
              idx === slotIdx
                ? {
                    ...slot,
                    dishId: card.id,
                    dishName: card.name,
                    proteinG: card.proteinG,
                    pricePaise: card.pricePaise,
                    filled: true,
                  }
                : slot,
            );
          } else {
            limitWarning = "All 14 weekly slots are already filled.";
          }
        } else {
          const alreadyInCart = cartRestaurantIds.includes(card.restaurantId);
          if (!alreadyInCart && cartRestaurantIds.length >= MAX_CART_RESTAURANTS) {
            routedToSavedDueToLimit = true;
            limitWarning =
              "Multi-restaurant limit (5 max) reached — saved to your Eatlist instead.";
            if (!savedItems.some((s) => s.id === card.id)) {
              savedItems = [card, ...savedItems];
            }
          } else {
            if (!alreadyInCart) {
              cartRestaurantIds = [...cartRestaurantIds, card.restaurantId];
            }
            cartItems = [
              ...cartItems,
              { itemId: card.id, restaurantId: card.restaurantId, item: card },
            ];
            if (cartRestaurantIds.length === MAX_CART_RESTAURANTS && !alreadyInCart) {
              limitWarning =
                "Multi-restaurant limit: 5 restaurants in cart. Extra restaurants go to Saved.";
            }
          }
        }
      } else if (action.direction === "up") {
        if (!savedItems.some((s) => s.id === card.id)) {
          savedItems = [card, ...savedItems];
        }
      } else {
        skippedIds = [...skippedIds, card.id];
      }

      const showTopFive =
        swipedCount >= TOP_FIVE_NO_RIGHT_THRESHOLD && rightSwipeCount === 0;
      const showSummarySheet =
        !showTopFive && sinceSummaryCount >= SUMMARY_INTERVAL;

      return {
        ...state,
        currentIndex: nextIndex,
        swipedCount,
        rightSwipeCount,
        sinceSummaryCount: showSummarySheet ? 0 : sinceSummaryCount,
        showSummarySheet,
        showTopFive,
        planSlots,
        cartRestaurantIds,
        cartItems,
        savedItems,
        skippedIds,
        limitWarning,
        history: appendHistory(state.history, {
          cardIndex: state.currentIndex,
          item: card,
          direction: action.direction,
          assignedSlotIndex,
          previousSlotState,
          routedToSavedDueToLimit,
        }),
      };
    }

    case "UNDO":
    case "ROLLBACK_LAST": {
      const last = state.history[state.history.length - 1];
      if (!last) return state;

      let planSlots = state.planSlots;
      let cartItems = state.cartItems;
      let cartRestaurantIds = state.cartRestaurantIds;
      let savedItems = state.savedItems;
      let skippedIds = state.skippedIds;
      let rightSwipeCount = state.rightSwipeCount;

      if (last.direction === "right") {
        rightSwipeCount = Math.max(0, rightSwipeCount - 1);
        if (
          state.mode === "plan" &&
          last.assignedSlotIndex !== null &&
          last.previousSlotState
        ) {
          planSlots = state.planSlots.map((slot, idx) =>
            idx === last.assignedSlotIndex ? last.previousSlotState! : slot,
          );
        } else if (state.mode === "order") {
          if (last.routedToSavedDueToLimit) {
            savedItems = savedItems.filter((s) => s.id !== last.item.id);
          } else {
            const removeIdx = cartItems.findLastIndex(
              (c) => c.itemId === last.item.id,
            );
            if (removeIdx !== -1) {
              cartItems = [
                ...cartItems.slice(0, removeIdx),
                ...cartItems.slice(removeIdx + 1),
              ];
            }
            const stillHasRestaurant =
              state.initialCartRestaurantIds.includes(last.item.restaurantId) ||
              cartItems.some(
                (c) => c.restaurantId === last.item.restaurantId,
              );
            if (!stillHasRestaurant) {
              cartRestaurantIds = cartRestaurantIds.filter(
                (id) => id !== last.item.restaurantId,
              );
            }
          }
        }
      } else if (last.direction === "up") {
        savedItems = savedItems.filter((s) => s.id !== last.item.id);
      } else {
        skippedIds = skippedIds.filter((id) => id !== last.item.id);
      }

      return {
        ...state,
        currentIndex: last.cardIndex,
        swipedCount: Math.max(0, state.swipedCount - 1),
        rightSwipeCount,
        sinceSummaryCount: Math.max(0, state.sinceSummaryCount - 1),
        showSummarySheet: false,
        planSlots,
        cartItems,
        cartRestaurantIds,
        savedItems,
        skippedIds,
        history: state.history.slice(0, -1),
        limitWarning:
          action.type === "ROLLBACK_LAST" && action.reason
            ? action.reason
            : null,
      };
    }

    default:
      return state;
  }
}
