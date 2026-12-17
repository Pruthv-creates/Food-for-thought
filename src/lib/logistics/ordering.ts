import { z } from "zod";
import {
  CheckoutRequest,
  DropPoint,
  CollectRequest,
  CollectResult,
  JoinWindowRequest,
} from "@/contracts/logistics";
import { endpoint } from "./endpoint";
import {
  lookup,
  check,
  day,
  menu,
  bill,
  getGateway,
  user,
  events,
} from "./core";
import { point, collect, listShelf, attemptsLeft } from "./shelf/shelf";
import { windows, schedule, joinWindow, closeWindow, sweep } from "./windows";
import { runs, advance, simulate } from "./riders";
import {
  place,
  shelfView,
  shelfBag,
  windowView,
  closeResult,
  runView,
} from "./present";

export const checkoutPost = endpoint(({ uid, body }) =>
  place(uid, CheckoutRequest.parse(body)),
);
export const dropGet = endpoint(({ id }) => DropPoint.parse(point(id)));
export const shelfGet = endpoint(({ id, uid }) => shelfView(id, uid));
export const collectPost = endpoint(({ id, uid, body }) => {
  const { otp } = CollectRequest.parse(body);
  const result = collect(id, otp, uid);
  const bag =
    result === "collected"
      ? listShelf(id)
          .reverse()
          .find((b) => b.otp === otp)
      : null;
  return CollectResult.parse({
    result,
    attemptsLeft: attemptsLeft(id, uid),
    bag: bag ? shelfBag(bag, uid) : null,
  });
});
export const windowsGet = endpoint(({ query }) => {
  const date = z.iso.date().parse(query.get("date") ?? day());
  const list = schedule(date);
  if (query.get("tomorrow") === "1")
    list.push(
      ...schedule(day(Date.parse(date + "T00:00:00+05:30") + 86400000)),
    );
  sweep();
  return list.map((w) => windowView(w.id));
});
export const windowGet = endpoint(({ id }) => windowView(id));
export const joinPost = endpoint(({ id, body, uid }) => {
  const b = JoinWindowRequest.extend({
    paymentMethodId: z.string().default("UPI"),
  }).parse(body);
  return place(
    uid,
    CheckoutRequest.parse({
      confirmToken: b.cartConfirmToken,
      paymentMethodId: b.paymentMethodId,
      deliverTo: "drop_point",
      dropPointId: lookup(windows, id).point,
      windowId: id,
    }),
  );
});
export const closePost = endpoint(({ id, uid, body }) => {
  check(user(uid).ops, "OPS_ONLY", 403);
  const w = lookup(windows, id);
  if (z.object({ demoBatch: z.boolean().optional() }).parse(body).demoBatch) {
    check(w.status === "open" && w.orders.length < 12 && Date.now() < w.cutoff);
    for (let i = w.orders.length; i < 12; i++) {
      const items = [menu[i % 3]];
      joinWindow(
        id,
        getGateway().placeOrder({
          items,
          userId: "demo-" + id + "-" + i,
          total: bill(items, "", true).total,
          point: w.point,
        }),
      );
    }
  }
  closeWindow(id);
  return closeResult(id);
});
export const runsGet = endpoint(({ uid }) => {
  check(user(uid).ops, "OPS_ONLY", 403);
  return {
    runs: [...runs.values()].map(runView),
    credits: events.filter((e) => e.reason === "late_run").length,
  };
});
export const advancePost = endpoint(({ id, uid, body, query }) => {
  check(user(uid).ops, "OPS_ONLY", 403);
  const r = lookup(runs, id);
  const b = z
    .object({
      expected: z.string().optional(),
      index: z.int().nonnegative().optional(),
      ready: z.boolean().optional(),
      late: z.boolean().optional(),
    })
    .parse(body);
  if (query.get("auto") === "1") simulate(r);
  else {
    check(
      !r.auto && (b.index === undefined || b.index === r.index),
      "STALE_RUN",
      409,
    );
    advance(r, b.expected ?? r.state, b.ready, b.late ? 55 : 18);
  }
  return runView(r);
});
