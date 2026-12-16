/**
 * Swiggy's answers → our contracts. Pure functions, no network.
 * Defensive on purpose: unknown fields are ignored, a missing value becomes null, and an entry without an id,
 * name or price is dropped, because nothing can be done with it. Swiggy sends rupees; we store paise.
 */
import type { Diet } from "@/contracts/common";
import {
  Cart,
  Coupon,
  DineoutRestaurant,
  DineoutSlot,
  InstamartCart,
  InstamartProduct,
  MenuItem,
  Order,
  PaymentOption,
  Restaurant,
  type CartItem,
  type OrderStatus,
} from "@/contracts/swiggy";
import type { Choice } from "./tools";

const IST = 330 * 60_000;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
/** The first number in a value: 4.2, "4.2", "₹1,250 for two", "2.4 km". */
export function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const m = typeof v === "string" ? /-?\d+(\.\d+)?/.exec(v.replace(/,/g, "")) : null;
  return m ? Number(m[0]) : null;
}
const paise = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : Math.round(n * 100);
};
const whole = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : Math.round(n);
};
const rating = (v: unknown): number | null => {
  const n = num(v);
  return n !== null && n > 0 && n <= 5 ? n : null;
};
/** Swiggy writes booleans as true, 1, "1" or "true". */
const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

// ---------- Addresses ----------

/** Only ids and labels. The label is matched against "College gate" and never leaves the server. */
export function toAddresses(data: unknown): { addresses: { id: string; label: string }[]; suggestedId: string | null; hasMore: boolean } {
  const d = obj(data);
  return {
    addresses: list(d.addresses).flatMap((a) => (str(a.id) ? [{ id: str(a.id)!, label: `${str(a.addressTag) ?? ""} ${str(a.addressLine) ?? ""}` }] : [])),
    suggestedId: str(obj(d.resolution).defaultAddressId),
    hasMore: yes(obj(d.pagination).hasMore),
  };
}

// ---------- Food: discovery ----------

export function toRestaurants(data: unknown): Restaurant[] {
  return list(obj(data).restaurants).flatMap((r) => toRestaurant(r) ?? []);
}

export function toRestaurant(r: Obj): Restaurant | null {
  const id = str(r.id);
  const name = str(r.name);
  if (!id || !name) return null;
  return Restaurant.parse({
    id,
    name,
    cuisines: texts(r.cuisines),
    rating: rating(r.avgRating),
    etaMinutes: whole(r.deliveryTimeMinutes ?? r.deliveryTime),
    distanceKm: num(r.distanceKm),
    costForTwoPaise: paise(r.costForTwo ?? r.costForTwoMessage),
    // Search says "OPEN"; the menu says isOpen. Anything else is not safe to order from.
    isOpen: r.availabilityStatus !== undefined ? r.availabilityStatus === "OPEN" : yes(r.isOpen),
    offers: texts([r.offer]),
  });
}

const EGG = /\b(eggs?|anda|omelette?)\b/i;
const MEAT = /\b(chicken|mutton|lamb|fish|prawns?|keema|pork|beef|crab|meat|murgh?|gosht)\b/i;
/** Swiggy only says veg or not. "Jain", "vegan" and "egg" count only when the dish says so itself. */
function dietTags(isVeg: boolean, text: string): Diet[] {
  if (!isVeg) return [EGG.test(text) && !MEAT.test(text) ? "egg" : "nonveg"];
  return ["veg", ...(/\bjain\b/i.test(text) ? (["jain"] as const) : []), ...(/\bvegan\b/i.test(text) ? (["vegan"] as const) : [])];
}

function toMenuItem(i: Obj, at: { restaurantId: string | null; category: string | null }): MenuItem | null {
  const id = str(i.menu_item_id ?? i.id);
  const name = str(i.name);
  const pricePaise = paise(i.price);
  if (!id || !name || !pricePaise || !at.restaurantId) return null;
  const description = str(i.description);
  const isVeg = yes(i.isVeg);
  return MenuItem.parse({
    id,
    restaurantId: at.restaurantId,
    name,
    description,
    category: at.category,
    pricePaise,
    isVeg,
    dietTags: dietTags(isVeg, `${name} ${description ?? ""} ${at.category ?? ""}`),
    proteinG: null, // Swiggy's tools do not return nutrition
    kcal: null,
    rating: rating(i.rating),
    inStock: i.inStock === undefined || yes(i.inStock),
  });
}

