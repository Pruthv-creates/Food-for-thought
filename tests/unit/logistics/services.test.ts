import { test, vi, afterEach } from "vitest";
afterEach(() => {
  vi.useRealTimers();
});
import assert from "node:assert/strict";
import { terminal } from "@/lib/logistics/demo";
import {
  bill,
  menu,
  getGateway,
  orders,
  minute,
  events,
  day,
  uid,
  Order,
} from "@/lib/logistics/core";
import { checkout, track } from "@/lib/logistics/checkout";
import { placeBag, collect, listShelf } from "@/lib/logistics/shelf/shelf";
import { schedule, closeWindow, joinWindow } from "@/lib/logistics/windows";
import { advance, runs } from "@/lib/logistics/riders";
import * as pool from "@/lib/logistics/pools";
import * as squad from "@/lib/logistics/squads";

test("paise arithmetic including coupons and wallet cap", () => {
  for (const coupon of ["", "CAMPUS50", "STUDY20"]) {
    const b = bill(menu, coupon, false, 1000);
    assert.equal(
      b.total,
      b.subtotal + b.delivery + b.platform + b.taxes - b.discount - b.credit,
    );
  }
  assert.throws(() => bill(menu, "", false, 30000), /WALLET_CAP/);
});
test("cart token checked, replay returns one order, wallet unavailable", () => {
  const req = {
    confirmToken: getGateway().getCart("0").confirmToken,
    deliverTo: "address" as const,
    paymentMethodId: "UPI",
  };
  assert.throws(
    () => checkout("0", { ...req, walletPaise: 1 }),
    /WALLET_UNAVAILABLE/,
  );
  assert.throws(
    () => checkout("0", { ...req, confirmToken: "invalid" }),
    /STALE_CART/,
  );
  const before = orders.size,
    o = checkout("0", req);
  assert.deepEqual(checkout("0", req), o);
  assert.equal(orders.size, before + 1);
  assert.equal(terminal(track(o.id, "0").state!), false);
  orders.get(o.id)!.placed -= minute;
  assert.equal(terminal(track(o.id, "0").state!), true);
  assert.ok(terminal("Collected") && terminal("Expired"));
});
test("four digit unique codes, owner and five-attempt lock", () => {
  const codes = Array.from(
    { length: 200 },
    () => placeBag(uid(), "0", "b").otp,
  );
  assert.equal(new Set(codes).size, 200);
  assert.ok(codes.every((x) => /^\d{4}$/.test(x)));
  const now = Date.now();
  assert.equal(collect("b", codes[0], "1", now), "not_yours");
  for (let i = 0; i < 5; i++)
    assert.equal(collect("b", "bad", "0", now), "wrong_otp");
  assert.equal(collect("b", codes[0], "0", now + 119999), "locked");
  assert.equal(collect("b", codes[0], "0", now + 120000), "collected");
});
test("45 minute hold", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const bag = placeBag(uid(), "0", "a");
  vi.advanceTimersByTime(45 * minute);
  assert.equal(collect("a", bag.otp, "0"), "expired");
});
const order = (): Order => ({
  id: uid(),
  items: menu,
  userId: "0",
  placed: Date.now(),
  total: 40000,
});
test("cutoff and underfilled conversion", () => {
  const w = schedule(day(Date.now() + 86400000))[0],
    o = order();
  assert.throws(() => joinWindow(w.id, o, w.cutoff), /CUTOFF_PASSED/);
  joinWindow(w.id, o);
  assert.equal(closeWindow(w.id).status, "cancelled");
  assert.ok(o.waived && !o.point && !o.waiting);
  assert.equal(o.total, 39500);
});
test("consolidated run, illegal transitions and late credits", () => {
  const w = schedule(day(Date.now() + 86400000))[1];
  for (let i = 0; i < 12; i++) joinWindow(w.id, order());
  const r = runs.get(closeWindow(w.id).runId!)!;
  assert.equal(r.tickets.length, 2);
  assert.equal(r.tickets[0].items[0][1], 12);
  assert.throws(() => advance(r, "pickup"), /ILLEGAL_TRANSITION/);
  for (const state of ["offered", "accepted", "pickup", "pickup", "enroute"])
    advance(r, state, true, 55);
  assert.equal(r.state, "dropped");
  assert.equal(events.length, 12);
  assert.equal(r.pay, 15000);
  assert.throws(() => advance(r, "dropped"));
});
test("pool thresholds, failed payment, scope, host handover, solo offer and throttle", () => {
  assert.deepEqual(
    [499, 500, 999, 1000].map((n) => pool.tier(n * 100)),
    [0, 5, 5, 10],
  );
  const start = () => pool.openPool("0", menu[0].restaurant, [1]);
  const p = start();
  assert.throws(() => pool.join(p, "7", [1]), /OTHER_HOSTEL/);
  assert.throws(() => pool.join(p, "1", [1], true), /PAYMENT_FAILED/);
  assert.equal(p.members.length, 1);
  pool.join(p, "1", [2]);
  pool.leave(p, "0");
  assert.equal(p.host, "1");
  pool.close(p);
  assert.equal(p.status, "solo_offer");
  pool.close(p, "order");
  assert.equal(p.status, "ordered");
  start();
  start();
  assert.throws(start, /RATE_LIMIT/);
});
test("weekday off peak and weekend tiers", () => {
  assert.equal(squad.tier(6, Date.parse("2026-12-14T15:00:00+05:30")), 20);
  assert.equal(squad.tier(6, Date.parse("2026-12-14T18:00:00+05:30")), 15);
  assert.equal(squad.tier(6, Date.parse("2026-12-13T15:00:00+05:30")), 15);
});
test("no-show, alcohol exclusion, deposits, wallet limit, host cover", () => {
  const s = squad.create(
    "0",
    "Social",
    Date.parse(day(Date.now() + 86400000) + "T19:00:00+05:30"),
    "Birthday",
  );
  for (let i = 1; i < 6; i++) squad.join(s, String(i));
  assert.equal(squad.rate(s), 15);
  squad.book(s);
  assert.equal(s.deposits, 60000);
  squad.arrive(s, s.members.slice(0, 5));
  assert.equal(squad.rate(s), 10);
  squad.bill(
    s,
    150000,
    [
      { name: "Meal", amount: 100000 },
      { name: "Beer", amount: 50000, alcohol: true },
    ],
    "equal",
  );
  assert.equal(s.discount, 10000);
  assert.equal(s.shares[0].due, 18000);
  assert.throws(() => squad.pay(s, "0", "0", 9001), /WALLET_CAP/);
  for (const id of s.arrived) squad.pay(s, "0", id);
  assert.equal(s.status, "settled");
  assert.equal(s.requests.length, 4);
});
test("restaurant cap and not-ready fallback after five minutes", () => {
  const w = schedule(day(Date.now() + 2 * 86400000))[0];
  const first = order();
  joinWindow(w.id, first);
  for (let i = 1; i < 20; i++) joinWindow(w.id, order());
  assert.throws(() => joinWindow(w.id, order()), /RESTAURANT_FULL/);
  const r = runs.get(closeWindow(w.id).runId!)!;
  advance(r, "offered");
  advance(r, "accepted");
  advance(r, "pickup", false);
  assert.equal(r.duration, 10);
  assert.equal(r.orders.length, 0);
  assert.equal(r.state, "cancelled");
  assert.throws(() => advance(r, "cancelled"), /ILLEGAL_TRANSITION/);
  assert.equal(first.waiting, false);
  assert.equal(first.point, undefined);
});
test("pool split sums, privacy, one labelled order and one bag per member", () => {
  const p = pool.openPool("2", menu[0].restaurant, [2]);
  pool.join(p, "3", [2]);
  pool.join(p, "6", [2]);
  const q = pool.quote(p);
  assert.equal(q.rate, 5);
  assert.equal(
    q.shares.reduce((a, m) => a + m.fee, 0),
    1758,
  );
  assert.equal(q.shares[2].savings, 1758 - q.shares[2].fee);
  const before = orders.size;
  pool.close(p);
  assert.equal(orders.size, before + 1);
  assert.ok(orders.get(p.orderId!)!.items.every((i) => i.alias));
  assert.equal(
    listShelf("b").filter((b) => b.orderRef === p.orderId).length,
    3,
  );
  assert.ok(!("members" in pool.view(p, "2")));
});
test("by-item split returns unused deposit and restaurant cancellation offers alternatives", () => {
  const create = () =>
    squad.create(
      "0",
      "Social",
      Date.parse(day(Date.now() + 86400000) + "T19:00:00+05:30"),
      "Birthday",
    );
  const s = create();
  squad.join(s, "1");
  squad.book(s);
  squad.arrive(s, s.members);
  squad.bill(
    s,
    35000,
    [
      { name: "Lassi", amount: 5000, owner: "0" },
      { name: "Thali", amount: 30000, owner: "1" },
    ],
    "item",
  );
  assert.equal(s.shares[0].refund, 5000);
  assert.equal(s.shares[1].due, 20000);
  const cancelled = create();
  squad.book(cancelled);
  squad.cancel(cancelled, true);
  assert.equal(cancelled.deposits, 0);
  assert.equal(cancelled.alternatives?.length, 3);
});

