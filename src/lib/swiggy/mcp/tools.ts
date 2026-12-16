/**
 * The Swiggy tools we use, with their argument types. Names and arguments follow
 * https://mcp.swiggy.com/builders/docs/reference/ and fixtures/swiggy/mcp-tools.json.
 * Answers come back as `unknown`; mappers.ts turns them into our contracts.
 */
import { callTool } from "./client";

export type At = { latitude: number; longitude: number };
/** One chosen option of a customisable dish, for example its size. */
export type Choice = { group_id: string; variation_id: string };
export type FoodCartLine = { menu_item_id: string; quantity: number; variants?: Choice[]; variantsV2?: Choice[] };

const food = <A extends Record<string, unknown>>(name: string) => (args: A) => callTool("food", name, args);
const dineout = <A extends Record<string, unknown>>(name: string) => (args: A) => callTool("dineout", name, args);
const instamart = <A extends Record<string, unknown>>(name: string) => (args: A) => callTool("instamart", name, args);

export const tools = {
  getAddresses: food<Partial<At> & { page?: number }>("get_addresses"),
  searchRestaurants: food<At & { query: string; offset?: number }>("search_restaurants"),
  getRestaurantMenu: food<{ addressId: string; restaurantId: string; page: number; pageSize: number }>("get_restaurant_menu"),
  searchMenu: food<At & { query: string; restaurantIdOfAddedItem?: string }>("search_menu"),

  getFoodCart: food<{ addressId: string }>("get_food_cart"),
  updateFoodCart: food<{ restaurantId: string; cartItems: FoodCartLine[]; addressId: string }>("update_food_cart"),
  flushFoodCart: food<Record<string, never>>("flush_food_cart"),
  fetchFoodCoupons: food<{ restaurantId: string; addressId: string }>("fetch_food_coupons"),
  applyFoodCoupon: food<{ couponCode: string; addressId: string }>("apply_food_coupon"),
  getPaymentOptions: food<{ addressId: string }>("get_payment_options"),

  /** Places a REAL order. Only McpGateway.placeReal() may call it. Never retried. */
  placeFoodOrder: food<{ addressId: string; paymentMethod: string }>("place_food_order"),
  getFoodOrders: food<{ addressId: string; orderCount: number }>("get_food_orders"),
  getFoodOrderDetails: food<{ orderId: string }>("get_food_order_details"),
  trackFoodOrder: food<{ orderId: string }>("track_food_order"),

  searchDineout: dineout<At & { query: string; limit: number }>("search_restaurants_dineout"),
  getDineoutSlots: dineout<At & { restaurantId: string; date: string }>("get_available_slots"),
  /** Books a REAL table. Never retried. */
  bookTable: dineout<At & { restaurantId: string; slotId: number; itemId: string; reservationTime: number; guestCount: number }>("book_table"),

  searchProducts: instamart<{ query: string; addressId: string }>("search_products"),
  updateInstamartCart: instamart<{ selectedAddressId: string; items: { spinId: string; skuId: string; quantity: number }[] }>("update_cart"),
};