export type MenuPage = { restaurant: Restaurant | null; categories: { name: string; items: MenuItem[] }[]; hasMore: boolean };

export function toMenuPage(data: unknown, restaurantId: string): MenuPage {
  const d = obj(data);
  const categories = list(d.categories)
    .flatMap((c) => (Array.isArray(c.subcategories) ? list(c.subcategories) : [c]))
    .map((c) => {
      const name = str(c.title) ?? "Menu";
      return { name, items: list(c.items).flatMap((i) => toMenuItem(i, { restaurantId, category: name }) ?? []) };
    })
    .filter((c) => c.items.length);
  return { restaurant: toRestaurant({ id: restaurantId, ...obj(d.restaurant) }), categories, hasMore: yes(d.hasMore) };
}

/** A dish from search, with the options we would order it with. `selection` is null when it has none. */
export type FoundItem = { item: MenuItem; selection: Selection | null };
export type Selection = { field: "variants" | "variantsV2"; choices: Choice[] };

export function toFoundItems(data: unknown): FoundItem[] {
  return list(obj(data).items).flatMap((i) => {
    const item = toMenuItem(i, { restaurantId: str(i.restaurant_id), category: str(i.category) });
    return item ? [{ item, selection: defaultSelection(i) }] : [];
  });
}

/** The option Swiggy marks as default, else the cheapest one in stock, for every group. */
function defaultSelection(i: Obj): Selection | null {
  const pick = (options: Obj[]) => {
    const inStock = options.filter((o) => str(o.id) && (o.inStock === undefined || yes(o.inStock)));
    return inStock.find((o) => yes(o.default)) ?? inStock.sort((a, b) => (num(a.price) ?? 0) - (num(b.price) ?? 0))[0];
  };
  const v2 = list(i.variantsV2);
  if (v2.length) {
    const choices: Choice[] = [];
    for (const g of v2) {
      // An option can depend on a choice in an earlier group, such as a crust that exists in one size only.
      const fits = list(g.variations).filter((o) => {
        const needs = obj(o.dependsOn);
        const chosen = choices.find((c) => c.group_id === str(needs.groupId));
        return !chosen || chosen.variation_id === str(needs.variationId);
      });
      const option = pick(fits);
      if (option && str(g.groupId)) choices.push({ group_id: str(g.groupId)!, variation_id: str(option.id)! });
    }
    return choices.length ? { field: "variantsV2", choices } : null;
  }
  const groups = new Map<string, Obj[]>();
  for (const v of list(i.variations)) {
    const group = str(v.groupId);
    if (group) groups.set(group, [...(groups.get(group) ?? []), v]);
  }
  const choices = [...groups].flatMap(([group_id, options]) => {
    const option = pick(options);
    return option ? [{ group_id, variation_id: str(option.id)! }] : [];
  });
  return choices.length ? { field: "variants", choices } : null;
}

// ---------- Food: cart ----------

/** get_food_cart → Cart, without a confirmToken (the gateway adds it). `fallbackRestaurantId`: the cart does not always name it. */
export function toCart(data: unknown, fallbackRestaurantId: string | null): Cart {
  const d = obj(obj(data).data);
  const restaurantId = str(obj(d.restaurant).id) ?? fallbackRestaurantId ?? "unknown";
  const items: CartItem[] = list(d.items).flatMap((i) => {
    const itemId = str(i.menu_item_id);
    const quantity = whole(i.quantity);
    if (!itemId || !quantity || quantity < 1) return [];
    const totalPaise = paise(i.total) ?? paise(i.subtotal) ?? 0;
    return [{ itemId, restaurantId, name: str(i.name) ?? "Item", quantity, unitPricePaise: Math.round(totalPaise / quantity), totalPaise }];
  });
  const p = obj(d.pricing);
  const offers = obj(d.offers);
  const discountPaise = paise(offers.coupon_discount) ?? 0;
  return Cart.parse({
    items,
    restaurantIds: items.length ? [restaurantId] : [],
    itemTotalPaise: paise(p.item_total) ?? items.reduce((s, i) => s + i.totalPaise, 0),
    deliveryFeePaise: paise(p.delivery_charge) ?? 0,
    platformFeePaise: 0, // Swiggy includes it in taxes_and_charges
    taxesPaise: paise(p.taxes_and_charges) ?? 0,
    discountPaise,
    totalPaise: items.length ? (paise(p.to_pay) ?? 0) : 0,
    // Swiggy names its best coupon even when it is not applied. Only a discount means applied.
    couponCode: discountPaise > 0 ? str(offers.coupon_applied) : null,
    confirmToken: null,
  });
}

