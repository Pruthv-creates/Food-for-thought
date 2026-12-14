// Convert the in-memory simulator's timestamps, prices and IDs at the D2 boundary.
import * as contract from "@/contracts/logistics";
import { Item } from "./demo";
import { lookup, orders, user, minute, shared } from "./core";
import { checkout } from "./checkout";
import { listShelf, point, type Bag } from "./shelf/shelf";

const iso = (ms: number) => new Date(ms).toISOString();
export function cartItem(i: Item) {
  return {
    itemId: i.name,
    restaurantId: i.restaurant,
    name: i.name,
    quantity: i.qty,
    unitPricePaise: i.price,
    totalPaise: i.qty * i.price,
  };
}
export function shelfBag(b: Bag, viewer: string) {
  const mine = viewer === b.userId,
    staff = user(viewer).ops;
  return contract.ShelfBag.parse({
    id: b.id,
    dropPointId: b.point,
    orderRef: mine || staff ? b.orderRef : "",
    userId: mine || staff ? b.userId : "",
    otp: mine ? b.otp : null,
    compartment: point(b.point).kind === "locker" ? String(b.slot) : null,
    status: b.status,
    placedAt: iso(b.placed),
    holdUntil: iso(b.placed + 45 * minute),
    collectedAt: b.collectedAt ? iso(b.collectedAt) : null,
  });
}
const receipts = shared(
  "receipts",
  () => new Map<string, contract.CheckoutResponse>(),
);
export function place(uid: string, request: contract.CheckoutRequest) {
  const result = checkout(uid, request);
  const existing = receipts.get(result.id);
  if (existing) return existing;
  const o = lookup(orders, result.id);
  const bag = o.point
    ? listShelf(o.point).find((b) => b.orderRef === o.id && b.userId === uid)
    : undefined;
  const response = contract.CheckoutResponse.parse({
    order: {
      id: o.id,
      isDemo: true,
      status: "PLACED",
      items: o.items.map(cartItem),
      restaurantIds: [...new Set(o.items.map((i) => i.restaurant))],
      totalPaise: o.total,
      placedAt: iso(o.placed),
      etaMinutes: o.waiting ? null : bag ? 0 : 1,
      riderName: o.waiting ? null : "Kiran",
    },
    walletAppliedPaise: 0,
    shelfBag: bag ? shelfBag(bag, uid) : null,
  });
  receipts.set(o.id, response);
  return response;
}
