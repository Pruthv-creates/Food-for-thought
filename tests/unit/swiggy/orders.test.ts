// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createMockState } from "@/lib/swiggy/mock/MockGateway";
import { apiError, mock, T0 } from "./helpers";

const DOSA = { itemId: "r_udupi_tiffins_i04", restaurantId: "r_udupi_tiffins", quantity: 2 };
const MIN = 60_000;

describe("MockGateway orders", () => {
  it("requires the current cart's confirm token", async () => {
    const { gw, clock } = mock();
    const first = (await gw.updateCart([DOSA])).confirmToken!;
    expect(first).toMatch(/^ct_/);
    expect((await apiError(gw.placeOrder({ confirmToken: "made-up-token", paymentMethodId: "upi" }))).code).toBe("CONFIRM_TOKEN_INVALID");

    const second = (await gw.updateCart([{ ...DOSA, quantity: 3 }])).confirmToken!;
    expect(second).not.toBe(first);
    const stale = await apiError(gw.placeOrder({ confirmToken: first, paymentMethodId: "upi" }));
    expect([stale.code, stale.status]).toEqual(["CONFIRM_TOKEN_INVALID", 409]);

    clock.now += 16 * MIN; // tokens expire after 15 minutes
    expect((await apiError(gw.placeOrder({ confirmToken: second, paymentMethodId: "upi" }))).code).toBe("CONFIRM_TOKEN_INVALID");
    const fresh = (await gw.getCart()).confirmToken!;
    expect(fresh).not.toBe(second);
    expect((await gw.placeOrder({ confirmToken: fresh, paymentMethodId: "upi" })).isDemo).toBe(true);
  });

  it("does not accept another persona's token", async () => {
    const state = createMockState();
    const riya = mock("riya", state).gw;
    const kabir = mock("kabir", state).gw;
    const token = (await riya.updateCart([DOSA])).confirmToken!;
    await kabir.updateCart([DOSA]);
    expect((await apiError(kabir.placeOrder({ confirmToken: token, paymentMethodId: "upi" }))).code).toBe("CONFIRM_TOKEN_INVALID");
  });

  it("places a demo order once, empties the cart, and returns the same order on retry", async () => {
    const { gw } = mock();
    const cart = await gw.updateCart([DOSA]);
    const req = { confirmToken: cart.confirmToken!, paymentMethodId: "upi" };
    const order = await gw.placeOrder(req);
    expect(order).toMatchObject({ isDemo: true, status: "PLACED", totalPaise: cart.totalPaise, restaurantIds: ["r_udupi_tiffins"], riderName: null });
    expect(order.id).toMatch(/^demo_/);
    expect(order.items).toEqual(cart.items);
    expect((await gw.getCart()).items).toEqual([]);
    expect(await gw.placeOrder(req)).toEqual(order);
    expect((await gw.listOrders({ limit: 50 })).filter((o) => o.id === order.id)).toHaveLength(1);
  });

  it("rejects empty carts and unavailable payment methods", async () => {
    const { gw } = mock();
    expect((await apiError(gw.placeOrder({ confirmToken: "ct_abcdefgh", paymentMethodId: "upi" }))).message).toMatch(/empty/);
    const token = (await gw.updateCart([DOSA])).confirmToken!;
    expect((await apiError(gw.placeOrder({ confirmToken: token, paymentMethodId: "swiggy_money" }))).code).toBe("BAD_REQUEST");
  });

  it("tracks PLACED → PREPARING → PICKED_UP → ARRIVING → DELIVERED by minutes since placement", async () => {
    const { gw, clock } = mock();
    const token = (await gw.updateCart([DOSA])).confirmToken!;
    const order = await gw.placeOrder({ confirmToken: token, paymentMethodId: "cod" });

    const seen: string[] = [];
    let last = await gw.trackOrder(order.id);
    expect(last.steps.map((s) => s.status)).toEqual(["PLACED", "PREPARING", "PICKED_UP", "ARRIVING", "DELIVERED"]);
    expect(last.steps.filter((s) => s.at)).toHaveLength(1);
    for (let m = 0; m <= 60; m++) {
      clock.now = T0 + m * MIN;
      last = await gw.trackOrder(order.id);
      if (seen.at(-1) !== last.status) seen.push(last.status);
    }
    expect(seen).toEqual(["PLACED", "PREPARING", "PICKED_UP", "ARRIVING", "DELIVERED"]);
    expect(last.etaMinutes).toBe(0);
    expect(last.steps.every((s) => s.at !== null)).toBe(true);
    expect((await gw.getOrder(order.id)).riderName).toBeTruthy();
  });

  it("hides other personas' orders and 404s unknown ids", async () => {
    const state = createMockState();
    const riya = mock("riya", state).gw;
    const token = (await riya.updateCart([DOSA])).confirmToken!;
    const order = await riya.placeOrder({ confirmToken: token, paymentMethodId: "upi" });
    expect((await apiError(mock("meera", state).gw.getOrder(order.id))).status).toBe(404);
    expect((await apiError(riya.trackOrder("demo_missing"))).code).toBe("NOT_FOUND");
  });

  it("lists seeded history newest first, dated relative to today", async () => {
    const { gw } = mock("meera");
    const orders = await gw.listOrders({ limit: 50 });
    expect(orders.length).toBe(12);
    expect(orders.every((o) => o.status === "DELIVERED" && Date.parse(o.placedAt) < T0)).toBe(true);
    const times = orders.map((o) => Date.parse(o.placedAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(Date.parse(orders.at(-1)!.placedAt)).toBeGreaterThan(T0 - 70 * 24 * 60 * MIN);
    expect((await gw.listOrders({ limit: 3 })).length).toBe(3);
    expect(await mock("ops").gw.listOrders({ limit: 10 })).toEqual([]);
  });
});
