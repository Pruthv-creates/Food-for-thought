import {
  alias,
  check,
  getGateway,
  itemsFor,
  minute,
  Problem,
  shared,
  sum,
  uid,
  user,
} from "../core";
import { placeBag } from "../shelf/shelf";
import { Item } from "@/lib/logistics/demo";
export const tiers = [
  [100000, 10],
  [50000, 5],
];
export const tier = (amount: number) =>
  tiers.find(([threshold]) => amount >= threshold)?.[1] ?? 0;
type Member = { id: string; items: Item[]; captured: number };
export type Pool = {
  id: string;
  host: string;
  point: string;
  restaurant: string;
  expires: number;
  members: Member[];
  status: string;
  orderId?: string;
};
export const pools = shared("pools", () => new Map<string, Pool>());
const starts = shared("starts", () => new Map<string, number[]>());
export function openPool(
  host: string,
  restaurant: string,
  qty: number[],
  now = Date.now(),
) {
  const recent = (starts.get(host) ?? []).filter((t) => t > now - 60 * minute);
  if (recent.length >= 3)
    throw new Problem("RATE_LIMIT", 429, {
      retryAfter: Math.ceil((recent[0] + 60 * minute - now) / 1000),
    });
  const p: Pool = {
    id: uid(),
    host,
    restaurant,
    point: user(host).block.toLowerCase(),
    expires: now + 15 * minute,
    members: [],
    status: "open",
  };
  join(p, host, qty);
  pools.set(p.id, p);
  starts.set(host, [...recent, now]);
  return p;
}
export function join(p: Pool, id: string, qty: number[], fail = false) {
  check(p.status === "open" && Date.now() < p.expires, "POOL_CLOSED");
  check(p.point === user(id).block.toLowerCase(), "OTHER_HOSTEL", 403);
  check(!p.members.some((m) => m.id === id), "ALREADY_JOINED");
  const items = itemsFor(p.restaurant, qty);
  check(!fail, "PAYMENT_FAILED", 402);
  p.members.push({ id, items, captured: sum(items) });
}
export function leave(p: Pool, id: string) {
  check(p.status === "open" && p.members.some((m) => m.id === id));
  p.members = p.members.filter((m) => m.id !== id);
  if (!p.members.length) p.status = "cancelled";
  else if (p.host === id) p.host = p.members[0].id;
}
export function quote(p: Pool) {
  const eligible = p.members.reduce(
      (a, m) => a + (user(m.id).verified ? m.captured : 0),
      0,
    ),
    rate = p.members.length > 1 ? tier(eligible) : 0;
  const shares = p.members.map((m, i) => {
    const fee =
      Math.floor(1758 / p.members.length) + Number(i < 1758 % p.members.length);
    const discount = user(m.id).verified
      ? Math.floor((m.captured * rate) / 100)
      : 0;
    return {
      alias: alias(m.id),
      fee,
      total: m.captured + fee - discount,
      savings: 1758 - fee + discount,
    };
  });
  return {
    eligible,
    rate,
    shares,
    total: shares.reduce((a, s) => a + s.total, 0),
  };
}
export function close(p: Pool, solo?: "order" | "cancel") {
  check(p.status === "open" || p.status === "solo_offer", "POOL_CLOSED");
  if (solo)
    check(
      p.members.length === 1 && p.status === "solo_offer",
      "INVALID_SOLO_CHOICE",
    );
  if (p.members.length === 1) {
    if (!solo) {
      p.status = "solo_offer";
      return;
    }
    if (solo === "cancel") {
      p.status = "cancelled";
      return;
    }
    check(solo === "order");
  }
  const items = p.members.flatMap((m) =>
    m.items.map((i) => ({ ...i, alias: alias(m.id) })),
  );
  const order = getGateway().placeOrder({
    userId: p.host,
    items,
    total: quote(p).total,
    point: p.point,
  });
  p.orderId = order.id;
  p.status = "ordered";
  for (const m of p.members) placeBag(order.id, m.id, p.point);
}
export function view(p: Pool, id: string) {
  check(p.point === user(id).block.toLowerCase(), "OTHER_HOSTEL", 403);
  return {
    id: p.id,
    restaurant: p.restaurant,
    expires: p.expires,
    status: p.status,
    point: p.point,
    host: p.host === id,
    items: p.members.find((m) => m.id === id)?.items,
    ...quote(p),
  };
}
