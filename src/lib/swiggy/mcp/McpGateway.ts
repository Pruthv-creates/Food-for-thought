/**
 * McpGateway: the Swiggy gateway in live mode, on Swiggy's real MCP servers.
 *
 * There is one Swiggy account, so every persona shares its real cart and order history.
 * Real orders and table bookings happen only with ALLOW_REAL_ORDERS=true. Otherwise placeOrder and
 * dineoutBook never contact Swiggy and return a demo order or booking (isDemo: true).
 */
import { randomBytes } from "node:crypto";
import type { Persona } from "@/contracts/common";
import {
  DineoutBooking,
  Menu,
  Order,
  OrderTrack,
  type Cart,
  type CartItem,
  type CartUpdate,
  type Coupon,
  type DineoutBookRequest,
  type DineoutRestaurant,
  type DineoutSlot,
  type InstamartCart,
  type InstamartCartRequest,
  type InstamartProduct,
  type MenuItem,
  type OrderStatus,
  type PaymentOption,
  type PlaceOrderRequest,
  type Restaurant,
} from "@/contracts/swiggy";
import { ApiError } from "@/lib/api/respond";
import type { GeoQuery, SwiggyGateway } from "../gateway";
import { campus } from "../mock/fixtures";
import * as map from "./mappers";
import { tools, type At, type FoodCartLine } from "./tools";

const MINUTE = 60_000;
const TOKEN_TTL = 15 * MINUTE;
/** Swiggy limits how often we may call, and menus change slowly. */
const CACHE_TTL = 10 * MINUTE;
const MENU_PAGES = 2; // 8 categories each
const MAX_ITEMS = 5_000;
const MAX_HISTORY = 15; // Swiggy's limit
/** Swiggy's limit for orders placed by apps like this one. */
const MAX_ORDER_PAISE = 1_000_00;
const STEPS: [OrderStatus, number][] = [["PLACED", 0], ["PREPARING", 0.05], ["PICKED_UP", 0.55], ["ARRIVING", 0.85], ["DELIVERED", 1]];

type Address = { id: string; isCampus: boolean };
/** What we must remember about a dish to put it in the cart. */
type KnownItem = { restaurantId: string; name: string; selection?: map.Selection | null };
type Held = { token: string; fingerprint: string; cart: Cart; expires: number };
type LiveState = {
  address: Promise<Address> | null;
  items: Map<string, KnownItem>;
  cache: Map<string, { value: Promise<unknown>; expires: number }>;
  etas: Map<string, number>;
  cartRestaurant: string | null;
  held: Map<Persona, Held>;
  /** Tokens already used, so one confirmation can never become two orders. */
  placed: Map<string, Promise<Order>>;
  demoOrders: Map<string, { persona: Persona; order: Order; minutes: number }>;
};

const createLiveState = (): LiveState => ({
  address: null,
  items: new Map(),
  cache: new Map(),
  etas: new Map(),
  cartRestaurant: null,
  held: new Map(),
  placed: new Map(),
  demoOrders: new Map(),
});
const globalState = () => {
  const g = globalThis as typeof globalThis & { __swiggyLiveState?: LiveState };
  return (g.__swiggyLiveState ??= createLiveState());
};
/** Tests only. */
export const resetLiveState = () => void ((globalThis as typeof globalThis & { __swiggyLiveState?: LiveState }).__swiggyLiveState = createLiveState());

const realOrdersAllowed = () => process.env.ALLOW_REAL_ORDERS === "true";
const conflict = (message: string) => new ApiError("CONFLICT", message, 409);
const badRequest = (message: string) => new ApiError("BAD_REQUEST", message, 400);
const notFound = (what: string) => new ApiError("NOT_FOUND", `${what} not found`, 404);
const at = ({ lat, lng }: { lat: number; lng: number }): At => ({ latitude: lat, longitude: lng });

export class McpGateway implements SwiggyGateway {
  readonly mode = "live" as const;
  private readonly state = globalState();

  constructor(readonly persona: Persona) {}

  // ---------- Food: discovery ----------

  /** Swiggy needs a search word, so an empty search asks for "food". */
  searchRestaurants({ query, ...place }: GeoQuery): Promise<Restaurant[]> {
    return this.cached(`restaurants ${place.lat} ${place.lng} ${query}`, () => this.findRestaurants({ query, ...place }));
  }

