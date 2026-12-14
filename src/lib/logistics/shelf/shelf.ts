import { randomInt } from "node:crypto";
import { points } from "@/lib/logistics/demo";
import { check, day, minute, shared, uid } from "../core";
export type Bag = {
  id: string;
  orderRef: string;
  userId: string;
  point: string;
  otp: string;
  placed: number;
  slot: number;
  status: string;
  collectedAt?: number;
};
const bags = shared("bags", () => new Map<string, Bag>());
export function point(id: string) {
  const p = points.find((p) => p.id === id);
  check(p, "UNKNOWN_DROP_POINT", 404);
  return p;
}
export function listShelf(id: string, now = Date.now()) {
  point(id);
  const list = [...bags.values()].filter((b) => b.point === id);
  for (const b of list)
    if (b.status === "waiting" && now >= b.placed + 45 * minute)
      b.status = "expired";
  return list;
}
export function placeBag(ref: string, id: string, p: string, now = Date.now()) {
  const list = listShelf(p, now),
    existing = list.find((b) => b.orderRef === ref && b.userId === id);
  if (existing) return existing;
  const used = new Set(
    list
      .filter((b) => day(b.placed) === day(now) || b.status === "waiting")
      .map((b) => b.otp),
  );
  check(used.size < 10000, "SHELF_FULL");
  let otp = "";
  do {
    otp = String(randomInt(10000)).padStart(4, "0");
  } while (used.has(otp));
  const bag = {
    id: uid(),
    orderRef: ref,
    userId: id,
    point: p,
    otp,
    placed: now,
    slot: list.length + 1,
    status: "waiting",
  };
  bags.set(bag.id, bag);
  return bag;
}