export function toCoupons(data: unknown): Coupon[] {
  const seen = new Set<string>();
  return list(obj(data).coupon_sections)
    .flatMap((s) => list(s.coupons))
    .flatMap((c) => {
      // apply_food_coupon wants the code, and Swiggy sends that as the title. Its `id` is an internal id.
      const code = str(c.title);
      if (!code || seen.has(code)) return [];
      seen.add(code);
      const about = [str(c.subtitle), str(c.description)].filter((t) => t !== null);
      return [
        Coupon.parse({
          code,
          title: about[0] ?? code,
          description: about.slice(1).join(". ") || null,
          discountPaise: couponSaving(about.join(" ")),
          minOrderPaise: paise(/(?:above|over|minimum(?: order)?(?: of)?)\s*(?:₹|rs\.?)\s*([\d,]+)/i.exec(about.join(" "))?.[1]),
          applicable: yes(c.applicable),
        }),
      ];
    });
}
/** Swiggy has no field for the saving. "Save ₹80" and "₹80 off" are clear; anything else stays null. */
const couponSaving = (text: string) => paise(/(?:save|get)\s*(?:₹|rs\.?)\s*([\d,]+)|(?:₹|rs\.?)\s*([\d,]+)\s*off/i.exec(text)?.slice(1).find(Boolean));

export function toPaymentOptions(data: unknown): PaymentOption[] {
  const d = obj(data);
  const methods: Obj[] = [...list(d.allMethods), ...[d.cod, d.swiggyMoney].map(obj).map((m) => ({ ...m, enabled: m.available }))];
  const options = new Map<string, PaymentOption>();
  for (const m of methods) {
    const id = str(m.id);
    if (!id || options.has(id)) continue;
    const label = str(m.displayName) ?? id;
    const text = `${id} ${label} ${str(m.groupName) ?? ""}`;
    const kind = /\b(cash|cod)\b/i.test(text) ? "cod" : /swiggy\s?(pay|money)/i.test(text) ? "wallet" : /card/i.test(text) ? "card" : /upi|qr|gpay|phonepe|paytm/i.test(text) || m.kind ? "upi" : "other";
    options.set(id, PaymentOption.parse({ id, kind, label, available: m.enabled === undefined || yes(m.enabled) }));
  }
  return [...options.values()];
}

// ---------- Food: orders ----------

export function toOrderStatus(...parts: unknown[]): OrderStatus {
  const s = parts.map((p) => str(p) ?? "").join(" ").toLowerCase().replace(/_/g, " ");
  if (/cancel|failed|rejected/.test(s)) return "CANCELLED";
  if (/\bdelivered\b/.test(s) && !/being delivered|to be delivered/.test(s)) return "DELIVERED";
  if (/arriv|nearby|reached your|at your/.test(s)) return "ARRIVING";
  if (/picked|on (the|its) way|out for delivery|being delivered/.test(s)) return "PICKED_UP";
  if (/prepar|cook|accept|ready|confirmed/.test(s)) return "PREPARING";
  return "PLACED";
}

