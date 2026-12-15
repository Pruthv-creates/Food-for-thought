/**
 * MockGateway: the Swiggy gateway in mock mode. Fixtures + in-memory state, no network, no login.
 * Every order is a demo order (isDemo: true). State lives on globalThis so it survives dev reloads;
 * it is per server instance and resets on restart (D-004, PRD 11: in-memory until Supabase).
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Persona } from "@/contracts/common";
import {
  Cart,
  Coupon,
  DineoutBooking,
  DineoutRestaurant,
  DineoutSlot,
  InstamartCart,
  Menu,
  MenuItem,
  Order,
  OrderTrack,
  Restaurant,
  type CartItem,
  type CartUpdate,
  type DineoutBookRequest,
  type InstamartCartRequest,
  type InstamartProduct,
  type OrderStatus,
  type PaymentOption,
  type PlaceOrderRequest,
} from "@/contracts/swiggy";
import { ApiError } from "@/lib/api/respond";
import { formatINR } from "@/lib/client/format";
import type { GeoQuery, SwiggyGateway } from "../gateway";
import { campus, distanceKm, fixtures, type CouponFixture, type RestaurantFixture } from "./fixtures";
import { FOOD_GST_RATE, INSTAMART_FEE_PAISE, INSTAMART_FREE_ABOVE_PAISE, PLATFORM_FEE_PAISE } from "./pricing";

const MINUTE = 60_000;
const IST_OFFSET = 330 * MINUTE;
const TOKEN_TTL = 15 * MINUTE;
const SEARCH_RADIUS_KM = 7;
const MAX_CART_LINES = 30;
const RIDERS = ["Kiran", "Imran", "Suresh", "Anil", "Ravi", "Deepak", "Salim", "Manoj"];

type Line = { restaurantId: string; quantity: number };
type CartState = { lines: Map<string, Line>; coupon: string | null; tokenExp: number };
type Step = { status: OrderStatus; offsetMin: number };
type StoredOrder = {
  id: string;
  persona: Persona;
  items: CartItem[];
  restaurantIds: string[];
  totalPaise: number;
  placedAtMs: number;
  timeline: Step[];
  riderName: string;
};
export type MockState = {
  secret: Buffer;
  carts: Map<Persona, CartState>;
  orders: Map<string, StoredOrder>;
  orderByToken: Map<string, string>;
  bookedSlots: Set<string>;
};

export function createMockState(): MockState {
  return { secret: randomBytes(32), carts: new Map(), orders: new Map(), orderByToken: new Map(), bookedSlots: new Set() };
}

const globalState = () => {
  const g = globalThis as typeof globalThis & { __swiggyMockState?: MockState };
  return (g.__swiggyMockState ??= createMockState());
};

export type MockOptions = {
  /** Shared state; defaults to the process-wide store. Tests pass createMockState(). */
  state?: MockState;
  now?: () => number;
  /** Simulated network latency 150–400 ms. Default: on, except under NODE_ENV=test. */
  latency?: boolean;
  /** Speeds up order tracking for demos (2 = twice as fast). Default: SWIGGY_MOCK_TIME_SCALE or 1. */
  timeScale?: number;
};

const notFound = (what: string) => new ApiError("NOT_FOUND", `${what} not found`, 404);
const badRequest = (message: string) => new ApiError("BAD_REQUEST", message, 400);
const conflict = (message: string) => new ApiError("CONFLICT", message, 409);

