/**
 * Swiggy gateway contracts (Food, Dineout, Instamart via MCP or mocks).
 * Owner: Pruthvi (D3). Changes need a DECISIONS.md entry.
 */
import { z } from "zod";
import { Diet, IsoDate, IsoDateTime, LatLngQuery, Paise } from "./common";

export const SwiggyMode = z.enum(["mock", "live"]);
export type SwiggyMode = z.infer<typeof SwiggyMode>;

export const Restaurant = z.object({
  id: z.string(),
  name: z.string(),
  cuisines: z.array(z.string()),
  rating: z.number().min(0).max(5).nullable(),
  etaMinutes: z.number().int().nullable(),
  distanceKm: z.number().nullable(),
  costForTwoPaise: Paise.nullable(),
  isOpen: z.boolean(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  offers: z.array(z.string()).default([]),
});
export type Restaurant = z.infer<typeof Restaurant>;

export const MenuItem = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  description: z.string().nullable().default(null),
  category: z.string().nullable().default(null),
  pricePaise: Paise,
  isVeg: z.boolean(),
  dietTags: z.array(Diet).default([]),
  proteinG: z.number().nullable(),
  kcal: z.number().nullable(),
  rating: z.number().nullable().default(null),
  inStock: z.boolean().default(true),
});
export type MenuItem = z.infer<typeof MenuItem>;

export const MenuCategory = z.object({ name: z.string(), items: z.array(MenuItem) });
export const Menu = z.object({ restaurant: Restaurant, categories: z.array(MenuCategory) });
export type Menu = z.infer<typeof Menu>;

export const RestaurantSearchQuery = LatLngQuery.extend({ query: z.string().max(100).default("") });
export const MenuSearchQuery = LatLngQuery.extend({ query: z.string().min(1).max(100) });

export const CartItem = z.object({
  itemId: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  quantity: z.number().int().min(1),
  unitPricePaise: Paise,
  totalPaise: Paise,
});
export type CartItem = z.infer<typeof CartItem>;

export const Cart = z.object({
  items: z.array(CartItem),
  restaurantIds: z.array(z.string()),
  itemTotalPaise: Paise,
  deliveryFeePaise: Paise,
  platformFeePaise: Paise,
  taxesPaise: Paise,
  discountPaise: Paise,
  totalPaise: Paise,
  couponCode: z.string().nullable(),
  /** Hash of cart contents + total + expiry. Required to place an order. */
  confirmToken: z.string().nullable(),
});
export type Cart = z.infer<typeof Cart>;

export const CartUpdate = z.object({
  items: z.array(
    z.object({ itemId: z.string(), restaurantId: z.string(), quantity: z.number().int().min(0).max(50) }),
  ),
});
export type CartUpdate = z.infer<typeof CartUpdate>;

export const Coupon = z.object({
  code: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  discountPaise: Paise.nullable(),
  minOrderPaise: Paise.nullable(),
  applicable: z.boolean(),
});
export type Coupon = z.infer<typeof Coupon>;

export const ApplyCouponRequest = z.object({ code: z.string().min(1) });

export const PaymentOption = z.object({
  id: z.string(),
  kind: z.enum(["upi", "card", "cod", "wallet", "other"]),
  label: z.string(),
  available: z.boolean(),
});
export type PaymentOption = z.infer<typeof PaymentOption>;

export const OrderStatus = z.enum(["PLACED", "PREPARING", "PICKED_UP", "ARRIVING", "DELIVERED", "CANCELLED"]);
export type OrderStatus = z.infer<typeof OrderStatus>;

/** GET /api/swiggy/orders?limit (D-015) */
export const OrderListQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) });

export const PlaceOrderRequest = z.object({ confirmToken: z.string().min(8), paymentMethodId: z.string() });
export type PlaceOrderRequest = z.infer<typeof PlaceOrderRequest>;

export const Order = z.object({
  id: z.string(),
  /** true when no real Swiggy order was placed (mock mode or ALLOW_REAL_ORDERS=false) */
  isDemo: z.boolean(),
  status: OrderStatus,
  restaurantIds: z.array(z.string()),
  items: z.array(CartItem),
  totalPaise: Paise,
  placedAt: IsoDateTime,
  etaMinutes: z.number().int().nullable(),
  riderName: z.string().nullable(),
});
export type Order = z.infer<typeof Order>;

export const OrderTrack = z.object({
  orderId: z.string(),
  status: OrderStatus,
  etaMinutes: z.number().int().nullable(),
  updatedAt: IsoDateTime,
  steps: z.array(z.object({ status: OrderStatus, at: IsoDateTime.nullable() })),
});
export type OrderTrack = z.infer<typeof OrderTrack>;

export const DineoutRestaurant = z.object({
  id: z.string(),
  name: z.string(),
  cuisines: z.array(z.string()),
  rating: z.number().nullable(),
  distanceKm: z.number().nullable(),
  costForTwoPaise: Paise.nullable(),
  offers: z.array(z.string()).default([]),
});
export type DineoutRestaurant = z.infer<typeof DineoutRestaurant>;

export const DineoutSlot = z.object({
  id: z.string(),
  startsAt: IsoDateTime,
  offPeak: z.boolean(),
  available: z.boolean(),
});
export type DineoutSlot = z.infer<typeof DineoutSlot>;

/** GET /api/swiggy/dineout/restaurants?query&lat&lng (D-015) */
export const DineoutSearchQuery = RestaurantSearchQuery;
/** GET /api/swiggy/dineout/restaurants/:id/slots?date&guests (D-015) */
export const DineoutSlotsQuery = z.object({
  date: IsoDate,
  guests: z.coerce.number().int().min(1).max(40),
});

export const DineoutBookRequest = z.object({
  restaurantId: z.string(),
  slotId: z.string(),
  guests: z.number().int().min(1).max(40),
});
export type DineoutBookRequest = z.infer<typeof DineoutBookRequest>;

export const DineoutBooking = DineoutBookRequest.extend({
  id: z.string(),
  status: z.enum(["CONFIRMED", "PENDING", "CANCELLED"]),
  isDemo: z.boolean(),
});
export type DineoutBooking = z.infer<typeof DineoutBooking>;

export const InstamartProduct = z.object({
  id: z.string(),
  name: z.string(),
  pricePaise: Paise,
  quantityLabel: z.string(),
  inStock: z.boolean(),
});
export type InstamartProduct = z.infer<typeof InstamartProduct>;

/** GET /api/swiggy/instamart/search?query (D-015) */
export const InstamartSearchQuery = z.object({ query: z.string().max(100).default("") });

/** POST /api/swiggy/instamart/cart (D-015): a priced quote for a recipe cart. */
export const InstamartCartRequest = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(20) })).min(1).max(40),
});
export type InstamartCartRequest = z.infer<typeof InstamartCartRequest>;

export const InstamartCart = z.object({
  items: z.array(z.object({ product: InstamartProduct, quantity: z.number().int(), totalPaise: Paise })),
  itemTotalPaise: Paise,
  deliveryFeePaise: Paise,
  totalPaise: Paise,
  isDemo: z.boolean(),
});
export type InstamartCart = z.infer<typeof InstamartCart>;

export const SwiggyStatus = z.object({
  mode: SwiggyMode,
  connected: z.boolean(),
  lastError: z.string().nullable(),
  tools: z.record(z.string(), z.number().int()),
});
export type SwiggyStatus = z.infer<typeof SwiggyStatus>;
