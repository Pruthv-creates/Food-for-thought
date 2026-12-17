import { z } from "zod";
import {
  OpenPoolRequest,
  JoinPoolRequest,
  CreateSquadRequest,
  SquadBillRequest,
  PayShareRequest,
} from "@/contracts/logistics";
import { endpoint } from "./endpoint";
import { lookup, check, menu, user, payments } from "./core";
import { people } from "./demo";
import * as pool from "./pools";
import * as squad from "./squads";
import { poolView, squadView, occasions } from "./present";

function quantities(
  restaurant: string,
  items: z.infer<typeof JoinPoolRequest>["items"],
) {
  const choices = menu.filter((i) => i.restaurant === restaurant);
  check(
    items.every((x) => choices.some((i) => i.name === x.itemId)),
    "UNKNOWN_ITEM",
  );
  return choices.map((i) =>
    items
      .filter((x) => x.itemId === i.name)
      .reduce((n, x) => n + x.quantity, 0),
  );
}
export const openPool = endpoint(({ uid, body }) => {
  const b = OpenPoolRequest.extend({
    items: JoinPoolRequest.shape.items.optional(),
  }).parse(body);
  const p = pool.openPool(
    uid,
    b.restaurantId,
    b.items ? quantities(b.restaurantId, b.items) : [1],
  );
  return poolView(p, uid);
});
export const nearby = endpoint(({ uid }) => ({
  menu,
  pools: [...pool.pools.values()]
    .filter(
      (p) =>
        p.point === user(uid).block.toLowerCase() &&
        (p.status === "open" || p.members.some((m) => m.id === uid)),
    )
    .map((p) => poolView(p, uid)),
}));
export const poolGet = endpoint(({ id, uid }) =>
  poolView(lookup(pool.pools, id), uid),
);
export const joinPool = endpoint(({ uid, id, body }) => {
  const b = JoinPoolRequest.extend({ fail: z.boolean().optional() }).parse(
    body,
  );
  check(payments.includes(b.paymentMethodId));
  const p = lookup(pool.pools, id);
  pool.join(p, uid, quantities(p.restaurant, b.items), b.fail);
  return poolView(p, uid);
});
export const leavePool = endpoint(({ id, uid }) => {
  const p = lookup(pool.pools, id);
  pool.leave(p, uid);
  return poolView(p, uid);
});
export const closePool = endpoint(({ id, uid, body }) => {
  const p = lookup(pool.pools, id);
  check(p.host === uid, "HOST_ONLY", 403);
  pool.close(
    p,
    z.object({ solo: z.enum(["order", "cancel"]).optional() }).parse(body).solo,
  );
  return poolView(p, uid);
});

export const createSquad = endpoint(({ uid, body }) => {
  const b = CreateSquadRequest.parse(body);
  return squadView(
    squad.create(
      uid,
      b.dineoutRestaurantId,
      z.coerce.number().int().positive().max(8640000000000000).parse(b.slotId),
      occasions[b.occasion],
    ),
  );
});
export const squadGet = endpoint(({ id, uid }) => {
  const s = lookup(squad.squads, id);
  check(s.status === "forming" || s.members.includes(uid), "MEMBERS_ONLY", 403);
  return squadView(s);
});
export const joinSquad = endpoint(({ uid, id, body }) => {
  const s = lookup(squad.squads, id);
  if (z.object({ demo: z.boolean().optional() }).parse(body).demo) {
    check(s.host === uid, "HOST_ONLY", 403);
    const target = s.members.length < 6 ? 6 : 10;
    for (const p of people
      .filter((p) => p.verified && !s.members.includes(p.id))
      .slice(0, Math.max(0, target - s.members.length)))
      squad.join(s, p.id);
  } else squad.join(s, uid);
  return squadView(s);
});
function hostSquad(id: string, uid: string) {
  const s = lookup(squad.squads, id);
  check(s.host === uid, "HOST_ONLY", 403);
  return s;
}
export const bookSquad = endpoint(({ id, uid, body }) => {
  const s = hostSquad(id, uid);
  const b = z
    .object({ cancel: z.enum(["restaurant", "host"]).optional() })
    .parse(body);
  if (b.cancel) squad.cancel(s, b.cancel === "restaurant");
  else squad.book(s);
  return squadView(s);
});
export const arriveSquad = endpoint(({ id, uid, body }) => {
  const s = hostSquad(id, uid);
  squad.arrive(
    s,
    z.object({ userIds: z.array(z.string()).min(1) }).parse(body).userIds,
  );
  return squadView(s);
});
export const billSquad = endpoint(({ id, uid, body }) => {
  const s = hostSquad(id, uid);
  const b = SquadBillRequest.parse(body);
  const lines = b.lines.map((l) => ({
    ...l,
    owner: l.userId,
    amount: l.pricePaise,
  }));
  squad.bill(
    s,
    lines.reduce((a, l) => a + l.amount, 0),
    lines,
    b.splitMode === "equal" ? "equal" : "item",
  );
  return squadView(s);
});
export const payShare = endpoint(({ id, uid, body }) => {
  const s = lookup(squad.squads, id);
  const b = PayShareRequest.extend({ member: z.string().optional() }).parse(
    body,
  );
  check(payments.includes(b.paymentMethodId));
  squad.pay(s, uid, b.member ?? uid, b.walletPaise);
  return squadView(s);
});