/** Order times come as text in Indian time: "2026-12-15 20:41:07", or "December 15, 8:41 PM" without a year in the history. */
export function toIso(v: unknown, now = Date.now()): string {
  const s = str(v);
  if (!s) return new Date(0).toISOString();
  if (/^[a-z]+ \d{1,2}, \d{1,2}:\d{2}/i.test(s)) {
    // No year means the last time that date came by.
    const [day, time] = s.split(/, (?=\d)/);
    const year = new Date(now + IST).getUTCFullYear();
    const ms = [year, year - 1].map((y) => Date.parse(`${day}, ${y} ${time} GMT+0530`)).find((t) => t <= now + 60_000);
    return new Date(ms ?? 0).toISOString();
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(0).toISOString();
  const hasZone = /(z|[+-]\d{2}:?\d{2})$/i.test(s);
  const ms = Date.parse(hasZone ? s : `${s.replace("T", " ")} GMT+0530`);
  return new Date(Number.isNaN(ms) ? 0 : ms).toISOString();
}

/** Order history. The list has dish names and the total, but no price per dish: those are 0 here and real in toOrder(). */
export function toOrders(data: unknown): Order[] {
  return list(obj(data).orders).flatMap((o) => {
    const id = str(o.orderId);
    if (!id) return [];
    const restaurantId = str(o.restaurantId) ?? "unknown";
    const reorder = list(o.actions).map((a) => list(obj(a.reorderMeta).orderItems)).find((items) => items.length) ?? [];
    const named = reorder.length
      ? reorder.map((i) => ({ itemId: str(i.menu_item_id ?? i.item_id) ?? "unknown", name: str(i.name) ?? "Item", quantity: whole(i.quantity) ?? 1 }))
      : (str(o.orderedItems) ?? "").split(/(?<=\(\d+\))\s*,\s*/).flatMap((t) => {
          const m = /^(.+?)\s*(?:\((\d+)\))?$/.exec(t.trim()); // "Veg Thali (2)"
          return m ? [{ itemId: "unknown", name: m[1], quantity: Number(m[2] ?? 1) }] : [];
        });
    return [
      Order.parse({
        id,
        isDemo: false,
        status: yes(o.isActiveOrder) ? toOrderStatus(o.orderDeliveryStatus ?? o.orderStatus) : toOrderStatus(o.orderStatus, o.orderDeliveryStatus, /cancel/i.test(str(o.orderStatus) ?? "") ? "" : "delivered"),
        restaurantIds: [restaurantId],
        items: named.map((i) => ({ ...i, quantity: Math.max(1, i.quantity), restaurantId, unitPricePaise: 0, totalPaise: 0 })),
        totalPaise: paise(o.orderTotal) ?? 0,
        placedAt: toIso(o.orderedTime),
        etaMinutes: null,
        riderName: null,
      }),
    ];
  });
}

/** One order in full. Address, phone number and payment details in Swiggy's answer are not copied. */
export function toOrder(data: unknown): Order | null {
  const o = obj(obj(data).order);
  const id = str(o.order_id);
  if (!id) return null;
  const restaurantId = str(o.restaurant_id) ?? "unknown";
  return Order.parse({
    id,
    isDemo: false,
    status: toOrderStatus(o.order_status, o.post_status),
    restaurantIds: [restaurantId],
    items: list(o.order_items).map((i) => {
      const quantity = Math.max(1, whole(i.quantity) ?? 1);
      const totalPaise = paise(i.total) ?? paise(i.final_price) ?? 0;
      return { itemId: str(i.item_id) ?? "unknown", restaurantId, name: str(i.name) ?? "Item", quantity, unitPricePaise: Math.round(totalPaise / quantity), totalPaise };
    }),
    totalPaise: paise(o.order_total) ?? 0,
    placedAt: toIso(o.order_time),
    etaMinutes: null,
    riderName: null,
  });
}

export function toTracking(data: unknown, orderId: string): { status: OrderStatus; etaMinutes: number | null } | null {
  const o = list(obj(data).orders).find((x) => str(x.orderId) === orderId);
  if (!o) return null;
  return { status: toOrderStatus(o.orderStatus, o.title), etaMinutes: whole(o.etaText) };
}

// ---------- Dineout ----------

export function toDineoutRestaurants(data: unknown): DineoutRestaurant[] {
  return list(obj(data).restaurants).flatMap((r) => {
    const id = str(r.id);
    const name = str(r.name);
    if (!id || !name) return [];
    return [
      DineoutRestaurant.parse({
        id,
        name,
        cuisines: texts(r.cuisine),
        rating: rating(obj(r.rating).value ?? r.rating),
        distanceKm: num(r.distance),
        costForTwoPaise: paise(r.costForTwo),
        offers: list(r.offers).flatMap((o) => str(o.offerTitle) ?? []),
      }),
    ];
  });
}

/** Everything book_table needs travels in our slot id, so a booking works without remembering the search. */
export function toDineoutSlots(data: unknown, { restaurantId, date, guests }: { restaurantId: string; date: string; guests: number }): DineoutSlot[] {
  return list(obj(data).slots).flatMap((s) => {
    const seconds = num(s.reservationTime);
    if (!seconds) return [];
    const local = new Date(seconds * 1000 + IST);
    if ((str(s.dateStr) ?? local.toISOString().slice(0, 10)) !== date) return [];
    const open = list(s.deals).filter((d) => !yes(d.soldOut) && (d.availableInventory === undefined || (num(d.availableInventory) ?? 0) > 0));
    const free = open.find((d) => yes(d.isFree));
    const deal = free ?? list(s.deals)[0];
    const itemId = str(deal?.itemId);
    const slotId = num(deal?.slotId ?? s.slotId);
    if (!itemId || slotId === null) return [];
    const hour = local.getUTCHours();
    const weekday = ![0, 6].includes(local.getUTCDay());
    return [
      DineoutSlot.parse({
        id: [restaurantId, slotId, itemId, seconds].join("__"),
        startsAt: `${local.toISOString().slice(0, 19)}+05:30`,
        offPeak: weekday && hour >= 15 && hour < 18,
        available: Boolean(free) && guests <= 20, // paid deals need a payment step we don't have
      }),
    ];
  });
}
export function parseSlotId(id: string): { restaurantId: string; slotId: number; itemId: string; reservationTime: number } | null {
  const m = /^(.+?)__(\d+)__(.+)__(\d+)$/.exec(id);
  return m && { restaurantId: m[1], slotId: Number(m[2]), itemId: m[3], reservationTime: Number(m[4]) };
}

// ---------- Instamart ----------

/** One entry per pack size. The id holds both ids that update_cart needs. */
export function toProducts(data: unknown): InstamartProduct[] {
  return list(obj(data).products).flatMap((p) =>
    list(p.variations).flatMap((v) => {
      const spinId = str(v.spinId);
      const skuId = str(v.skuId);
      const price = obj(v.price);
      const pricePaise = paise(price.offerPrice) ?? paise(price.mrp);
      const name = str(v.displayName) ?? str(p.displayName);
      if (!spinId || !skuId || !pricePaise || !name) return [];
      return [InstamartProduct.parse({ id: `${spinId}~${skuId}`, name, pricePaise, quantityLabel: str(v.quantityDescription) ?? "", inStock: yes(v.isInStockAndAvailable) })];
    }),
  );
}

export function toInstamartCart(data: unknown): InstamartCart {
  const d = obj(data);
  const bill = obj(d.billBreakdown);
  const items = list(d.items).flatMap((i) => {
    const quantity = whole(i.quantity);
    if (!str(i.spinId) || !quantity) return [];
    const unit = paise(i.discountedFinalPrice) ?? paise(i.mrp) ?? 0;
    const product = { id: `${str(i.spinId)}~${str(i.skuId)}`, name: str(i.itemName) ?? "Item", pricePaise: unit, quantityLabel: str(i.itemVariant) ?? "", inStock: yes(i.isInStockAndAvailable) };
    return [{ product, quantity, totalPaise: unit * quantity }];
  });
  const itemTotalPaise = items.reduce((s, i) => s + i.totalPaise, 0);
  const totalPaise = paise(obj(bill.toPay).value) ?? paise(d.cartTotalAmount) ?? itemTotalPaise;
  // Everything on the bill that is not an item: delivery, handling and taxes.
  return InstamartCart.parse({ items, itemTotalPaise, deliveryFeePaise: Math.max(0, totalPaise - itemTotalPaise), totalPaise, isDemo: false });
}
