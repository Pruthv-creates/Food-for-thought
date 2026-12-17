// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema, McpError } from "@modelcontextprotocol/sdk/types.js";
import * as callback from "@/app/api/auth/swiggy/callback/route";
import * as login from "@/app/api/auth/swiggy/login/route";
import * as status from "@/app/api/swiggy/status/route";
import { callTool, readToolData, setFakeServers } from "@/lib/swiggy/mcp/client";
import * as map from "@/lib/swiggy/mcp/mappers";
import { McpGateway, resetLiveState } from "@/lib/swiggy/mcp/McpGateway";
import { swiggyFetch } from "@/lib/swiggy/mcp/oauth";
import recordedCart from "../../../fixtures/swiggy/recorded/get_food_cart.json";
import recordedInstamart from "../../../fixtures/swiggy/recorded/instamart_get_cart.json";
import recordedMenu from "../../../fixtures/swiggy/recorded/search_menu.json";
import recordedRestaurants from "../../../fixtures/swiggy/recorded/search_restaurants.json";
import recordedSlots from "../../../fixtures/swiggy/recorded/get_available_slots.json";
import { apiError } from "./helpers";

type Args = Record<string, unknown>;
type Line = { menu_item_id: string; quantity: number; variants?: unknown; variantsV2?: unknown };

/** A small Swiggy: one restaurant with two dishes, a cart and an address book. Answers follow the documented schemas. */
function fakeSwiggy() {
  const calls: { name: string; args: Args }[] = [];
  const cart = { restaurantId: "", lines: new Map<string, number>(), extraFee: 0 };
  const menu: Record<string, { name: string; price: number; variations?: unknown }> = {
    "11": { name: "Veg Thali", price: 120 },
    "12": { name: "Masala Dosa", price: 80, variations: [{ id: "v1", groupId: "g1", price: 80 }, { id: "v2", groupId: "g1", price: 110, default: 1 }] },
  };
  const tag = { value: "College gate" };
  const handlers: Record<string, (a: Args) => unknown> = {
    get_addresses: () => ({ addresses: [{ id: "home", addressLine: "Some street" }, { id: "gate", addressLine: "Road", addressTag: tag.value }], pagination: { hasMore: false }, resolution: { defaultAddressId: "home" } }),
    search_menu: (a) => ({ items: Object.entries(menu).filter(([, d]) => d.name.includes(String(a.query))).map(([id, d]) => ({ menu_item_id: id, restaurant_id: "77", isVeg: true, inStock: 1, ...d })) }),
    get_food_cart: () => {
      const items = [...cart.lines].map(([id, quantity]) => ({ menu_item_id: id, name: menu[id].name, quantity, total: menu[id].price * quantity, subtotal: 0, final_price: 0 }));
      const item_total = items.reduce((s, i) => s + i.total, 0);
      return { addressId: "gate", data: { restaurant: { id: cart.restaurantId }, items, pricing: { item_total, delivery_charge: 30, taxes_and_charges: 12.5, to_pay: item_total + 42.5 + cart.extraFee }, offers: { coupon_applied: "BEST50", coupon_discount: 0 } } };
    },
    update_food_cart: (a) => {
      cart.restaurantId = String(a.restaurantId);
      for (const l of a.cartItems as Line[]) cart.lines.set(l.menu_item_id, l.quantity);
      return { statusCode: 0 };
    },
    flush_food_cart: () => (cart.lines.clear(), { success: true }),
    get_payment_options: () => ({ allMethods: [{ id: "com.phonepe.app", displayName: "PhonePe", kind: "intent" }, { id: "Cash", displayName: "Cash on delivery" }] }),
    place_food_order: () => ({ orderId: "900", status: "CONFIRMED", totalAmount: 162.5 }),
    book_table: () => ({ orderId: "D1", status: "CONFIRMED" }),
  };
  setFakeServers(async () => {
    const server = new Server({ name: "fake", version: "1" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: Object.keys(handlers).map((name) => ({ name, inputSchema: { type: "object" as const } })) }));
    server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      calls.push({ name: params.name, args: params.arguments ?? {} });
      const data = handlers[params.name](params.arguments ?? {});
      if (data instanceof Error) throw data;
      return { content: [{ type: "text" as const, text: "ok" }], ...(data as { isError?: boolean }).isError ? (data as object) : { structuredContent: data as Args } };
    });
    const [ours, theirs] = InMemoryTransport.createLinkedPair();
    await server.connect(theirs);
    return ours;
  });
  return { calls, cart, handlers, tag, count: (name: string) => calls.filter((c) => c.name === name).length };
}