const istDate = (ms: number) => new Date(ms + IST_OFFSET).toISOString().slice(0, 10);
const istAt = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00+05:30`);
const iso = (ms: number) => new Date(ms).toISOString();
const norm = (s: string) => s.trim().toLowerCase();
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export class MockGateway implements SwiggyGateway {
  readonly mode = "mock" as const;
  private readonly state: MockState;
  private readonly now: () => number;
  private readonly latency: boolean;
  private readonly timeScale: number;

  constructor(
    private readonly persona: Persona,
    opts: MockOptions = {},
  ) {
    this.state = opts.state ?? globalState();
    this.now = opts.now ?? Date.now;
    this.latency = opts.latency ?? process.env.NODE_ENV !== "test";
    const scale = opts.timeScale ?? Number(process.env.SWIGGY_MOCK_TIME_SCALE ?? 1);
    this.timeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  // ---------- Food: discovery ----------

  async searchRestaurants({ query, lat, lng }: GeoQuery): Promise<Restaurant[]> {
    await this.delay();
    const q = norm(query);
    const fx = fixtures();
    return fx.restaurants
      .filter((r) => {
        if (!q) return true;
        if (norm(r.name).includes(q) || r.cuisines.some((c) => norm(c).includes(q))) return true;
        return fx.menus.get(r.id)!.categories.some((c) => c.items.some((i) => norm(i.name).includes(q)));
      })
      .map((r) => this.restaurant(r, { lat, lng }))
      .filter((r) => r.distanceKm! <= SEARCH_RADIUS_KM)
      .sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || a.distanceKm! - b.distanceKm! || (b.rating ?? 0) - (a.rating ?? 0));
  }

  async getMenu(restaurantId: string): Promise<Menu> {
    await this.delay();
    const fx = fixtures();
    const r = fx.restaurants.find((x) => x.id === restaurantId);
    const menu = fx.menus.get(restaurantId);
    if (!r || !menu) throw notFound("Restaurant");
    return Menu.parse({
      restaurant: this.restaurant(r, campus()),
      categories: menu.categories.map((c) => ({ name: c.name, items: c.items.map((i) => MenuItem.parse(i)) })),
    });
  }

  async searchMenu({ query, lat, lng }: GeoQuery): Promise<MenuItem[]> {
    await this.delay();
    const q = norm(query);
    if (!q) return [];
    const fx = fixtures();
    const nearby = new Set(fx.restaurants.filter((r) => distanceKm(r, { lat, lng }) <= SEARCH_RADIUS_KM).map((r) => r.id));
    return [...fx.items.values()]
      .filter((i) => nearby.has(i.restaurantId))
      .filter((i) => [i.name, i.category ?? "", i.description ?? ""].some((s) => norm(s).includes(q)))
      .sort((a, b) => Number(b.inStock) - Number(a.inStock) || (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 50)
      .map((i) => MenuItem.parse(i));
  }

  // ---------- Food: cart ----------

  async getCart(): Promise<Cart> {
    await this.delay();
    return this.cartView();
  }

  async updateCart(updates: CartUpdate["items"]): Promise<Cart> {
    await this.delay();
    const fx = fixtures();
    const cart = this.cart();
    const lines = new Map(cart.lines);
    for (const u of updates) {
      const item = fx.items.get(u.itemId);
      if (!item || item.restaurantId !== u.restaurantId) throw notFound(`Item ${u.itemId} at ${u.restaurantId}`);
      if (u.quantity <= 0) {
        lines.delete(u.itemId);
        continue;
      }
      const r = fx.restaurants.find((x) => x.id === u.restaurantId)!;
      if (!r.isOpen) throw conflict(`${r.name} is closed right now`);
      if (!item.inStock) throw conflict(`${item.name} is out of stock`);
      if (u.quantity > 50) throw badRequest("At most 50 of one item");
      lines.set(u.itemId, { restaurantId: u.restaurantId, quantity: u.quantity });
    }
    if (lines.size > MAX_CART_LINES) throw badRequest(`A cart can hold at most ${MAX_CART_LINES} different items`);
    cart.lines = lines;
    this.touch(cart);
    if (cart.coupon) {
      const c = fx.coupons.find((x) => x.code === cart.coupon)!;
      if (this.couponProblem(c, this.itemTotal(cart))) cart.coupon = null;
    }
    return this.cartView();
  }

  async flushCart(): Promise<Cart> {
    await this.delay();
    this.state.carts.delete(this.persona);
    return this.cartView();
  }

  async listCoupons(): Promise<Coupon[]> {
    await this.delay();
    const itemTotal = this.itemTotal(this.cart());
    return fixtures().coupons.map((c) => {
      const applicable = this.couponProblem(c, itemTotal) === null;
      return Coupon.parse({
        code: c.code,
        title: c.title,
        description: c.description,
        discountPaise: applicable ? discountFor(c, itemTotal) : c.kind === "flat" ? c.value : null,
        minOrderPaise: c.minOrderPaise,
        applicable,
      });
    });
  }

  async applyCoupon(code: string): Promise<Cart> {
    await this.delay();
    const c = fixtures().coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!c) throw notFound("Coupon");
    const cart = this.cart();
    if (!cart.lines.size) throw badRequest("Add items before applying a coupon");
    const problem = this.couponProblem(c, this.itemTotal(cart));
    if (problem) throw badRequest(problem);
    cart.coupon = c.code;
    this.touch(cart);
    return this.cartView();
  }

  async removeCoupon(): Promise<Cart> {
    await this.delay();
    const cart = this.cart();
    if (cart.coupon) {
      cart.coupon = null;
      this.touch(cart);
    }
    return this.cartView();
  }

  async getPaymentOptions(): Promise<PaymentOption[]> {
    await this.delay();
    return fixtures().payments;
  }

  // ---------- Food: orders ----------

  async placeOrder({ confirmToken, paymentMethodId }: PlaceOrderRequest): Promise<Order> {
    await this.delay();
    // Idempotent: retrying with the same token returns the same order instead of a second one.
    const previous = this.state.orderByToken.get(`${this.persona}:${confirmToken}`);
    if (previous) return this.orderView(this.state.orders.get(previous)!);

    const cart = this.cart();
    if (!cart.lines.size) throw badRequest("Your cart is empty");
    if (!this.tokenValid(cart, confirmToken))
      throw new ApiError("CONFIRM_TOKEN_INVALID", "Your cart changed or expired. Review it and confirm again.", 409);
    const payment = fixtures().payments.find((p) => p.id === paymentMethodId);
    if (!payment?.available) throw badRequest("That payment method is not available. Choose another one.");

    const view = this.cartView();
    const placedAtMs = this.now();
    const stored: StoredOrder = {
      id: `demo_${randomBytes(5).toString("hex")}`,
      persona: this.persona,
      items: view.items,
      restaurantIds: view.restaurantIds,
      totalPaise: view.totalPaise,
      placedAtMs,
      timeline: this.timeline(view.items, view.restaurantIds),
      riderName: RIDERS[hash(String(placedAtMs) + this.persona) % RIDERS.length],
    };
    this.state.orders.set(stored.id, stored);
    this.state.orderByToken.set(`${this.persona}:${confirmToken}`, stored.id);
    this.state.carts.delete(this.persona);
    return this.orderView(stored);
  }

  async getOrder(id: string): Promise<Order> {
    await this.delay();
    return this.orderView(this.findOrder(id));
  }

  async trackOrder(id: string): Promise<OrderTrack> {
    await this.delay();
    const o = this.findOrder(id);
    const { status, elapsed } = this.progress(o);
    const at = (offsetMin: number) => iso(o.placedAtMs + (offsetMin * MINUTE) / this.timeScale);
    const current = o.timeline.find((s) => s.status === status)!;
    return OrderTrack.parse({
      orderId: o.id,
      status,
      etaMinutes: this.eta(o, elapsed),
      updatedAt: at(current.offsetMin),
      steps: o.timeline.map((s) => ({ status: s.status, at: s.offsetMin <= elapsed ? at(s.offsetMin) : null })),
    });
  }

  async listOrders({ limit }: { limit: number }): Promise<Order[]> {
    await this.delay();
    const mine = [...this.state.orders.values()].filter((o) => o.persona === this.persona);
    return [...mine, ...this.history()]
      .sort((a, b) => b.placedAtMs - a.placedAtMs)
      .slice(0, Math.max(1, Math.min(50, limit)))
      .map((o) => this.orderView(o));
  }

  // ---------- Dineout ----------

  async dineoutSearch({ query, lat, lng }: GeoQuery): Promise<DineoutRestaurant[]> {
    await this.delay();
    const q = norm(query);
    return fixtures()
      .dineout.filter((d) => !q || norm(d.name).includes(q) || d.cuisines.some((c) => norm(c).includes(q)))
      .map((d) => DineoutRestaurant.parse({ ...d, distanceKm: distanceKm(d, { lat, lng }) }))
      .filter((d) => d.distanceKm! <= SEARCH_RADIUS_KM)
      .sort((a, b) => a.distanceKm! - b.distanceKm!);
  }

  async dineoutSlots({ restaurantId, date, guests }: { restaurantId: string; date: string; guests: number }): Promise<DineoutSlot[]> {
    await this.delay();
    return this.slots(restaurantId, date, guests);
  }

  async dineoutBook({ restaurantId, slotId, guests }: DineoutBookRequest): Promise<DineoutBooking> {
    await this.delay();
    const [rid, date] = slotId.split("__");
    if (rid !== restaurantId || !date) throw notFound("Slot");
    const slot = this.slots(restaurantId, date, guests).find((s) => s.id === slotId);
    if (!slot) throw notFound("Slot");
    if (!slot.available) throw conflict("That slot is no longer available. Pick another time.");
    this.state.bookedSlots.add(slotId);
    return DineoutBooking.parse({
      id: `demo_dine_${randomBytes(4).toString("hex")}`,
      restaurantId,
      slotId,
      guests,
      status: "CONFIRMED",
      isDemo: true,
    });
  }

  // ---------- Instamart ----------

  async instamartSearch({ query }: { query: string }): Promise<InstamartProduct[]> {
    await this.delay();
    const q = norm(query);
    return fixtures().instamart.filter((p) => !q || norm(p.name).includes(q));
  }

  async instamartCart(items: InstamartCartRequest["items"]): Promise<InstamartCart> {
    await this.delay();
    const products = fixtures().instamart;
    const merged = new Map<string, number>();
    for (const i of items) merged.set(i.productId, (merged.get(i.productId) ?? 0) + i.quantity);
    const lines = [...merged].map(([productId, quantity]) => {
      const product = products.find((p) => p.id === productId);
      if (!product) throw notFound(`Product ${productId}`);
      if (!product.inStock) throw conflict(`${product.name} is out of stock`);
      return { product, quantity, totalPaise: product.pricePaise * quantity };
    });
    const itemTotalPaise = lines.reduce((s, l) => s + l.totalPaise, 0);
    const deliveryFeePaise = itemTotalPaise >= INSTAMART_FREE_ABOVE_PAISE ? 0 : INSTAMART_FEE_PAISE;
    return InstamartCart.parse({ items: lines, itemTotalPaise, deliveryFeePaise, totalPaise: itemTotalPaise + deliveryFeePaise, isDemo: true });
  }

  // ---------- internals ----------

  private async delay() {
    if (this.latency) await new Promise((r) => setTimeout(r, 150 + Math.floor(Math.random() * 251)));
  }

  private restaurant(r: RestaurantFixture, from: { lat: number; lng: number }) {
    return Restaurant.parse({ ...r, distanceKm: distanceKm(r, from) });
  }

  private cart(): CartState {
    let c = this.state.carts.get(this.persona);
    if (!c) this.state.carts.set(this.persona, (c = { lines: new Map(), coupon: null, tokenExp: 0 }));
    return c;
  }

  private touch(cart: CartState) {
    cart.tokenExp = this.now() + TOKEN_TTL;
  }

  private itemTotal(cart: CartState) {
    const items = fixtures().items;
    let total = 0;
    for (const [id, l] of cart.lines) total += items.get(id)!.pricePaise * l.quantity;
    return total;
  }

  /** null when the coupon can be used on this cart, else the reason for the student. */
  private couponProblem(c: CouponFixture, itemTotal: number): string | null {
    if (c.newUsersOnly && this.hasOrders()) return `${c.code} is only for your first order`;
    if (itemTotal < c.minOrderPaise) return `Add ${formatINR(c.minOrderPaise - itemTotal)} more to use ${c.code}`;
    return null;
  }

  private hasOrders() {
    return this.history().length > 0 || [...this.state.orders.values()].some((o) => o.persona === this.persona);
  }

  private priced(cart: CartState) {
    const fx = fixtures();
    const byRestaurant = new Map<string, CartItem[]>();
    for (const [itemId, l] of cart.lines) {
      const i = fx.items.get(itemId)!;
      const line = { itemId, restaurantId: l.restaurantId, name: i.name, quantity: l.quantity, unitPricePaise: i.pricePaise, totalPaise: i.pricePaise * l.quantity };
      byRestaurant.set(l.restaurantId, [...(byRestaurant.get(l.restaurantId) ?? []), line]);
    }
    const restaurantIds = [...byRestaurant.keys()];
    const items = restaurantIds.flatMap((id) => byRestaurant.get(id)!);
    const itemTotalPaise = items.reduce((s, i) => s + i.totalPaise, 0);
    const deliveryFeePaise = restaurantIds.reduce((s, id) => s + fx.restaurants.find((r) => r.id === id)!.deliveryFeePaise, 0);
    const platformFeePaise = items.length ? PLATFORM_FEE_PAISE : 0;
    const taxesPaise = Math.round(itemTotalPaise * FOOD_GST_RATE);
    const coupon = cart.coupon ? fx.coupons.find((c) => c.code === cart.coupon) : undefined;
    const discountPaise = coupon ? discountFor(coupon, itemTotalPaise) : 0;
    return {
      items,
      restaurantIds,
      itemTotalPaise,
      deliveryFeePaise,
      platformFeePaise,
      taxesPaise,
      discountPaise,
      totalPaise: itemTotalPaise + deliveryFeePaise + platformFeePaise + taxesPaise - discountPaise,
      couponCode: coupon?.code ?? null,
    };
  }

  private cartView(): Cart {
    const cart = this.cart();
    if (cart.lines.size && cart.tokenExp <= this.now()) this.touch(cart);
    const p = this.priced(cart);
    return Cart.parse({ ...p, confirmToken: cart.lines.size ? this.sign(cart, cart.tokenExp) : null });
  }

  /** Token = expiry + HMAC of persona, cart lines, coupon and total. Any cart change invalidates it. */
  private sign(cart: CartState, exp: number) {
    const p = this.priced(cart);
    const payload = JSON.stringify([this.persona, p.items.map((i) => [i.itemId, i.quantity]), p.couponCode, p.totalPaise, exp]);
    const sig = createHmac("sha256", this.state.secret).update(payload).digest("base64url").slice(0, 24);
    return `ct_${exp.toString(36)}_${sig}`;
  }

  private tokenValid(cart: CartState, token: string) {
    const m = /^ct_([0-9a-z]+)_([\w-]{24})$/.exec(token);
    if (!m) return false;
    const exp = parseInt(m[1], 36);
    if (!(exp > this.now())) return false;
    const expected = Buffer.from(this.sign(cart, exp));
    const given = Buffer.from(token);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  private timeline(items: CartItem[], restaurantIds: string[]): Step[] {
    const fx = fixtures();
    const prep = Math.max(...items.map((i) => fx.items.get(i.itemId)?.prepMinutes ?? 10));
    // Delivered when the restaurant's listed ETA says, so tracking agrees with what the student was told.
    const eta = Math.max(...restaurantIds.map((id) => fx.restaurants.find((r) => r.id === id)!.etaMinutes ?? 30));
    const travel = Math.max(6, eta - 1 - prep);
    return [
      { status: "PLACED", offsetMin: 0 },
      { status: "PREPARING", offsetMin: 1 },
      { status: "PICKED_UP", offsetMin: 1 + prep },
      { status: "ARRIVING", offsetMin: 1 + prep + Math.ceil(travel * 0.6) },
      { status: "DELIVERED", offsetMin: 1 + prep + travel },
    ];
  }

  /** Elapsed is in "order minutes" (real minutes × timeScale). */
  private progress(o: StoredOrder) {
    const elapsed = (Math.max(0, this.now() - o.placedAtMs) / MINUTE) * this.timeScale;
    const status = o.timeline.filter((s) => s.offsetMin <= elapsed).at(-1)!.status;
    return { status, elapsed };
  }

  private eta(o: StoredOrder, elapsed: number) {
    const left = o.timeline.at(-1)!.offsetMin - elapsed;
    return left <= 0 ? 0 : Math.ceil(left / this.timeScale);
  }

  private orderView(o: StoredOrder): Order {
    const { status, elapsed } = this.progress(o);
    return Order.parse({
      id: o.id,
      isDemo: true,
      status,
      restaurantIds: o.restaurantIds,
      items: o.items,
      totalPaise: o.totalPaise,
      placedAt: iso(o.placedAtMs),
      etaMinutes: this.eta(o, elapsed),
      riderName: status === "PLACED" ? null : o.riderName,
    });
  }

  private findOrder(id: string): StoredOrder {
    const o = this.state.orders.get(id);
    if (o && o.persona === this.persona) return o;
    const h = this.history().find((x) => x.id === id);
    if (h) return h;
    // Someone else's order looks the same as a missing one.
    throw notFound("Order");
  }

  /** Seeded past orders (fixtures/swiggy/order-history.json), dated relative to today so Wrapped never goes stale. */
  private history(): StoredOrder[] {
    const fx = fixtures();
    const today = istDate(this.now());
    return fx.history
      .filter((h) => h.persona === this.persona)
      .map((h) => {
        const cart: CartState = { lines: new Map(h.items.map((i) => [i.itemId, { restaurantId: i.restaurantId, quantity: i.quantity }])), coupon: null, tokenExp: 0 };
        const p = this.priced(cart);
        return {
          id: h.id,
          persona: h.persona,
          items: p.items,
          restaurantIds: p.restaurantIds,
          totalPaise: p.totalPaise,
          placedAtMs: istAt(addDays(today, -h.daysAgo), h.time),
          timeline: this.timeline(p.items, p.restaurantIds),
          riderName: RIDERS[hash(h.id) % RIDERS.length],
        };
      });
  }

  private slots(restaurantId: string, date: string, guests: number): DineoutSlot[] {
    const d = fixtures().dineout.find((x) => x.id === restaurantId);
    if (!d) throw notFound("Dineout restaurant");
    const today = istDate(this.now());
    if (![0, 1, 2].some((n) => addDays(today, n) === date)) return [];
    const [y, m, day] = date.split("-").map(Number);
    const weekday = ![0, 6].includes(new Date(Date.UTC(y, m - 1, day)).getUTCDay());
    return d.slotTimes.map((t) => {
      const id = `${restaurantId}__${date}__${t.replace(":", "")}`;
      const startsAtMs = istAt(date, t);
      const available =
        guests <= d.maxGuests && startsAtMs > this.now() + 30 * MINUTE && !this.state.bookedSlots.has(id) && hash(id) % 6 !== 0;
      return DineoutSlot.parse({
        id,
        startsAt: `${date}T${t}:00+05:30`,
        offPeak: weekday && t >= "15:00" && t < "18:00",
        available,
      });
    });
  }
}

function discountFor(c: CouponFixture, itemTotal: number) {
  if (c.kind === "flat") return Math.min(c.value, itemTotal);
  return Math.min(Math.floor((itemTotal * c.value) / 100), c.maxDiscountPaise ?? Number.MAX_SAFE_INTEGER);
}
