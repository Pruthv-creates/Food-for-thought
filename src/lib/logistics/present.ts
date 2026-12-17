// Convert the in-memory simulator's timestamps, prices and IDs at the D2 boundary.
import * as contract from "@/contracts/logistics";
import { Item } from "./demo";
import { menu, lookup, orders, user, minute, shared } from "./core";
import { checkout } from "./checkout";
import { listShelf, point, type Bag } from "./shelf/shelf";
import { windows, minimum } from "./windows";
import { runs, type Run } from "./riders";
import * as pools from "./pools";
import * as squads from "./squads";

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
export function shelfView(id: string, viewer: string) {
  return {
    point: contract.DropPoint.parse(point(id)),
    bags: listShelf(id).map((b) => ({
      ...shelfBag(b, viewer),
      slot: b.slot,
      mine: b.userId === viewer,
      placed: b.placed,
    })),
  };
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
export function windowView(id: string) {
  const w = lookup(windows, id);
  const { orders, ...details } = w;
  const run = w.runId ? lookup(runs, w.runId) : null;
  const windowStatus =
    run?.state === "cancelled"
      ? "cancelled"
      : run?.state === "dropped"
        ? "delivered"
        : run?.state === "enroute"
          ? "dispatched"
          : w.status;
  const model = contract.DropWindow.parse({
    id,
    dropPointId: w.point,
    label: new Date(w.due).toLocaleTimeString("en-IN", {
      hour: "numeric",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }),
    slotAt: iso(w.due),
    cutoffAt: iso(w.cutoff),
    status: windowStatus,
    minOrders: minimum,
    ordersJoined: orders.length,
    windowFeePaise: 500,
  });
  return { ...details, ...model, count: orders.length };
}
export function closeResult(id: string) {
  const w = lookup(windows, id);
  const run = w.runId ? lookup(runs, w.runId) : undefined;
  return contract.CloseWindowResult.parse({
    window: windowView(id),
    outcome: run ? "dispatched" : "cancelled_below_minimum",
    riderRunId: w.runId ?? null,
    tickets:
      run?.tickets.map((t) => ({
        restaurantId: t.restaurant,
        lines: t.items.map(([name, quantity]) => ({ name, quantity })),
      })) ?? [],
  });
}
export function runView(run: Run) {
  const { orders, ...r } = run;
  const model = contract.RiderRun.parse({
    id: r.id,
    windowId: [...windows.values()].find((w) => w.runId === r.id)?.id ?? null,
    riderName: "Kiran",
    status: r.state,
    ordersCount: orders.length,
    guaranteedPayPaise: r.pay,
    startedAt: r.startedAt ? iso(r.startedAt) : null,
    droppedAt: r.droppedAt ? iso(r.droppedAt) : null,
    earningsPerHourPaise: r.hourly || null,
  });
  return { ...r, ...model, count: orders.length };
}
export function poolView(p: pools.Pool, uid: string) {
  const view = pools.view(p, uid);
  const model = contract.Pool.parse({
    id: p.id,
    hostId: p.host,
    hostelId: p.point,
    restaurantId: p.restaurant,
    restaurantName: p.restaurant,
    expiresAt: iso(p.expires),
    status: p.status === "ordered" ? "placed" : p.status,
    totalPaise: view.total,
    tierDiscountPct: view.rate,
    nextTierAtPaise:
      view.eligible < 50000 ? 50000 : view.eligible < 100000 ? 100000 : null,
    deliveryFeePerMemberPaise: view.shares[0]?.fee ?? 0,
    members: p.members.map((m, k) => ({
      userId: m.id,
      alias: view.shares[k].alias,
      items: m.items.map(cartItem),
      amountPaise: view.shares[k].total,
      paid: true,
      isHost: m.id === p.host,
      countsTowardTier: user(m.id).verified,
    })),
  });
  return { ...view, ...model, menu };
}
export const occasions = {
  post_exam: "Post-exam",
  birthday: "Birthday",
  society: "Society",
  other: "Other",
};
export function squadView(s: squads.Squad) {
  const model = contract.Squad.parse({
    id: s.id,
    hostId: s.host,
    dineoutRestaurantId: s.restaurant,
    restaurantName: s.restaurant,
    slotAt: iso(s.slot),
    occasion: Object.keys(occasions).find(
      (k) => occasions[k as keyof typeof occasions] === s.occasion,
    ),
    status: s.status === "arrived" ? "seated" : s.status,
    depositPerHeadPaise: squads.deposit,
    discountPct: squads.rate(s),
    billPaise: s.billPaise ?? null,
    splitMode: s.mode === "item" ? "by_item" : "equal",
    members: s.members.map((id) => {
      const share = s.shares.find((x) => x.id === id);
      return {
        userId: id,
        name: user(id).name,
        isStudent: user(id).verified,
        arrived: s.arrived.includes(id),
        sharePaise: share?.due ?? null,
        paid: share?.paid ?? false,
      };
    }),
  });
  return { ...squads.present(s), ...model, memberIds: s.members };
}
