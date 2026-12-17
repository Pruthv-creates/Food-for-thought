import { points } from "@/lib/logistics/demo";
import { day, minute, shared, Order, Problem, check, lookup } from "../core";
import { createRun } from "../riders";
export const minimum = 8,
  cap = 20;
type Window = {
  id: string;
  point: string;
  due: number;
  cutoff: number;
  status: string;
  orders: Order[];
  runId?: string;
};
export const windows = shared("windows", () => new Map<string, Window>());
export function schedule(
  date = day(),
  examMode = process.env.EXAM_MODE === "1",
) {
  return points.flatMap((p) =>
    (examMode ? [13, 17, 23] : [13, 17]).map((hour) => {
      const due = Date.parse(date + "T" + hour + ":00:00+05:30"),
        id = p.id + "-" + due;
      if (!windows.has(id))
        windows.set(id, {
          id,
          point: p.id,
          due,
          cutoff: due - 45 * minute,
          status: "open",
          orders: [],
        });
      return lookup(windows, id);
    }),
  );
}
export function validateWindow(
  id: string,
  items: Order["items"],
  now = Date.now(),
) {
  const w = lookup(windows, id);
  if (now >= w.cutoff) {
    const next = [
      ...schedule(day(now)),
      ...schedule(day(now + 1440 * minute)),
    ].find((x) => x.point === w.point && x.cutoff > now && x.status === "open");
    throw new Problem("CUTOFF_PASSED", 409, {
      nextWindowId: next?.id ?? null,
    });
  }
  check(w.status === "open", "WINDOW_CLOSED");
  for (const item of items)
    check(
      w.orders.filter((o) =>
        o.items.some((i) => i.restaurant === item.restaurant),
      ).length < cap,
      "RESTAURANT_FULL",
    );
  return w;
}
export function joinWindow(id: string, o: Order, now = Date.now()) {
  const w = validateWindow(id, o.items, now);
  o.windowId = id;
  o.waiting = true;
  o.point = w.point;
  w.orders.push(o);
}
export function closeWindow(id: string) {
  const w = lookup(windows, id);
  check(w.status === "open", "WINDOW_CLOSED", 409);
  if (w.orders.length < minimum) {
    w.status = "cancelled";
    for (const o of w.orders) {
      o.waived = true;
      o.total = Math.max(0, o.total - 500);
      o.waiting = false;
      o.placed = Date.now();
      o.point = undefined;
    }
  } else {
    w.status = "closed";
    w.runId = createRun(w.point, w.due, [...w.orders]).id;
  }
  return w;
}
export function sweep() {
  for (const w of windows.values())
    if (w.status === "open" && w.cutoff <= Date.now()) closeWindow(w.id);
}
