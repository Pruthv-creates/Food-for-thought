import { CheckoutRequest } from "@/contracts/logistics";
import type { z } from "zod";
import {
  bill,
  check,
  getGateway,
  lookup,
  orders,
  payments,
  redeem,
  shared,
  sum,
} from "../core";
import { listShelf, placeBag, point } from "../shelf/shelf";
import { runs } from "../riders";
import { joinWindow, validateWindow, windows } from "../windows";
const results = shared(
  "checkout",
  () => new Map<string, { id: string; total: number; isDemo: boolean }>(),
);
export function checkout(id: string, req: z.input<typeof CheckoutRequest>) {
  const key = id + ":" + req.confirmToken,
    previous = results.get(key);
  if (previous) return previous;
  const gateway = getGateway(),
    cart = gateway.getCart(id);
  check(cart.confirmToken === req.confirmToken, "STALE_CART", 409);
  check(!req.poolId, "USE_POOL_CLOSE");
  check(
    ["address", "drop_point"].includes(req.deliverTo) &&
      payments.includes(req.paymentMethodId) &&
      sum(cart.items) > 0,
  );
  const items = cart.items.filter((i) => i.qty),
    p =
      req.deliverTo === "drop_point"
        ? point(req.dropPointId ?? "").id
        : undefined;
  const now = Date.now();
  if (req.windowId)
    check(
      validateWindow(req.windowId, items, now).point === p,
      "WINDOW_POINT_MISMATCH",
    );
  const credit = req.walletPaise ?? 0,
    b = bill(items, cart.coupon, !!req.windowId, credit);
  redeem(credit, b.total + credit);
  const o = gateway.placeOrder({
    items,
    userId: id,
    point: p,
    total: b.total,
  });
  if (req.windowId) joinWindow(req.windowId, o, now);
  else if (p) placeBag(o.id, id, p);
  const result = { id: o.id, total: o.total, isDemo: true };
  results.set(key, result);
  gateway.update(
    id,
    cart.items.map(() => 0),
    "",
  );
  return result;
}
export function track(ref: string, id: string) {
  const o = lookup(orders, ref);
  check(o.userId === id, "FORBIDDEN", 403);
  const bag = o.point
    ? listShelf(o.point).find((b) => b.orderRef === ref && b.userId === id)
    : undefined;
  const window = o.windowId ? lookup(windows, o.windowId) : null;
  const run =
    window?.runId && !o.splitDelivery ? lookup(runs, window.runId) : null;
  const scheduledAt = window?.due;
  if (o.waiting) {
    const moving = run?.state === "enroute";
    const preparing = run?.state === "pickup" || run?.state === "accepted";
    return {
      ...o,
      bag,
      scheduledAt,
      state: moving ? "Picked up" : preparing ? "Preparing" : "Placed",
      eta: moving
        ? "On the way to your pickup point"
        : preparing
          ? "Collecting restaurant orders"
          : "Waiting for rider run",
      rider: run?.startedAt ? "Kiran" : null,
    };
  }
  if (bag) {
    const collected = bag.status === "collected";
    const expired = bag.status === "expired";
    return {
      ...o,
      bag,
      scheduledAt,
      state: collected ? "Collected" : expired ? "Expired" : "On shelf",
      eta: collected
        ? "Pickup complete"
        : expired
          ? "Pickup time has ended"
          : "At pickup point",
      rider: "Kiran",
    };
  }
  const elapsed = Math.max(0, Date.now() - o.placed);
  const state = ["Placed", "Preparing", "Picked up", "Arriving", "Delivered"][
    Math.min(4, Math.floor(elapsed / 10000))
  ];
  return {
    ...o,
    bag,
    scheduledAt,
    state,
    eta:
      state === "Delivered"
        ? "Delivery complete"
        : Math.ceil((40000 - elapsed) / 1000) + " sec",
    rider: "Kiran",
  };
}
