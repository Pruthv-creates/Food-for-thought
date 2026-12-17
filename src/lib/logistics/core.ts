import { randomUUID } from "node:crypto";
import { Item, people } from "@/lib/logistics/demo";
export class Problem extends Error {
  constructor(
    public code: string,
    public status = 400,
    public extra = {},
  ) {
    super(code);
  }
}
export function check(
  ok: unknown,
  code = "INVALID_REQUEST",
  status = 400,
): asserts ok {
  if (!ok) throw new Problem(code, status);
}
export const user = (id: string) => {
  const p = people.find((x) => x.id === id);
  check(p, "UNKNOWN_PERSONA");
  return p;
};
export const alias = (id: string) =>
  user(id).name + ", Block " + user(id).block;
export const uid = () => randomUUID();
export const minute = 60000;
export const day = (now = Date.now()) =>
  new Date(now + 330 * minute).toISOString().slice(0, 10);
export function shared<T>(key: string, create: () => T): T {
  const g = globalThis as typeof globalThis & {
    campusState?: Map<string, unknown>;
  };
  const s = (g.campusState ??= new Map());
  if (!s.has(key)) s.set(key, create());
  return s.get(key) as T;
}
export function lookup<T>(map: Map<string, T>, id: string) {
  const value = map.get(id);
  check(value, "NOT_FOUND", 404);
  return value;
}
export const sum = (items: Item[]) =>
  items.reduce((a, i) => a + i.price * i.qty, 0);
export const menu: Item[] = [
  {
    name: "Paneer tikka bowl",
    restaurant: "The Bowl Co.",
    price: 18900,
    qty: 1,
  },
  { name: "Masala fries", restaurant: "The Bowl Co.", price: 8900, qty: 1 },
  { name: "Mango lassi", restaurant: "Lassi Shop", price: 7900, qty: 1 },
];
export const restaurants = [
  "Social",
  "Olive Bistro",
  "Farzi Cafe",
  "Cafe Noir",
];
export const coupons = ["CAMPUS50", "STUDY20"];
export const payments = ["UPI", "Campus card", "Cash on delivery"];
export function itemsFor(restaurant: string, qty: number[]) {
  check(Array.isArray(qty));
  const items = menu
    .filter((i) => i.restaurant === restaurant)
    .map((i, k) => ({ ...i, qty: qty[k] ?? 0 }));
  check(
    items.every((i) => Number.isInteger(i.qty) && i.qty >= 0 && i.qty <= 50) &&
      sum(items) > 0,
    "INVALID_ITEMS",
  );
  return items.filter((i) => i.qty);
}
export function bill(items: Item[], coupon = "", window = false, credit = 0) {
  const subtotal = sum(items),
    delivery = 0,
    platform = window ? 500 : 1758,
    taxes = Math.round(subtotal * 0.05),
    discount =
      coupon === coupons[0]
        ? Math.min(5000, subtotal)
        : coupon === coupons[1]
          ? Math.min(8000, Math.floor(subtotal * 0.2))
          : 0;
  const gross = subtotal + delivery + platform + taxes - discount;
  check(
    Number.isSafeInteger(credit) &&
      credit >= 0 &&
      credit <= Math.floor(gross / 2),
    "WALLET_CAP",
  );
  return {
    subtotal,
    delivery,
    platform,
    taxes,
    discount,
    credit,
    total: gross - credit,
  };
}
type Cart = { items: Item[]; coupon: string; confirmToken: string };
const carts = shared("carts", () => new Map<string, Cart>());
export type Order = {
  id: string;
  userId: string;
  items: Item[];
  point?: string;
  placed: number;
  waiting?: boolean;
  windowId?: string;
  splitDelivery?: boolean;
  waived?: boolean;
  total: number;
};
export const orders = shared("orders", () => new Map<string, Order>());
const gateway = {
  getCart(id: string) {
    if (!carts.has(id))
      carts.set(id, {
        items: structuredClone(menu),
        coupon: "",
        confirmToken: uid(),
      });
    return lookup(carts, id);
  },
  update(id: string, qty: number[], coupon: string) {
    check(
      Array.isArray(qty) &&
        qty.length === menu.length &&
        qty.every((n) => Number.isInteger(n) && n >= 0 && n <= 50) &&
        ["", ...coupons].includes(coupon),
    );
    carts.set(id, {
      items: menu.map((i, k) => ({ ...i, qty: qty[k] })),
      coupon,
      confirmToken: uid(),
    });
  },
  placeOrder(input: Omit<Order, "id" | "placed">) {
    const o = { ...input, id: uid(), placed: Date.now() };
    orders.set(o.id, o);
    return o;
  },
  slots(restaurant: string, date: string) {
    check(restaurants.includes(restaurant) && /^\d{4}-\d{2}-\d{2}$/.test(date));
    return [12, 15, 16, 17, 19, 20, 21]
      .map((h) => Date.parse(date + "T" + h + ":00:00+05:30"))
      .filter((t) => t > Date.now());
  },
  book(restaurant: string, slot: number) {
    check(this.slots(restaurant, day(slot)).includes(slot), "SLOT_UNAVAILABLE");
    return uid();
  },
};
export const getGateway = () => gateway;
export const events = shared(
  "events",
  () =>
    [] as {
      userId: string;
      reason: string;
      ref: string;
      amountPaise?: number;
    }[],
);
export function redeem(amount: number, total: number) {
  check(
    Number.isSafeInteger(amount) &&
      amount >= 0 &&
      amount <= Math.floor(total / 2),
    "WALLET_CAP",
  );
  check(amount === 0, "WALLET_UNAVAILABLE");
}
