/**
 * SwiggyGateway: the one interface every domain uses to reach Swiggy Food, Dineout and Instamart.
 * Owner: Pruthvi (D3). Server-only. Client code calls the HTTP routes under /api/swiggy/*.
 *
 * SWIGGY_MODE=mock (default) → MockGateway (fixtures, in-memory cart per persona).
 * SWIGGY_MODE=live → McpGateway (Swiggy's real MCP servers, after one login).
 */
import type { Persona } from "@/contracts/common";
import type {
  Cart,
  CartUpdate,
  Coupon,
  DineoutBookRequest,
  DineoutBooking,
  DineoutRestaurant,
  DineoutSlot,
  InstamartCart,
  InstamartCartRequest,
  InstamartProduct,
  Menu,
  MenuItem,
  Order,
  OrderTrack,
  PaymentOption,
  PlaceOrderRequest,
  Restaurant,
  SwiggyMode,
} from "@/contracts/swiggy";
import { McpGateway } from "./mcp/McpGateway";
import { MockGateway } from "./mock/MockGateway";

export type GeoQuery = { query: string; lat: number; lng: number };

/** One gateway instance acts for one persona (their cart, orders and bookings). */
export interface SwiggyGateway {
  readonly mode: SwiggyMode;

  // Food: discovery
  searchRestaurants(q: GeoQuery): Promise<Restaurant[]>;
  getMenu(restaurantId: string): Promise<Menu>;
  searchMenu(q: GeoQuery): Promise<MenuItem[]>;

  // Food: cart (quantity 0 removes an item; items from several restaurants are kept grouped)
  getCart(): Promise<Cart>;
  updateCart(items: CartUpdate["items"]): Promise<Cart>;
  flushCart(): Promise<Cart>;
  listCoupons(): Promise<Coupon[]>;
  applyCoupon(code: string): Promise<Cart>;
  removeCoupon(): Promise<Cart>;
  getPaymentOptions(): Promise<PaymentOption[]>;

  // Food: orders
  placeOrder(req: PlaceOrderRequest): Promise<Order>;
  getOrder(id: string): Promise<Order>;
  trackOrder(id: string): Promise<OrderTrack>;
  listOrders(q: { limit: number }): Promise<Order[]>;

  // Dineout
  dineoutSearch(q: GeoQuery): Promise<DineoutRestaurant[]>;
  dineoutSlots(q: { restaurantId: string; date: string; guests: number }): Promise<DineoutSlot[]>;
  dineoutBook(req: DineoutBookRequest): Promise<DineoutBooking>;

  // Instamart
  instamartSearch(q: { query: string }): Promise<InstamartProduct[]>;
  instamartCart(items: InstamartCartRequest["items"]): Promise<InstamartCart>;
}

export function swiggyMode(): SwiggyMode {
  return process.env.SWIGGY_MODE === "live" ? "live" : "mock";
}

/** Server code: `const gw = getGateway(getPersona(req)); await gw.searchRestaurants(...)`. */
export function getGateway(persona: Persona): SwiggyGateway {
  return swiggyMode() === "live" ? new McpGateway(persona) : new MockGateway(persona);
}
