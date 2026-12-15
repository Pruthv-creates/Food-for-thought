// @vitest-environment node
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiErr, apiOk } from "@/contracts/common";
import { Cart, Menu, Order, OrderTrack, Restaurant, SwiggyStatus } from "@/contracts/swiggy";
import * as status from "@/app/api/swiggy/status/route";
import * as restaurants from "@/app/api/swiggy/restaurants/route";
import * as menu from "@/app/api/swiggy/restaurants/[id]/menu/route";
import * as menuSearch from "@/app/api/swiggy/menu-search/route";
import * as cart from "@/app/api/swiggy/cart/route";
import * as orders from "@/app/api/swiggy/orders/route";
import * as track from "@/app/api/swiggy/orders/[id]/track/route";
import * as slots from "@/app/api/swiggy/dineout/restaurants/[id]/slots/route";

type Ctx = { params: Promise<Record<string, string>> };
const noCtx = { params: Promise.resolve({}) } as Ctx;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as Ctx;

async function call(
  handler: (req: Request, ctx: never) => Response | Promise<Response>,
  path: string,
  { method = "GET", body, persona = "kabir", context = noCtx }: { method?: string; body?: unknown; persona?: string; context?: Ctx } = {},
) {
  const res = await handler(
    new Request(`http://localhost/api/swiggy/${path}`, {
      method,
      headers: { "x-persona": persona, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    context as never,
  );
  return { status: res.status, json: await res.json() };
}

describe("/api/swiggy/* (mock mode)", () => {
  it("GET status reports mock mode", async () => {
    const { json } = await call(status.GET, "status");
    expect(apiOk(SwiggyStatus).parse(json).data).toEqual({ mode: "mock", connected: true, lastError: null, tools: {} });
  });

  it("GET restaurants?query=biryani returns fixtures (acceptance curl)", async () => {
    const { status: code, json } = await call(restaurants.GET, "restaurants?query=biryani&lat=19.06&lng=72.83");
    expect(code).toBe(200);
    const list = apiOk(z.array(Restaurant)).parse(json).data;
    expect(list[0].name).toBe("Nawabi Handi Biryani");
  });

  it("defaults lat/lng to campus, validates them, and returns [] for no matches", async () => {
    expect(apiOk(z.array(Restaurant)).parse((await call(restaurants.GET, "restaurants")).json).data).toHaveLength(14);
    expect((await call(restaurants.GET, "restaurants?query=pasta%20al%20forno%20xyz")).json.data).toEqual([]);
    const bad = await call(restaurants.GET, "restaurants?lat=500");
    expect([bad.status, ApiErr.parse(bad.json).error.code]).toEqual([400, "BAD_REQUEST"]);
    expect((await call(menuSearch.GET, "menu-search")).status).toBe(400); // query required
  });

  it("GET menu 404s with NOT_FOUND for an unknown restaurant", async () => {
    const okRes = await call(menu.GET, "restaurants/r_nawabi/menu", { context: ctx("r_nawabi") });
    expect(apiOk(Menu).parse(okRes.json).data.restaurant.id).toBe("r_nawabi");
    const missing = await call(menu.GET, "restaurants/r_missing/menu", { context: ctx("r_missing") });
    expect([missing.status, ApiErr.parse(missing.json).error.code]).toEqual([404, "NOT_FOUND"]);
  });

  it("cart → order → track over HTTP, with confirm token checks", async () => {
    const persona = "kabir";
    await call(cart.DELETE, "cart", { method: "DELETE", persona });
    const neg = await call(cart.POST, "cart", { method: "POST", persona, body: { items: [{ itemId: "r_nawabi_i01", restaurantId: "r_nawabi", quantity: -1 }] } });
    expect(neg.status).toBe(400);

    const added = apiOk(Cart).parse(
      (await call(cart.POST, "cart", { method: "POST", persona, body: { items: [{ itemId: "r_nawabi_i01", restaurantId: "r_nawabi", quantity: 2 }] } })).json,
    ).data;
    expect(added.itemTotalPaise).toBe(45800);

    const bad = await call(orders.POST, "orders", { method: "POST", persona, body: { confirmToken: "ct_wrong_token", paymentMethodId: "upi" } });
    expect([bad.status, ApiErr.parse(bad.json).error.code]).toEqual([409, "CONFIRM_TOKEN_INVALID"]);
    expect((await call(orders.POST, "orders", { method: "POST", persona, body: { paymentMethodId: "upi" } })).status).toBe(400);

    const placed = await call(orders.POST, "orders", { method: "POST", persona, body: { confirmToken: added.confirmToken, paymentMethodId: "upi" } });
    expect(placed.status).toBe(201);
    const order = apiOk(Order).parse(placed.json).data;
    expect(order.isDemo).toBe(true);

    const t = await call(track.GET, `orders/${order.id}/track`, { persona, context: ctx(order.id) });
    expect(apiOk(OrderTrack).parse(t.json).data.status).toBe("PLACED");
    const other = await call(track.GET, `orders/${order.id}/track`, { persona: "riya", context: ctx(order.id) });
    expect(other.status).toBe(404);

    const history = apiOk(z.array(Order)).parse((await call(orders.GET, "orders?limit=5", { persona })).json).data;
    expect(history[0].id).toBe(order.id);
    expect(history).toHaveLength(5);
  });

  it("validates Dineout slot queries", async () => {
    expect((await call(slots.GET, "dineout/restaurants/d_grill_gully/slots?date=tomorrow&guests=4", { context: ctx("d_grill_gully") })).status).toBe(400);
  });
});
