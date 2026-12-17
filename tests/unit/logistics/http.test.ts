// @vitest-environment node
import { test, expect, vi, afterEach } from "vitest";
import {
  CheckoutResponse,
  CollectResult,
  CloseWindowResult,
  DropWindow,
  Pool,
  Squad,
  RiderRun,
} from "@/contracts/logistics";
import * as api from "@/lib/logistics/ordering";
import * as groups from "@/lib/logistics/groups";
import { fixtureCart, fixtureTracking } from "@/lib/logistics/fixtures";
import { minute } from "@/lib/logistics/core";

async function call(
  handler: typeof api.checkoutPost,
  path: string,
  body?: object,
  persona = "riya",
) {
  const request = new Request("http://localhost/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "x-persona": persona },
    body: JSON.stringify(body),
  });
  const response = await handler(request, {});
  return response.json();
}
afterEach(() => {
  vi.useRealTimers();
});
test("T12 • team checkout receipt is stable across retries and belongs to Riya", async () => {
  const cart = await fixtureCart("riya", null);
  const input = {
    deliverTo: "drop_point",
    dropPointId: "b",
    paymentMethodId: "UPI",
    confirmToken: cart.confirmToken,
  };
  const place = () => call(api.checkoutPost, "checkout", input);
  const receipt = CheckoutResponse.parse((await place()).data);
  expect(receipt.order.isDemo).toBe(true);
  expect(receipt.order.totalPaise).toBe(cart.bill.total);
  expect((await place()).data).toEqual(receipt);
  const otp = receipt.shelfBag?.otp;
  const path = "drop-points/b/collect";
  expect(
    (await call(api.collectPost, path, { otp }, "meera")).data.result,
  ).toBe("not_yours");
  const collected = CollectResult.parse(
    (await call(api.collectPost, path, { otp })).data,
  );
  expect(collected.result).toBe("collected");
  expect((await fixtureTracking("riya", receipt.order.id)).state).toBe(
    "Collected",
  );
  expect((await place()).data).toEqual(receipt);
});
test("T15 and T16 • cutoff suggests a later window, five students get a waiver", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-06-03T12:15:00+05:30"));
  const [lunch, dinner] = DropWindow.array().parse(
    (await call(api.windowsGet, "windows")).data,
  );
  const cart = await fixtureCart("meera", dinner.id);
  const join = (id: string, cartConfirmToken: string) =>
    call(
      api.joinPost,
      "windows/" + id + "/orders",
      { cartConfirmToken },
      "meera",
    );
  const error = (await join(lunch.id, cart.confirmToken)).error;
  expect(error).toMatchObject({
    code: "CUTOFF_PASSED",
    details: { nextWindowId: dinner.id },
  });
  const first = CheckoutResponse.parse(
    (await join(dinner.id, cart.confirmToken)).data,
  );
  expect(first.shelfBag).toBeNull();
  for (let i = 0; i < 4; i++) {
    const c = await fixtureCart("meera", dinner.id, {
      qty: [1, 0, 0],
      coupon: "",
    });
    await join(dinner.id, c.confirmToken);
  }
  const path = "windows/" + dinner.id + "/close";
  expect((await call(api.closePost, path, {})).error.code).toBe("UNAUTHORIZED");
  const result = CloseWindowResult.parse(
    (await call(api.closePost, path, {}, "ops")).data,
  );
  expect(result.outcome).toBe("cancelled_below_minimum");
  expect(result.window.ordersJoined).toBe(5);
  expect(await fixtureTracking("meera", first.order.id)).toMatchObject({
    waived: true,
    total: cart.bill.total - 500,
  });
});
test("T18 • expired solo pool gives the host a free cancellation", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const p = Pool.parse(
    (
      await call(groups.openPool, "pools", {
        restaurantId: "The Bowl Co.",
        items: [{ itemId: "Masala fries", quantity: 1 }],
      })
    ).data,
  );
  expect(p.members[0].items[0].name).toBe("Masala fries");
  vi.advanceTimersByTime(15 * minute);
  const url = "pools/" + p.id;
  expect((await call(groups.poolGet, url)).data.status).toBe("solo_offer");
  expect(
    (await call(groups.closePool, url + "/close", { solo: "cancel" })).data
      .status,
  ).toBe("cancelled");
});
test("squad responses match the team schema", async () => {
  const data = {
    dineoutRestaurantId: "Social",
    slotId: String(Date.now() + 86400000),
    occasion: "post_exam",
  };
  const squad = Squad.parse(
    (await call(groups.createSquad, "squads", data)).data,
  );
  expect(squad.members[0].isStudent).toBe(true);
  expect(squad.occasion).toBe("post_exam");
});
test("close response includes tickets and a typed rider run", async () => {
  const { data } = await call(api.windowsGet, "windows?date=2099-12-14");
  const response = await call(
    api.closePost,
    "windows/" + data[0].id + "/close",
    { demoBatch: true },
    "ops",
  );
  const closed = CloseWindowResult.parse(response.data);
  expect(closed.tickets).toHaveLength(2);
  const board = await call(api.runsGet, "rider-runs", undefined, "ops");
  const run = RiderRun.parse(board.data.runs[0]);
  expect(run.id).toBe(closed.riderRunId);
  expect(run.ordersCount).toBe(12);
});