  private async findRestaurants({ query, ...place }: GeoQuery): Promise<Restaurant[]> {
    const search = (offset: number) => tools.searchRestaurants({ query: query.trim() || "food", offset, ...at(place) });
    const pages = await Promise.all([search(0), search(10)]); // Swiggy sends 10 at a time
    const found = [...new Map(pages.flatMap(map.toRestaurants).map((r) => [r.id, r])).values()];
    for (const r of found) if (r.etaMinutes) this.state.etas.set(r.id, r.etaMinutes);
    return found.sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
  }

  getMenu(restaurantId: string): Promise<Menu> {
    return this.cached(`menu ${restaurantId}`, () => this.loadMenu(restaurantId));
  }

  /** Answers the same question from memory for ten minutes. Failures are not remembered. */
  private cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const { cache } = this.state;
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;
    for (const [k, c] of cache) if (c.expires <= Date.now()) cache.delete(k);
    const value = load();
    cache.set(key, { value, expires: Date.now() + CACHE_TTL });
    value.catch(() => cache.delete(key));
    return value;
  }

  private async loadMenu(restaurantId: string): Promise<Menu> {
    const { id: addressId } = await this.address(); // the docs say coordinates work here; the server refuses them
    const categories: Menu["categories"] = [];
    let restaurant: Restaurant | null = null;
    for (let page = 1, more = true; more && page <= MENU_PAGES; page++) {
      const p = map.toMenuPage(await tools.getRestaurantMenu({ restaurantId, page, pageSize: 8, addressId }), restaurantId);
      restaurant ??= p.restaurant;
      categories.push(...p.categories);
      more = p.hasMore;
    }
    if (!restaurant) throw notFound("Restaurant");
    for (const i of categories.flatMap((c) => c.items)) this.remember(i);
    return Menu.parse({ restaurant, categories });
  }

  async searchMenu({ query, ...place }: GeoQuery): Promise<MenuItem[]> {
    if (!query.trim()) return [];
    return this.cached(`dishes ${place.lat} ${place.lng} ${query}`, () => this.findDishes({ query, ...place }));
  }

  private async findDishes({ query, ...place }: GeoQuery): Promise<MenuItem[]> {
    const found = map.toFoundItems(await tools.searchMenu({ query: query.trim(), ...at(place) }));
    for (const f of found) this.remember(f.item, f.selection);
    return found.map((f) => f.item).slice(0, 50);
  }

  /** `selection` stays undefined for menu items: the menu hides a dish's options, so they are looked up when needed. */
  private remember(i: MenuItem, selection?: map.Selection | null) {
    const { items } = this.state;
    if (items.size >= MAX_ITEMS) items.delete(items.keys().next().value!);
    items.set(i.id, { restaurantId: i.restaurantId, name: i.name, selection: selection ?? items.get(i.id)?.selection ?? selection });
  }

  // ---------- Food: cart ----------

  async getCart(): Promise<Cart> {
    return this.withToken(await this.readCart());
  }

  private async readCart(): Promise<Cart> {
    const cart = map.toCart(await tools.getFoodCart({ addressId: (await this.address()).id }), this.state.cartRestaurant);
    // Dishes added in the Swiggy app, or before a server restart: enough to look up their options again.
    for (const { itemId, restaurantId, name } of cart.items) if (!this.state.items.has(itemId)) this.state.items.set(itemId, { restaurantId, name });
    return cart;
  }

  async updateCart(updates: CartUpdate["items"]): Promise<Cart> {
    const address = await this.address();
    const before = await this.readCart();
    const wanted = new Map(before.items.map((i) => [i.itemId, { restaurantId: i.restaurantId, quantity: i.quantity }]));
    for (const u of updates) {
      if (u.quantity <= 0) wanted.delete(u.itemId);
      else wanted.set(u.itemId, { restaurantId: u.restaurantId, quantity: u.quantity });
    }
    if (!wanted.size) return before.items.length ? this.flushCart() : this.withToken(before);
    const restaurants = [...new Set([...wanted.values()].map((w) => w.restaurantId))];
    if (restaurants.length > 1) throw conflict("Swiggy takes one restaurant per cart. Empty your cart to order from another one.");

    const cartItems = await Promise.all([...wanted].map(([id, w]) => this.cartLine(id, w)));
    const send = () => tools.updateFoodCart({ restaurantId: restaurants[0], cartItems, addressId: address.id });
    // Swiggy does not promise to drop items that are missing from the list, so start empty when something was removed.
    if (before.items.some((i) => !wanted.has(i.itemId))) await tools.flushFoodCart({});
    await send();
    this.state.cartRestaurant = restaurants[0];
    let after = await this.getCart();
    if (!holds(after, wanted)) {
      await tools.flushFoodCart({});
      await send();
      after = await this.getCart();
    }
    if (!holds(after, wanted)) throw conflict("Swiggy could not add everything. Something may be out of stock. Check your cart.");
    return after;
  }

  private async cartLine(id: string, { restaurantId, quantity }: { restaurantId: string; quantity: number }): Promise<FoodCartLine> {
    const known = this.state.items.get(id);
    if (!known || known.restaurantId !== restaurantId) throw conflict("Search for this dish again before adding it.");
    if (known.selection === undefined) {
      const found = map.toFoundItems(await tools.searchMenu({ query: known.name, restaurantIdOfAddedItem: restaurantId, ...at(campus()) }));
      known.selection = found.find((f) => f.item.id === id)?.selection ?? null;
    }
    return { menu_item_id: id, quantity, ...(known.selection && { [known.selection.field]: known.selection.choices }) };
  }

  async flushCart(): Promise<Cart> {
    await tools.flushFoodCart({});
    this.state.cartRestaurant = null;
    return this.withToken(map.toCart({}, null));
  }

  async listCoupons(): Promise<Coupon[]> {
    const restaurantId = this.state.cartRestaurant ?? (await this.getCart()).restaurantIds[0];
    if (!restaurantId) return [];
    return map.toCoupons(await tools.fetchFoodCoupons({ restaurantId, addressId: (await this.address()).id }));
  }

  async applyCoupon(code: string): Promise<Cart> {
    await tools.applyFoodCoupon({ couponCode: code.trim(), addressId: (await this.address()).id });
    const cart = await this.getCart();
    if (!cart.couponCode) throw badRequest(`${code.trim()} can't be used on this cart.`);
    return cart;
  }

  /** Swiggy has no tool to remove a coupon, so the same dishes go into an empty cart. */
  async removeCoupon(): Promise<Cart> {
    const cart = await this.getCart();
    if (!cart.couponCode) return cart;
    await this.flushCart();
    return this.updateCart(cart.items);
  }

  async getPaymentOptions(): Promise<PaymentOption[]> {
    const options = map.toPaymentOptions(await tools.getPaymentOptions({ addressId: (await this.address()).id }));
    // A real UPI order needs a screen that shows Swiggy's payment link. Until then, real orders are cash only.
    return realOrdersAllowed() ? options.map((o) => ({ ...o, available: o.available && o.kind === "cod" })) : options;
  }

  /** The same cart keeps its token until it expires. Any change gives a new one. */
  private withToken(cart: Cart): Cart {
    const { held } = this.state;
    if (!cart.items.length) {
      held.delete(this.persona);
      return cart;
    }
    const print = fingerprint(cart);
    const old = held.get(this.persona);
    if (old && old.fingerprint === print && old.expires > Date.now()) return { ...cart, confirmToken: old.token };
    const token = `ct_${randomBytes(18).toString("base64url")}`;
    held.set(this.persona, { token, fingerprint: print, cart, expires: Date.now() + TOKEN_TTL });
    return { ...cart, confirmToken: token };
  }

  // ---------- Food: orders ----------

  async placeOrder({ confirmToken, paymentMethodId }: PlaceOrderRequest): Promise<Order> {
    const { placed, held } = this.state;
    const key = `${this.persona}:${confirmToken}`;
    const previous = placed.get(key);
    if (previous) return previous; // a double tap or a retry gets the same order

    const mine = held.get(this.persona);
    if (!mine || mine.token !== confirmToken || mine.expires <= Date.now()) throw tokenInvalid();
    if (!realOrdersAllowed()) {
      const order = Promise.resolve(this.demoOrder(mine.cart));
      placed.set(key, order);
      held.delete(this.persona);
      return order;
    }

    const sent = { value: false };
    const job = this.placeReal(mine, paymentMethodId, sent);
    placed.set(key, job);
    try {
      const order = await job;
      held.delete(this.persona);
      this.state.cartRestaurant = null;
      return order;
    } catch (e) {
      if (!sent.value) placed.delete(key); // nothing was ordered, so the student may try again
      throw e;
    }
  }

  /** Places a REAL, paid order. Every check runs before `sent` is set; after that nothing is tried twice. */
  private async placeReal(mine: Held, paymentMethodId: string, sent: { value: boolean }): Promise<Order> {
    const address = await this.address();
    if (!address.isCampus) throw conflict('Save an address named "College gate" in the Swiggy app first, so the order reaches campus.');
    const cart = await this.readCart();
    if (fingerprint(cart) !== mine.fingerprint) throw tokenInvalid();
    if (cart.totalPaise > MAX_ORDER_PAISE) throw badRequest("Swiggy allows orders up to ₹1,000 from this app.");
    const payment = (await this.getPaymentOptions()).find((p) => p.id === paymentMethodId);
    if (!payment?.available) throw badRequest("That payment method is not available. Choose cash on delivery.");

    sent.value = true;
    const unsure = () => conflict("We don't know if this order went through. Check your orders in the Swiggy app before ordering again.");
    const answer = await tools.placeFoodOrder({ addressId: address.id, paymentMethod: payment.id }).catch((e) => {
      console.error(JSON.stringify({ event: "real_order_unclear" }));
      throw e instanceof ApiError && e.code === "CONFLICT" ? e : unsure();
    });
    const id = (answer as { orderId?: unknown }).orderId;
    if (!id) throw unsure();
    return Order.parse({
      id: String(id),
      isDemo: false,
      status: "PLACED",
      restaurantIds: cart.restaurantIds,
      items: cart.items,
      totalPaise: cart.totalPaise,
      placedAt: new Date().toISOString(),
      etaMinutes: map.num((answer as { estimatedDelivery?: unknown }).estimatedDelivery) ?? null,
      riderName: null,
    });
  }

  private demoOrder(cart: Cart): Order {
    const minutes = this.state.etas.get(cart.restaurantIds[0]) ?? 30;
    const order = Order.parse({
      id: `demo_${randomBytes(5).toString("hex")}`,
      isDemo: true,
      status: "PLACED",
      restaurantIds: cart.restaurantIds,
      items: cart.items satisfies CartItem[],
      totalPaise: cart.totalPaise,
      placedAt: new Date().toISOString(),
      etaMinutes: minutes,
      riderName: null,
    });
    this.state.demoOrders.set(order.id, { persona: this.persona, order, minutes });
    return order;
  }

  async getOrder(id: string): Promise<Order> {
    if (id.startsWith("demo_")) {
      const { order } = this.demo(id);
      const { status, etaMinutes } = await this.trackOrder(id);
      return { ...order, status, etaMinutes };
    }
    // For older orders the details are only a sentence for people, so the history list answers instead.
    const order =
      map.toOrder(await tools.getFoodOrderDetails({ orderId: id })) ??
      map.toOrders(await tools.getFoodOrders({ addressId: (await this.address()).id, orderCount: MAX_HISTORY })).find((o) => o.id === id);
    if (!order) throw notFound("Order");
    return order;
  }

  async trackOrder(id: string): Promise<OrderTrack> {
    if (id.startsWith("demo_")) {
      const { order, minutes } = this.demo(id);
      const scale = Number(process.env.SWIGGY_MOCK_TIME_SCALE) || 1;
      const start = Date.parse(order.placedAt);
      const time = (share: number) => start + (share * minutes * MINUTE) / scale;
      const status = STEPS.filter(([, share]) => time(share) <= Date.now()).at(-1)![0];
      return track(id, status, Math.max(0, Math.ceil((time(1) - Date.now()) / MINUTE)), (_, i) => new Date(time(STEPS[i][1])).toISOString());
    }
    const live = map.toTracking(await tools.trackFoodOrder({ orderId: id }), id);
    // Swiggy tracks active orders only. An older one has its final status in its details.
    const status = live?.status ?? (await this.getOrder(id)).status;
    return track(id, status, live?.etaMinutes ?? (status === "DELIVERED" ? 0 : null), () => null);
  }

  private demo(id: string) {
    const found = this.state.demoOrders.get(id);
    if (!found || found.persona !== this.persona) throw notFound("Order");
    return found;
  }

  /** Demo orders of this persona, then the account's real history (Swiggy returns at most 15). */
  async listOrders({ limit }: { limit: number }): Promise<Order[]> {
    const ids = [...this.state.demoOrders.values()].filter((d) => d.persona === this.persona).map((d) => d.order.id);
    const demos = await Promise.all(ids.map((id) => this.getOrder(id)));
    const real = map.toOrders(await tools.getFoodOrders({ addressId: (await this.address()).id, orderCount: Math.min(MAX_HISTORY, limit) }));
    return [...demos, ...real].sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt)).slice(0, limit);
  }

  // ---------- Dineout ----------

  async dineoutSearch({ query, ...place }: GeoQuery): Promise<DineoutRestaurant[]> {
    return map.toDineoutRestaurants(await tools.searchDineout({ query: query.trim() || "cafe", limit: 20, ...at(place) }));
  }

  async dineoutSlots(q: { restaurantId: string; date: string; guests: number }): Promise<DineoutSlot[]> {
    return map.toDineoutSlots(await tools.getDineoutSlots({ restaurantId: q.restaurantId, date: q.date, ...at(campus()) }), q);
  }

  async dineoutBook({ restaurantId, slotId, guests }: DineoutBookRequest): Promise<DineoutBooking> {
    const slot = map.parseSlotId(slotId);
    if (!slot || slot.restaurantId !== restaurantId) throw notFound("Slot");
    if (slot.reservationTime * 1000 <= Date.now()) throw conflict("That slot is no longer available. Pick another time.");
    const booking = { restaurantId, slotId, guests, status: "CONFIRMED" as const };
    if (!realOrdersAllowed()) return DineoutBooking.parse({ ...booking, id: `demo_dine_${randomBytes(4).toString("hex")}`, isDemo: true });
    if (guests > 20) throw badRequest("Swiggy takes bookings for up to 20 guests.");
    const answer = (await tools.bookTable({ ...slot, guestCount: guests, ...at(campus()) })) as { orderId?: unknown; status?: unknown };
    if (!answer.orderId) throw conflict("We don't know if this booking went through. Check the Swiggy app before booking again.");
    return DineoutBooking.parse({ ...booking, id: String(answer.orderId), status: answer.status === "PENDING_PAYMENT" ? "PENDING" : "CONFIRMED", isDemo: false });
  }

  // ---------- Instamart ----------

  async instamartSearch({ query }: { query: string }): Promise<InstamartProduct[]> {
    return map.toProducts(await tools.searchProducts({ query: query.trim() || "snacks", addressId: (await this.address()).id }));
  }

  /** Replaces the account's real Instamart cart: that is the only way to get Swiggy's price with fees. */
  async instamartCart(items: InstamartCartRequest["items"]): Promise<InstamartCart> {
    const merged = new Map<string, number>();
    for (const i of items) merged.set(i.productId, (merged.get(i.productId) ?? 0) + i.quantity);
    const lines = [...merged].map(([id, quantity]) => {
      const [spinId, skuId] = id.split("~");
      if (!spinId || !skuId) throw notFound(`Product ${id}`);
      return { spinId, skuId, quantity };
    });
    return map.toInstamartCart(await tools.updateInstamartCart({ selectedAddressId: (await this.address()).id, items: lines }));
  }

  // ---------- address ----------

  /**
   * The saved address named "College gate", else the one Swiggy suggests for campus. Prices can use either;
   * a real order needs the first. We never create it: Swiggy asks for the owner's name and phone number.
   */
  private address(): Promise<Address> {
    const s = this.state;
    if (!s.address) {
      const job = this.findAddress();
      s.address = job;
      // Look again after a minute until "College gate" exists, so saving it in the Swiggy app needs no restart.
      const forget = () => void (s.address === job && (s.address = null));
      job.then((a) => a.isCampus || setTimeout(forget, MINUTE).unref(), forget);
    }
    return s.address;
  }

  private async findAddress(): Promise<Address> {
    let suggested: string | null = null;
    for (let page = 1; page <= 5; page++) {
      const a = map.toAddresses(await tools.getAddresses({ page, ...at(campus()) }));
      const gate = a.addresses.find((x) => /college\s*gate/i.test(x.label));
      if (gate) return { id: gate.id, isCampus: true };
      suggested ??= a.suggestedId ?? a.addresses[0]?.id ?? null;
      if (!a.hasMore) break;
    }
    if (!suggested) throw conflict('Save an address named "College gate" in the Swiggy app first.');
    return { id: suggested, isCampus: false };
  }
}

const tokenInvalid = () => new ApiError("CONFIRM_TOKEN_INVALID", "Your cart changed or expired. Review it and confirm again.", 409);
const fingerprint = (c: Cart) => JSON.stringify([c.restaurantIds, c.items.map((i) => [i.itemId, i.quantity]).sort(), c.couponCode, c.totalPaise]);
const holds = (cart: Cart, wanted: ReadonlyMap<string, { quantity: number }>) =>
  cart.items.length === wanted.size && cart.items.every((i) => wanted.get(i.itemId)?.quantity === i.quantity);

function track(orderId: string, status: OrderStatus, etaMinutes: number | null, at: (s: OrderStatus, i: number) => string | null): OrderTrack {
  const reached = STEPS.findIndex(([s]) => s === status);
  return OrderTrack.parse({
    orderId,
    status,
    etaMinutes,
    updatedAt: new Date().toISOString(),
    steps: STEPS.map(([s], i) => ({ status: s, at: i <= reached ? at(s, i) : null })),
  });
}