beforeEach(() => {
  resetLiveState();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  setFakeServers(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const at = { lat: 19.06, lng: 72.83 };
async function thaliCart(gw: McpGateway, quantity = 1) {
  await gw.searchMenu({ query: "Thali", ...at });
  return gw.updateCart([{ itemId: "11", restaurantId: "77", quantity }]);
}

describe("real-money guard", () => {
  it.each(["false", "", "TRUE", "1"])("ALLOW_REAL_ORDERS=%s gives a demo order and never calls Swiggy", async (value) => {
    vi.stubEnv("ALLOW_REAL_ORDERS", value);
    const s = fakeSwiggy();
    const gw = new McpGateway("riya");
    const cart = await thaliCart(gw);
    const before = s.calls.length;
    const order = await gw.placeOrder({ confirmToken: cart.confirmToken!, paymentMethodId: "Cash" });
    expect(order).toMatchObject({ isDemo: true, totalPaise: cart.totalPaise, status: "PLACED" });
    expect((await gw.placeOrder({ confirmToken: cart.confirmToken!, paymentMethodId: "Cash" })).id).toBe(order.id);
    expect((await gw.trackOrder(order.id)).status).toBe("PLACED");
    expect(s.calls.length).toBe(before);
  });

  it("dineout bookings are demo bookings too", async () => {
    vi.stubEnv("ALLOW_REAL_ORDERS", "false");
    const s = fakeSwiggy();
    const slotId = `5__9__5-1__${Math.floor(Date.now() / 1000) + 3600}`;
    expect(await new McpGateway("riya").dineoutBook({ restaurantId: "5", slotId, guests: 2 })).toMatchObject({ isDemo: true, status: "CONFIRMED" });
    expect(s.calls).toHaveLength(0);
  });

  it("refuses an unknown token, another persona's token and a token from before a change", async () => {
    vi.stubEnv("ALLOW_REAL_ORDERS", "true");
    const s = fakeSwiggy();
    const gw = new McpGateway("riya");
    const old = await thaliCart(gw);
    const now = await gw.updateCart([{ itemId: "11", restaurantId: "77", quantity: 2 }]);
    for (const [who, token] of [[gw, "ct_made_up_token"], [gw, old.confirmToken!], [new McpGateway("kabir"), now.confirmToken!]] as const)
      expect((await apiError(who.placeOrder({ confirmToken: token, paymentMethodId: "Cash" }))).code).toBe("CONFIRM_TOKEN_INVALID");
    expect(s.count("place_food_order")).toBe(0);
  });
});

describe("real orders (ALLOW_REAL_ORDERS=true)", () => {
  beforeEach(() => vi.stubEnv("ALLOW_REAL_ORDERS", "true"));
  const pay = { paymentMethodId: "Cash" };

  it("a double tap places one order, in cash, to the college gate", async () => {
    const s = fakeSwiggy();
    const gw = new McpGateway("riya");
    const { confirmToken } = await thaliCart(gw);
    const req = { confirmToken: confirmToken!, ...pay };
    const [a, b] = await Promise.all([gw.placeOrder(req), gw.placeOrder(req)]);
    expect(a).toMatchObject({ id: "900", isDemo: false });
    expect(b.id).toBe("900");
    expect(s.calls.filter((c) => c.name === "place_food_order").map((c) => c.args)).toEqual([{ addressId: "gate", paymentMethod: "Cash" }]);
  });

  it("is never sent twice when the answer is lost", async () => {
    const s = fakeSwiggy();
    s.handlers.place_food_order = () => new McpError(-32603, "fetch failed 502");
    const gw = new McpGateway("riya");
    const { confirmToken } = await thaliCart(gw);
    for (let i = 0; i < 3; i++) expect((await apiError(gw.placeOrder({ confirmToken: confirmToken!, ...pay }))).message).toMatch(/don't know if this order/i);
    expect(s.count("place_food_order")).toBe(1);
  });

  it("stops before ordering when the bill changed, it is over ₹1,000, UPI is chosen or there is no college gate address", async () => {
    const s = fakeSwiggy();
    const gw = new McpGateway("riya");
    const cart = await thaliCart(gw);
    expect((await apiError(gw.placeOrder({ confirmToken: cart.confirmToken!, paymentMethodId: "com.phonepe.app" }))).status).toBe(400);
    s.cart.extraFee = 5;
    expect((await apiError(gw.placeOrder({ confirmToken: cart.confirmToken!, ...pay }))).code).toBe("CONFIRM_TOKEN_INVALID");
    const big = await gw.updateCart([{ itemId: "11", restaurantId: "77", quantity: 9 }]);
    expect((await apiError(gw.placeOrder({ confirmToken: big.confirmToken!, ...pay }))).message).toMatch(/₹1,000/);
    resetLiveState();
    s.tag.value = "Home";
    const elsewhere = await thaliCart(new McpGateway("riya"));
    expect((await apiError(new McpGateway("riya").placeOrder({ confirmToken: elsewhere.confirmToken!, ...pay }))).message).toMatch(/College gate/);
    expect(s.count("place_food_order")).toBe(0);
  });
});

describe("callTool", () => {
  it.each([["place_food_order", 1], ["book_table", 1], ["update_food_cart", 1], ["get_food_cart", 2]])("%s runs %i time(s) when the connection drops", async (name, times) => {
    const s = fakeSwiggy();
    s.handlers[name] = () => new McpError(-32001, "Request timed out");
    expect(await apiError(callTool("food", name, { cartItems: [] }))).toMatchObject({ code: "SWIGGY_UNAVAILABLE", status: 503, details: { fallbackAvailable: true } });
    expect(s.count(name)).toBe(times);
  });

  it("an expired login is not retried and asks to log in again", async () => {
    const s = fakeSwiggy();
    s.handlers.get_food_cart = () => new McpError(-32001, "Session expired");
    expect((await apiError(callTool("food", "get_food_cart"))).message).toMatch(/log in/i);
    expect(s.count("get_food_cart")).toBe(1);
  });

  it("stops calling for a while when Swiggy says we call too often", async () => {
    const s = fakeSwiggy();
    s.handlers.get_food_cart = () => new McpError(-32000, "Too many requests");
    for (let i = 0; i < 4; i++) expect((await apiError(callTool("food", "get_food_cart"))).message).toMatch(/busy/i);
    expect(s.count("get_food_cart")).toBe(1);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31_000);
    await apiError(callTool("food", "get_food_cart"));
    expect(s.count("get_food_cart")).toBe(2);
  });

  it("asks Swiggy once for the same search", async () => {
    const s = fakeSwiggy();
    for (const persona of ["riya", "kabir"] as const) expect(await new McpGateway(persona).searchMenu({ query: "Thali", ...at })).toHaveLength(1);
    expect(s.count("search_menu")).toBe(1);
  });

  it("passes on Swiggy's reason when it says no", async () => {
    const s = fakeSwiggy();
    s.handlers.get_food_cart = () => ({ isError: true, content: [{ type: "text", text: '{"success":false,"error":{"message":"Restaurant is closed"}}' }] });
    expect(await apiError(callTool("food", "get_food_cart"))).toMatchObject({ code: "CONFLICT", message: "Restaurant is closed" });
  });

  it("logs names and timing only", async () => {
    const log = vi.spyOn(console, "info");
    fakeSwiggy();
    await callTool("food", "search_menu", { query: "secret words" });
    expect(Object.keys(JSON.parse(log.mock.calls[0][0] as string)).sort()).toEqual(["event", "ms", "name", "ok", "server"]);
  });

  it("reads structured answers, text envelopes and siblings of data", () => {
    const text = (o: unknown) => ({ content: [{ type: "text", text: JSON.stringify(o) }] });
    expect(readToolData({ structuredContent: { a: 1 }, ...text({ data: { a: 2 } }) })).toEqual({ a: 1 });
    expect(readToolData(text({ success: true, data: { a: 2 }, booking: 3, message: "hi" }))).toEqual({ a: 2, booking: 3 });
    expect(readToolData({ _meta: { slots: [1], widgetFlags: {} }, structuredContent: { date: "d" } })).toEqual({ slots: [1], date: "d" });
    expect(readToolData({ structuredContent: {}, content: [{ type: "text", text: "No bookable slots" }] })).toEqual({ message: "No bookable slots" });
    expect(() => readToolData({ isError: true, content: [{ type: "text", text: "Nope" }] })).toThrow("Nope");
    expect(() => readToolData({ content: [{ type: "text", text: "Here you go" }] })).toThrow();
  });
});

describe("live cart", () => {
  it("sends the default option of a dish with sizes, also when it was found in the menu", async () => {
    const s = fakeSwiggy();
    const gw = new McpGateway("riya");
    await gw.searchMenu({ query: "Dosa", ...at });
    const cart = await gw.updateCart([{ itemId: "12", restaurantId: "77", quantity: 1 }]);
    expect(s.calls.find((c) => c.name === "update_food_cart")!.args.cartItems).toEqual([{ menu_item_id: "12", quantity: 1, variants: [{ group_id: "g1", variation_id: "v2" }] }]);
    expect(cart).toMatchObject({ totalPaise: 12250, deliveryFeePaise: 3000, taxesPaise: 1250, couponCode: null, restaurantIds: ["77"] });
  });

  it("removing a dish really removes it, although Swiggy only adds", async () => {
    fakeSwiggy();
    const gw = new McpGateway("riya");
    await gw.searchMenu({ query: "Dosa", ...at });
    await thaliCart(gw);
    await gw.updateCart([{ itemId: "12", restaurantId: "77", quantity: 2 }]);
    const cart = await gw.updateCart([{ itemId: "11", restaurantId: "77", quantity: 0 }]);
    expect(cart.items.map((i) => [i.itemId, i.quantity])).toEqual([["12", 2]]);
    expect((await gw.updateCart([{ itemId: "12", restaurantId: "77", quantity: 0 }])).confirmToken).toBeNull();
  });

  it("refuses a second restaurant and a dish nobody searched for", async () => {
    fakeSwiggy();
    const gw = new McpGateway("riya");
    expect((await apiError(gw.updateCart([{ itemId: "99", restaurantId: "77", quantity: 1 }]))).code).toBe("CONFLICT");
    await thaliCart(gw);
    expect((await apiError(gw.updateCart([{ itemId: "50", restaurantId: "78", quantity: 1 }]))).message).toMatch(/one restaurant/);
  });
});

describe("mappers", () => {
  it("drops unusable entries and fills unknowns with null", () => {
    const [r, ...rest] = map.toRestaurants({ restaurants: [{ id: 5, name: "A", cuisines: ["Thali", 3], avgRating: "4.3", costForTwo: "₹1,250 for two", availabilityStatus: "OPEN", surprise: {} }, { name: "No id" }, null] });
    expect(rest).toHaveLength(0);
    expect(r).toMatchObject({ id: "5", cuisines: ["Thali"], rating: 4.3, costForTwoPaise: 125000, etaMinutes: null, distanceKm: null, isOpen: true });
    for (const bad of [null, undefined, "text", [], { restaurants: "x", items: 4, orders: {} }]) {
      expect(map.toRestaurants(bad)).toEqual([]);
      expect(map.toFoundItems(bad)).toEqual([]);
      expect(map.toOrders(bad)).toEqual([]);
      expect(map.toProducts(bad)).toEqual([]);
      expect(map.toCart(bad, null).totalPaise).toBe(0);
    }
  });

  it("only says open when Swiggy says OPEN", () => {
    const open = (availabilityStatus?: string) => map.toRestaurant({ id: "1", name: "A", availabilityStatus })!.isOpen;
    expect([open("OPEN"), open("CLOSED"), open("UNAVAILABLE"), open()]).toEqual([true, false, false, false]);
  });

  it("protein is unknown, and Jain, vegan and egg count only when the dish says so", () => {
    const item = (name: string, isVeg: unknown) => map.toFoundItems({ items: [{ menu_item_id: "1", restaurant_id: "2", price: 99.5, name, isVeg }] })[0].item;
    expect(item("Jain Thali", 1)).toMatchObject({ dietTags: ["veg", "jain"], proteinG: null, kcal: null, pricePaise: 9950 });
    expect(item("Thali", true).dietTags).toEqual(["veg"]);
    expect(item("Egg Curry", false).dietTags).toEqual(["egg"]);
    expect(item("Egg Chicken Roll", false).dietTags).toEqual(["nonveg"]);
    expect(item("Mystery", undefined)).toMatchObject({ isVeg: false, dietTags: ["nonveg"] });
  });

  it("reads nested menu categories and dependent options", () => {
    const page = map.toMenuPage({ restaurant: { name: "A", isOpen: true }, hasMore: true, categories: [{ title: "Pizza", subcategories: [{ title: "Veg pizza", items: [{ id: 1, name: "Margherita", price: 199, isVeg: true, inStock: 0 }] }] }] }, "9");
    expect(page).toMatchObject({ hasMore: true, restaurant: { id: "9", isOpen: true }, categories: [{ name: "Veg pizza", items: [{ restaurantId: "9", inStock: false }] }] });
    const variantsV2 = [
      { groupId: "size", variations: [{ id: "s", price: 100 }, { id: "l", price: 200, default: 1 }] },
      { groupId: "crust", variations: [{ id: "thin-s", price: 0, dependsOn: { groupId: "size", variationId: "s" } }, { id: "thin-l", price: 20, dependsOn: { groupId: "size", variationId: "l" } }] },
    ];
    expect(map.toFoundItems({ items: [{ menu_item_id: "1", restaurant_id: "2", price: 1, name: "P", variantsV2 }] })[0].selection).toEqual({
      field: "variantsV2",
      choices: [{ group_id: "size", variation_id: "l" }, { group_id: "crust", variation_id: "thin-l" }],
    });
  });

  it("understands coupons, payments, orders and slots", () => {
    const coupons = map.toCoupons({ coupon_sections: [{ coupons: [{ id: "0-1", title: "SAVE80", subtitle: "Save ₹80 on this order!", description: "On orders above ₹199", applicable: true }, { id: "0-2", title: "SAVE80" }, { id: "0-3", title: "TEN", subtitle: "10% off" }] }] });
    expect(coupons).toMatchObject([{ code: "SAVE80", title: "Save ₹80 on this order!", discountPaise: 8000, minOrderPaise: 19900, applicable: true }, { code: "TEN", discountPaise: null, applicable: false }]);
    expect(map.toPaymentOptions({ allMethods: [{ id: "PayWithQR", kind: "qr" }], cod: { id: "Cash", displayName: "Cash", available: false } }).map((p) => [p.kind, p.available])).toEqual([["upi", true], ["cod", false]]);
    expect(["Order Delivered", "Out for delivery", "food_being_prepared", "Order cancelled", "Order received", "Your order is being delivered"].map((s) => map.toOrderStatus(s))).toEqual(["DELIVERED", "PICKED_UP", "PREPARING", "CANCELLED", "PLACED", "PICKED_UP"]);
    expect(map.toIso("2026-12-15 20:41:07")).toBe("2026-12-15T15:11:07.000Z");
    const now = Date.parse("2026-12-16T12:00:00+05:30");
    expect(map.toIso("December 15, 8:41 PM", now)).toBe("2026-12-15T15:11:00.000Z");
    expect(map.toIso("December 27, 8:46 PM", now)).toBe("2025-12-27T15:16:00.000Z");
    expect(map.toIso("soon")).toBe("1970-01-01T00:00:00.000Z");
    expect(map.toOrders({ orders: [{ orderId: "1", orderTotal: "₹1,234.50", orderStatus: "Delivered", orderedItems: "Vada Pav (2),Chai, Cutting (1)", orderedTime: "December 15, 8:41 PM" }] })[0]).toMatchObject({ totalPaise: 123450, status: "DELIVERED", items: [{ name: "Vada Pav", quantity: 2 }, { name: "Chai, Cutting", quantity: 1 }] });

    const reservationTime = Date.parse("2026-12-16T16:30:00+05:30") / 1000;
    const deal = { itemId: "5-1", slotId: 9, isFree: true };
    const slots = map.toDineoutSlots({ slots: [{ reservationTime, deals: [deal] }, { reservationTime: reservationTime + 7200, deals: [{ ...deal, isFree: false }] }, { reservationTime: reservationTime + 86400, deals: [deal] }] }, { restaurantId: "5", date: "2026-12-16", guests: 2 });
    expect(slots).toMatchObject([{ startsAt: "2026-12-16T16:30:00+05:30", offPeak: true, available: true }, { offPeak: false, available: false }]);
    expect(map.parseSlotId(slots[0].id)).toEqual({ restaurantId: "5", slotId: 9, itemId: "5-1", reservationTime });
  });

  it("gives an Instamart bill whose parts add up", () => {
    const line = { spinId: "S", skuId: "K", itemName: "Paneer", quantity: 2, discountedFinalPrice: 90, isInStockAndAvailable: true };
    expect(map.toInstamartCart({ items: [line], billBreakdown: { toPay: { value: "₹215" } } })).toMatchObject({ itemTotalPaise: 18000, deliveryFeePaise: 3500, totalPaise: 21500, isDemo: false });
  });
});

describe("mappers on real Swiggy answers (fixtures/swiggy/recorded)", () => {
  it("search and dishes", () => {
    const found = map.toRestaurants(recordedRestaurants);
    expect(found).toHaveLength(3);
    for (const r of found) expect(r).toMatchObject({ isOpen: true, etaMinutes: expect.any(Number), costForTwoPaise: expect.any(Number), rating: expect.any(Number) });
    const dishes = map.toFoundItems(recordedMenu);
    expect(dishes).toHaveLength(3);
    expect(dishes[0]).toMatchObject({ selection: null, item: { pricePaise: recordedMenu.items[0].price * 100, proteinG: null } });
  });

  it("food cart: the parts add up to what Swiggy charges, within its rounding to a rupee", () => {
    const c = map.toCart(recordedCart, null);
    expect(c).toMatchObject({ restaurantIds: ["80841"], couponCode: "SWIGGYSTART", discountPaise: 15000, totalPaise: 57100, items: [{ itemId: "126178846", totalPaise: 36000 }] });
    expect(Math.abs(c.itemTotalPaise + c.deliveryFeePaise + c.taxesPaise - c.discountPaise - c.totalPaise)).toBeLessThan(100);
  });

  it("Instamart cart and table slots", () => {
    expect(map.toInstamartCart(recordedInstamart)).toMatchObject({ itemTotalPaise: 19000, deliveryFeePaise: 1000, totalPaise: 20000 });
    const slots = map.toDineoutSlots(readToolData(recordedSlots), { restaurantId: "945107", date: "2026-12-17", guests: 2 });
    expect(slots.map((s) => [s.startsAt, s.offPeak, s.available])).toEqual([["2026-12-17T08:00:00+05:30", false, true], ["2026-12-17T17:00:00+05:30", true, true]]);
  });
});

describe("login routes", () => {
  const get = (route: { GET: (r: Request, c: unknown) => Response | Promise<Response> }, url: string, cookie = "") => route.GET(new Request(url, { headers: { cookie, "x-persona": "ops" } }), {});

  it("login works in live mode only", async () => {
    vi.stubEnv("SWIGGY_MODE", "mock");
    expect((await get(login, "http://localhost:3000/api/auth/swiggy/login")).status).toBe(400);
  });

  it("callback refuses a state that this browser did not start", async () => {
    const network = vi.spyOn(globalThis, "fetch");
    for (const cookie of ["", "swiggy_login=other"]) {
      const res = await get(callback, "http://localhost:3000/api/auth/swiggy/callback?code=c&state=s", cookie);
      expect(res.headers.get("location")).toBe("http://localhost:3000/ops?swiggy=failed");
    }
    expect(network).not.toHaveBeenCalled();
  });

  it("sends token requests as JSON and leaves the rest alone", async () => {
    const network = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}"));
    await swiggyFetch("https://example.com/token", { method: "POST", body: new URLSearchParams({ code: "1" }) });
    await swiggyFetch("https://example.com/mcp", { method: "POST", body: "{}" });
    expect(network.mock.calls[0][1]!.body).toBe('{"code":"1"}');
    expect(new Headers(network.mock.calls[0][1]!.headers).get("content-type")).toBe("application/json");
    expect(network.mock.calls[1][1]!.body).toBe("{}");
  });

  it("status reports the tool count per server in live mode", async () => {
    vi.stubEnv("SWIGGY_MODE", "live");
    const s = fakeSwiggy();
    const n = Object.keys(s.handlers).length;
    expect(await (await get(status, "http://localhost:3000/api/swiggy/status")).json()).toEqual({ ok: true, data: { mode: "live", connected: true, lastError: null, tools: { food: n, dineout: n, instamart: n } } });
  });
});