test("A student's window order follows the rider through collection", async () => {
  const {
    data: [w],
  } = await call(api.windowsGet, "windows?date=2099-12-16");
  const path = "windows/" + w.id;
  const cart = await fixtureCart("kabir", w.id, { qty: [1, 1, 1], coupon: "" });
  const placed = CheckoutResponse.parse(
    (
      await call(
        api.joinPost,
        path + "/orders",
        { cartConfirmToken: cart.confirmToken },
        "kabir",
      )
    ).data,
  );
  const tracking = () => fixtureTracking("kabir", placed.order.id);
  expect(await tracking()).toMatchObject({
    state: "Placed",
    scheduledAt: w.due,
  });
  const { data: closed } = await call(
    api.closePost,
    path + "/close",
    { demoBatch: true },
    "ops",
  );
  expect(closed.window.ordersJoined).toBe(12);
  const advance = (body: object) =>
    call(
      api.advancePost,
      "rider-runs/" + closed.riderRunId + "/advance",
      body,
      "ops",
    );
  await advance({ expected: "offered" });
  expect(await tracking()).toMatchObject({
    state: "Preparing",
    rider: "Kiran",
  });
  await advance({ expected: "accepted" });
  await advance({ expected: "pickup", index: 0 });
  const duplicate = await advance({ expected: "pickup", index: 0 });
  expect(duplicate.error.details.reason).toBe("STALE_RUN");
  await advance({ expected: "pickup", index: 1 });
  expect((await call(api.windowGet, path)).data.status).toBe("dispatched");
  expect((await tracking()).state).toBe("Picked up");
  await advance({ expected: "enroute" });
  expect((await call(api.windowGet, path)).data.status).toBe("delivered");
  const order = await tracking();
  expect(order.state).toBe("On shelf");
  expect(order.bag?.otp).toMatch(/^\d{4}$/);
  const shelf = "drop-points/" + w.point;
  const { data: other } = await call(
    api.shelfGet,
    shelf + "/shelf",
    undefined,
    "meera",
  );
  expect(other.bags.every((b: { otp: string | null }) => b.otp === null)).toBe(
    true,
  );
  await call(
    api.collectPost,
    shelf + "/collect",
    { otp: order.bag?.otp },
    "kabir",
  );
  expect((await tracking()).state).toBe("Collected");
});

test("invites allow forming squads, but only members can open a booked squad", async () => {
  const slotId = String(Date.parse("2099-12-16T19:00:00+05:30"));
  const { data: s } = await call(groups.createSquad, "squads", {
    dineoutRestaurantId: "Social",
    occasion: "birthday",
    slotId,
  });
  const path = "squads/" + s.id;
  expect(
    (await call(groups.squadGet, path, undefined, "meera")).data.status,
  ).toBe("forming");
  await call(groups.joinSquad, path + "/join", {}, "meera");
  await call(groups.bookSquad, path + "/book", {});
  expect(
    (await call(groups.squadGet, path, undefined, "meera")).data.status,
  ).toBe("booked");
  expect(
    (await call(groups.squadGet, path, undefined, "kabir")).error.details
      .reason,
  ).toBe("MEMBERS_ONLY");
});
