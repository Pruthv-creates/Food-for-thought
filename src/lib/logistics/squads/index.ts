import {
  check,
  events,
  getGateway,
  minute,
  redeem,
  restaurants,
  shared,
  uid,
  user,
} from "../core";
export const deposit = 10000;
export function offPeak(slot: number) {
  const t = new Date(slot + 330 * minute);
  return (
    t.getUTCDay() % 6 !== 0 && t.getUTCHours() >= 15 && t.getUTCHours() < 18
  );
}
export function tier(n: number, slot: number) {
  return n < 4
    ? 0
    : (n >= 10 ? 20 : n >= 6 ? 15 : 10) + (offPeak(slot) ? 5 : 0);
}
export type Line = {
  name: string;
  amount: number;
  alcohol?: boolean;
  owner?: string;
};
export type Squad = {
  id: string;
  host: string;
  restaurant: string;
  slot: number;
  occasion: string;
  status: string;
  members: string[];
  arrived: string[];
  booking?: string;
  deposits: number;
  shares: { id: string; due: number; paid: boolean; refund: number }[];
  discount: number;
  alcoholPaise: number;
  billPaise?: number;
  mode?: string;
  requests: { from: string; amount: number }[];
  alternatives?: string[];
};
export const squads = shared("squads", () => new Map<string, Squad>());
export function create(
  host: string,
  restaurant: string,
  slot: number,
  occasion: string,
) {
  check(
    restaurants.includes(restaurant) &&
      Number.isSafeInteger(slot) &&
      slot > Date.now() &&
      ["Post-exam", "Birthday", "Society", "Other"].includes(occasion),
  );
  const s: Squad = {
    id: uid(),
    host,
    restaurant,
    slot,
    occasion,
    status: "forming",
    members: [host],
    arrived: [],
    deposits: 0,
    shares: [],
    discount: 0,
    alcoholPaise: 0,
    requests: [],
  };
  squads.set(s.id, s);
  return s;
}
export function join(s: Squad, id: string) {
  check(s.status === "forming" && !s.members.includes(id));
  user(id);
  s.members.push(id);
}
export function rate(s: Squad) {
  return tier(
    (s.arrived.length ? s.arrived : s.members).filter((id) => user(id).verified)
      .length,
    s.slot,
  );
}
export function book(s: Squad) {
  check(s.status === "forming");
  s.booking = getGateway().book(s.restaurant, s.slot);
  s.deposits = s.members.length * deposit;
  s.status = "booked";
}
export function arrive(s: Squad, ids: string[]) {
  check(
    s.status === "booked" &&
      Array.isArray(ids) &&
      ids.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => s.members.includes(id)),
  );
  // Keep booking order stable even when people check in out of order.
  s.arrived = s.members.filter((id) => ids.includes(id));
  s.status = "arrived";
}
export function bill(s: Squad, total: number, lines: Line[], mode: string) {
  check(
    s.status === "arrived" &&
      Array.isArray(lines) &&
      lines.length &&
      ["equal", "item"].includes(mode),
  );
  check(
    Number.isSafeInteger(total) &&
      lines.every(
        (l) =>
          Number.isSafeInteger(l.amount) &&
          l.amount > 0 &&
          (mode === "equal" || s.arrived.includes(l.owner!)),
      ) &&
      lines.reduce((a, l) => a + l.amount, 0) === total,
    "INVALID_BILL",
  );
  const pct = rate(s);
  const net = lines.map(
    (l) => l.amount - (l.alcohol ? 0 : Math.floor((l.amount * pct) / 100)),
  );
  const due = net.reduce((a, n) => a + n, 0);
  s.alcoholPaise = lines.reduce(
    (sum, l) => sum + (l.alcohol ? l.amount : 0),
    0,
  );
  s.billPaise = total;
  s.mode = mode;
  s.discount = total - due;
  s.shares = s.arrived.map((id, i) => {
    const cost =
      mode === "equal"
        ? Math.floor(due / s.arrived.length) +
          Number(i < due % s.arrived.length)
        : net.reduce((a, n, k) => a + (lines[k].owner === id ? n : 0), 0);
    return {
      id,
      due: Math.max(0, cost - deposit),
      refund: Math.max(0, deposit - cost),
      paid: cost <= deposit,
    };
  });
  for (const share of s.shares) {
    if (share.refund)
      events.push({
        userId: share.id,
        ref: s.id,
        reason: "unused_deposit",
        amountPaise: share.refund,
      });
  }
  s.status = s.shares.every((x) => x.paid) ? "settled" : "billed";
}
export function pay(s: Squad, actor: string, id: string, credit = 0) {
  const share = s.shares.find((x) => x.id === id);
  check(
    s.status === "billed" &&
      share &&
      !share.paid &&
      (actor === id || actor === s.host),
    "INVALID_PAYMENT",
  );
  redeem(credit, share.due);
  if (actor !== id) s.requests.push({ from: id, amount: share.due });
  share.paid = true;
  if (s.shares.every((x) => x.paid)) s.status = "settled";
}
export function cancel(s: Squad, restaurant = false) {
  check(s.status === "booked");
  if (restaurant || s.slot - Date.now() > 120 * minute) {
    for (const id of s.members)
      events.push({
        userId: id,
        ref: s.id,
        reason: "deposit_refund",
        amountPaise: deposit,
      });
    s.deposits = 0;
  }
  if (restaurant)
    s.alternatives = restaurants.filter((r) => r !== s.restaurant).slice(0, 3);
  s.status = "cancelled";
}
export function settlement(s: Squad) {
  const captured = s.booking ? s.members.length * deposit : 0;
  const noShows = s.arrived.length
    ? (s.members.length - s.arrived.length) * deposit
    : 0;
  const unused = s.shares.reduce((sum, x) => sum + x.refund, 0);
  const applied = s.shares.length ? s.arrived.length * deposit - unused : 0;
  const refunded = s.status === "cancelled" ? captured - s.deposits : unused;
  const retained = s.status === "cancelled" ? s.deposits : noShows;
  const paid = s.shares.reduce((sum, x) => sum + (x.paid ? x.due : 0), 0);
  const remaining = s.shares.reduce((sum, x) => sum + (x.paid ? 0 : x.due), 0);
  return { captured, applied, refunded, retained, paid, remaining };
}

export const present = (s: Squad) => ({
  settlement: settlement(s),
  ...s,
  rate: rate(s),
  peakBonus: offPeak(s.slot) ? 5 : 0,
});
