import { Order, check, events, minute, shared, uid } from "../core";
import { placeBag } from "../shelf/shelf";
function consolidate(orders: Order[]) {
  const totals = new Map<string, Map<string, number>>();
  for (const o of orders)
    for (const i of o.items) {
      const t = totals.get(i.restaurant) ?? new Map<string, number>();
      t.set(i.name, (t.get(i.name) ?? 0) + i.qty);
      totals.set(i.restaurant, t);
    }
  return [...totals].sort().map(([restaurant, items]) => ({
    restaurant,
    items: [...items].sort(),
  }));
}

export function createRun(point: string, due: number, orders: Order[]) {
  const tickets = consolidate(orders);
  const run = {
    id: uid(),
    point,
    due,
    orders,
    tickets,
    state: "offered",
    startedAt: null as number | null,
    droppedAt: null as number | null,
    index: 0,
    pay: 15000,
    duration: 0,
    hourly: 0,
    auto: false,
  };
  runs.set(run.id, run);
  return run;
}
export type Run = ReturnType<typeof createRun>;
export const runs = shared("runs", (): Map<string, Run> => new Map());
const finished = (r: Run) => r.state === "dropped" || r.state === "cancelled";
export function advance(r: Run, expected: string, ready = true, travel = 18) {
  check(r.state === expected && !finished(r), "ILLEGAL_TRANSITION", 409);
  check(Number.isInteger(travel) && travel > 0 && travel <= 180);
  if (r.state === "offered") {
    r.state = "accepted";
    r.startedAt = Date.now();
  } else if (r.state === "accepted") {
    r.state = "pickup";
    r.duration = 5;
  } else if (r.state === "pickup") {
    const restaurant = r.tickets[r.index++].restaurant;
    r.duration += ready ? 3 : 5;
    if (!ready) {
      r.orders = r.orders.filter((o) => {
        if (!o.items.some((i) => i.restaurant === restaurant)) return true;
        o.splitDelivery = true;
        o.waiting = false;
        o.placed = Date.now();
        o.point = undefined;
        return false;
      });
      // A split order can include items from later restaurants too.
      const visited = r.tickets.slice(0, r.index);
      const completed = new Set(visited.map((ticket) => ticket.restaurant));
      r.tickets = visited.concat(
        consolidate(r.orders).filter(
          (ticket) => !completed.has(ticket.restaurant),
        ),
      );
    }
    if (!r.orders.length) r.state = "cancelled";
    else if (r.index === r.tickets.length) r.state = "enroute";
  } else if (r.state === "enroute") {
    r.duration += travel;
    for (const o of r.orders) {
      placeBag(o.id, o.userId, r.point);
      o.waiting = false;
      if (
        Math.max(Date.now(), r.due + (r.duration - 30) * minute) >
        r.due + 20 * minute
      )
        events.push({
          userId: o.userId,
          ref: o.id,
          reason: "late_run",
        });
    }
    r.state = "dropped";
    r.droppedAt = Date.now();
  } else check(false, "ILLEGAL_TRANSITION");
  r.hourly = r.duration ? Math.round((r.pay * 60) / r.duration) : 0;
  return r;
}
export function simulate(r: Run) {
  check(!r.auto && !finished(r), "ILLEGAL_TRANSITION");
  r.auto = true;
  const remaining =
    1 +
    (r.state === "offered" ? 2 : r.state === "accepted" ? 1 : 0) +
    r.tickets.length -
    r.index;
  const timer = setInterval(() => {
    try {
      advance(r, r.state);
    } finally {
      if (finished(r)) {
        clearInterval(timer);
        r.auto = false;
      }
    }
  }, 20000 / remaining);
}