test("a delayed restaurant removes split items from the next ticket", () => {
  const w = schedule(day(Date.now() + 4 * 86400000))[0];
  const mixed = order();
  joinWindow(w.id, mixed);
  for (let i = 0; i < 7; i++)
    joinWindow(w.id, { ...order(), items: [menu[0]] });
  const r = runs.get(closeWindow(w.id).runId!)!;
  advance(r, "offered");
  advance(r, "accepted");
  advance(r, "pickup", false);
  assert.equal(mixed.splitDelivery, true);
  assert.equal(r.orders.length, 7);
  assert.deepEqual(r.tickets[1].items, [[menu[0].name, 7]]);
  advance(r, "pickup");
  advance(r, "enroute");
  assert.ok(!listShelf(w.point).some((b) => b.orderRef === mixed.id));
});

test("squad deposits and bill reconcile in paise across split modes", () => {
  for (const mode of ["item", "equal"]) {
    const s = squad.create(
      "1",
      "Social",
      Date.parse(day(Date.now() + 86400000) + "T19:00:00+05:30"),
      "Birthday",
    );
    for (const id of ["0", "2", "3", "4", "5"]) squad.join(s, id);
    squad.book(s);
    squad.arrive(s, ["3", "2", "1", "0"]);
    const lines = [
      { name: "Lassi", owner: "1", amount: 5001 },
      { name: "Dinner", owner: "2", amount: 37251 },
      { name: "Dinner", owner: "3", amount: 40000 },
      { name: "Beer", owner: "0", amount: 21113, alcohol: true },
    ];
    const total = lines.reduce((sum, x) => sum + x.amount, 0);
    squad.bill(s, total, lines, mode);
    assert.equal(s.discount, 8225);
    assert.equal(s.alcoholPaise, 21113);
    const initial = squad.settlement(s);
    assert.equal(initial.captured, 60000);
    assert.equal(initial.retained, 20000);
    assert.equal(initial.refunded, mode === "item" ? 5499 : 0);
    assert.equal(
      initial.applied + initial.refunded + initial.retained,
      initial.captured,
    );
    assert.equal(initial.applied + initial.remaining + s.discount, total);
    for (const share of s.shares.filter((x) => !x.paid))
      squad.pay(s, "1", share.id);
    const final = squad.settlement(s);
    assert.equal(final.remaining, 0);
    assert.equal(final.paid, initial.remaining);
    assert.equal(s.status, "settled");
    assert.throws(() => squad.pay(s, "1", "0"), /INVALID_PAYMENT/);
    assert.equal(s.requests.length, 3);
    const refunds = events.filter((e) => e.ref === s.id);
    assert.equal(
      refunds.reduce((sum, e) => sum + (e.amountPaise ?? 0), 0),
      final.refunded,
    );
  }
});

test("late squad cancellation keeps deposits, restaurant cancellation refunds every member once", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-06-03T18:00:00+05:30"));
  for (const restaurant of [true, false]) {
    const s = squad.create("1", "Social", Date.now() + 60 * minute, "Birthday");
    squad.join(s, "2");
    squad.book(s);
    squad.cancel(s, restaurant);
    const totals = squad.settlement(s);
    assert.equal(totals.refunded, restaurant ? 20000 : 0);
    assert.equal(totals.retained, restaurant ? 0 : 20000);
    assert.equal(s.alternatives?.length ?? 0, restaurant ? 3 : 0);
    assert.throws(() => squad.cancel(s, restaurant));
    assert.equal(
      events.filter((e) => e.ref === s.id).length,
      restaurant ? 2 : 0,
    );
  }
});
