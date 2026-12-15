// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apiError, mock } from "./helpers";

const CAMPUS = { lat: 19.0646, lng: 72.8355 };

describe("MockGateway discovery, Dineout and Instamart", () => {
  it("searches restaurants by name, cuisine or dish, nearest open first", async () => {
    const { gw } = mock();
    expect((await gw.searchRestaurants({ ...CAMPUS, query: "biryani" })).map((r) => r.id)).toContain("r_nawabi");
    expect((await gw.searchRestaurants({ ...CAMPUS, query: "dosa" })).map((r) => r.id)).toEqual(["r_udupi_tiffins"]);
    const all = await gw.searchRestaurants({ ...CAMPUS, query: "" });
    expect(all).toHaveLength(14);
    expect(all.at(-1)!.isOpen).toBe(false);
    expect(await gw.searchRestaurants({ ...CAMPUS, query: "sushi burrito" })).toEqual([]);
    expect(await gw.searchRestaurants({ lat: 28.61, lng: 77.2, query: "" })).toEqual([]);
  });

  it("returns menus by category and 404s unknown restaurants", async () => {
    const { gw } = mock();
    const menu = await gw.getMenu("r_mahavir_rasoi");
    expect(menu.restaurant.name).toBe("Mahavir Jain Rasoi");
    expect(menu.categories.flatMap((c) => c.items).every((i) => i.dietTags.includes("jain"))).toBe(true);
    const err = await apiError(gw.getMenu("r_missing"));
    expect([err.code, err.status]).toEqual(["NOT_FOUND", 404]);
  });

  it("searches dishes across restaurants", async () => {
    const { gw } = mock();
    const hits = await gw.searchMenu({ ...CAMPUS, query: "paneer" });
    expect(hits.length).toBeGreaterThan(5);
    expect(new Set(hits.map((h) => h.restaurantId)).size).toBeGreaterThan(3);
    expect(await gw.searchMenu({ ...CAMPUS, query: "zzz" })).toEqual([]);
  });

  it("generates Dineout slots for today and the next two days, with weekday 3–6 PM off-peak", async () => {
    const { gw, clock } = mock(); // Tuesday 15 Dec, 10:00 IST
    const slots = await gw.dineoutSlots({ restaurantId: "d_rooftop_riff", date: "2026-12-16", guests: 4 });
    expect(slots.length).toBe(13);
    expect(slots.filter((s) => s.offPeak).map((s) => s.startsAt.slice(11, 16))).toEqual(["15:00", "15:30", "16:00", "16:30", "17:00", "17:30"]);
    expect(await gw.dineoutSlots({ restaurantId: "d_rooftop_riff", date: "2026-12-18", guests: 4 })).toEqual([]);
    clock.now = Date.parse("2026-12-15T13:10:00+05:30");
    const today = await gw.dineoutSlots({ restaurantId: "d_rooftop_riff", date: "2026-12-15", guests: 4 });
    expect(today.filter((s) => s.startsAt <= "2026-12-15T13:40").every((s) => !s.available)).toBe(true); // past or < 30 min away
    const tooMany = await gw.dineoutSlots({ restaurantId: "d_lantern_pan_asian", date: "2026-12-16", guests: 9 });
    expect(tooMany.every((s) => !s.available)).toBe(true);
    expect((await apiError(gw.dineoutSlots({ restaurantId: "d_missing", date: "2026-12-16", guests: 2 }))).status).toBe(404);
  });

  it("books an available slot once", async () => {
    const { gw } = mock();
    const slot = (await gw.dineoutSlots({ restaurantId: "d_grill_gully", date: "2026-12-16", guests: 6 })).find((s) => s.available)!;
    const booking = await gw.dineoutBook({ restaurantId: "d_grill_gully", slotId: slot.id, guests: 6 });
    expect(booking).toMatchObject({ status: "CONFIRMED", isDemo: true, guests: 6 });
    expect((await apiError(gw.dineoutBook({ restaurantId: "d_grill_gully", slotId: slot.id, guests: 6 }))).code).toBe("CONFLICT");
    expect((await apiError(gw.dineoutBook({ restaurantId: "d_forno_lane", slotId: slot.id, guests: 2 }))).code).toBe("NOT_FOUND");
  });

  it("searches Instamart and prices a recipe cart", async () => {
    const { gw } = mock();
    expect((await gw.instamartSearch({ query: "paneer" })).map((p) => p.id)).toEqual(["im_04"]);
    expect(await gw.instamartSearch({ query: "" })).toHaveLength(40);
    const small = await gw.instamartCart([{ productId: "im_02", quantity: 1 }]); // eggs ₹54
    expect(small).toMatchObject({ itemTotalPaise: 5400, deliveryFeePaise: 3000, totalPaise: 8400, isDemo: true });
    const big = await gw.instamartCart([{ productId: "im_04", quantity: 2 }, { productId: "im_04", quantity: 1 }]);
    expect(big.items).toHaveLength(1);
    expect(big).toMatchObject({ itemTotalPaise: 28500, deliveryFeePaise: 0 });
    expect((await apiError(gw.instamartCart([{ productId: "im_20", quantity: 1 }]))).code).toBe("CONFLICT");
  });
});
