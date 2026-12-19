import type { Diet } from "@/contracts/common";
import type { PlanMeal, PlanWeek } from "@/contracts/engine";

export type SwipeMode = "plan" | "order";
export type SwipeDirection = "right" | "left" | "up";

export interface SwipeCardItem {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  pricePaise: number;
  originalPricePaise: number | null;
  proteinG: number | null;
  kcal: number | null;
  gramsPer10Rupees: number | null;
  dietTags: Diet[];
  rating: number | null;
  distanceKm: number | null;
  category: string | null;
}

export interface PlanSlotEntry {
  id: string;
  date: string;
  slot: PlanMeal["slot"];
  status: PlanMeal["status"];
  dishId: string | null;
  dishName: string | null;
  proteinG: number | null;
  pricePaise: number;
  /** True when assigned during this swipe session (or pre-filled). */
  filled: boolean;
}

export interface SwipeHistoryEntry {
  cardIndex: number;
  item: SwipeCardItem;
  direction: SwipeDirection;
  assignedSlotIndex: number | null;
  previousSlotState: PlanSlotEntry | null;
  routedToSavedDueToLimit: boolean;
}

export interface SwipeState {
  mode: SwipeMode;
  deck: SwipeCardItem[];
  currentIndex: number;
  swipedCount: number;
  rightSwipeCount: number;
  sinceSummaryCount: number;
  showSummarySheet: boolean;
  showTopFive: boolean;
  planSlots: PlanSlotEntry[];
  initialCartRestaurantIds: string[];
  cartRestaurantIds: string[];
  cartItems: { itemId: string; restaurantId: string; item: SwipeCardItem }[];
  savedItems: SwipeCardItem[];
  skippedIds: string[];
  history: SwipeHistoryEntry[];
  limitWarning: string | null;
}

export const MAX_UNDO_HISTORY = 3;
export const MAX_CART_RESTAURANTS = 5;
export const SUMMARY_INTERVAL = 10;
export const TOP_FIVE_NO_RIGHT_THRESHOLD = 20;

export type SwipeAction =
  | {
      type: "INIT";
      mode: SwipeMode;
      deck: SwipeCardItem[];
      planWeek?: PlanWeek | null;
      cartRestaurantIds?: string[];
      savedItems?: SwipeCardItem[];
    }
  | { type: "SWIPE"; direction: SwipeDirection }
  | { type: "UNDO" }
  | { type: "ROLLBACK_LAST"; reason?: string }
  | { type: "DISMISS_SUMMARY" }
  | { type: "OPEN_SUMMARY" }
  | { type: "DISMISS_TOP_FIVE" }
  | { type: "CLEAR_WARNING" };
