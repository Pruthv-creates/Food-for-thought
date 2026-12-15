// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createMockState } from "@/lib/swiggy/mock/MockGateway";
import { PLATFORM_FEE_PAISE } from "@/lib/swiggy/mock/pricing";
import { apiError, mock } from "./helpers";

const BOWL = { itemId: "r_protein_bowl_lab_i01", restaurantId: "r_protein_bowl_lab" }; // ₹249
const SHAKE = { itemId: "r_protein_bowl_lab_i13", restaurantId: "r_protein_bowl_lab" }; // ₹149
const DOSA = { itemId: "r_udupi_tiffins_i04", restaurantId: "r_udupi_tiffins" }; // ₹99

describe("MockGateway cart", () => {
  it("starts empty with no confirm token", async () => {
    const cart = await mock().gw.getCart();
    expect(cart.items).toEqual([]);
    expect(cart.totalPaise).toBe(0);
    expect(cart.confirmToken).toBeNull();
  });

  it("adds, updates and removes items with exact paise totals", async () => {
    const { gw } = mock();
    let cart = await gw.updateCart([{ ...BOWL, quantity: 2 }]);
    expect(cart.itemTotalPaise).toBe(49800);
    expect(cart.items[0]).toMatchObject({ name: "Paneer Tikka Power Bowl", quantity: 2, unitPricePaise: 24900, totalPaise: 49800 });

    cart = await gw.updateCart([{ ...BOWL, quantity: 1 }, { ...SHAKE, quantity: 1 }]);
    expect(cart.itemTotalPaise).toBe(24900 + 14900);
    expect(cart.deliveryFeePaise).toBe(3000);
    expect(cart.platformFeePaise).toBe(PLATFORM_FEE_PAISE);
    expect(cart.taxesPaise).toBe(Math.round(39800 * 0.05));
    expect(cart.totalPaise).toBe(cart.itemTotalPaise + cart.deliveryFeePaise + cart.platformFeePaise + cart.taxesPaise - cart.discountPaise);
    for (const v of [cart.itemTotalPaise, cart.taxesPaise, cart.totalPaise]) expect(Number.isInteger(v)).toBe(true);

    cart = await gw.updateCart([{ ...BOWL, quantity: 0 }]);
    expect(cart.items.map((i) => i.itemId)).toEqual([SHAKE.itemId]);

    cart = await gw.flushCart();
    expect(cart.items).toEqual([]);
  });

  it("keeps items from two restaurants grouped and charges delivery per restaurant", async () => {
    const { gw } = mock();
    await gw.updateCart([{ ...BOWL, quantity: 1 }]);
    await gw.updateCart([{ ...DOSA, quantity: 2 }]);
    const cart = await gw.updateCart([{ ...SHAKE, quantity: 1 }]);
    expect(cart.restaurantIds).toEqual(["r_protein_bowl_lab", "r_udupi_tiffins"]);
    expect(cart.items.map((i) => i.restaurantId)).toEqual(["r_protein_bowl_lab", "r_protein_bowl_lab", "r_udupi_tiffins"]);
    expect(cart.deliveryFeePaise).toBe(3000 + 2000);
  });

  it("keeps carts separate per persona", async () => {
    const state = createMockState();
    await mock("riya", state).gw.updateCart([{ ...BOWL, quantity: 1 }]);
    expect((await mock("kabir", state).gw.getCart()).items).toEqual([]);
  });

  it("rejects unknown items, closed restaurants and out-of-stock items, and changes nothing", async () => {
    const { gw } = mock();
    await gw.updateCart([{ ...BOWL, quantity: 1 }]);
    expect((await apiError(gw.updateCart([{ itemId: "nope", restaurantId: "r_nawabi", quantity: 1 }]))).status).toBe(404);
    expect((await apiError(gw.updateCart([{ itemId: DOSA.itemId, restaurantId: "r_nawabi", quantity: 1 }]))).code).toBe("NOT_FOUND");
    expect((await apiError(gw.updateCart([{ ...DOSA, quantity: 1 }, { itemId: "r_slice_theory_i01", restaurantId: "r_slice_theory", quantity: 1 }]))).code).toBe("CONFLICT");
    expect((await apiError(gw.updateCart([{ itemId: "r_annapurna_i13", restaurantId: "r_annapurna", quantity: 1 }]))).message).toMatch(/out of stock/);
    expect((await gw.getCart()).items.map((i) => i.itemId)).toEqual([BOWL.itemId]);
  });

  it("applies coupons, explains why one cannot be used and drops it when the cart shrinks", async () => {
    const { gw } = mock();
    await gw.updateCart([{ ...DOSA, quantity: 1 }]);
    expect((await apiError(gw.applyCoupon("CAMPUS50"))).message).toBe("Add ₹100 more to use CAMPUS50");
    expect((await apiError(gw.applyCoupon("NOPE"))).code).toBe("NOT_FOUND");
    expect((await apiError(gw.applyCoupon("FIRSTBITE"))).message).toMatch(/first order/); // Riya has order history

    await gw.updateCart([{ ...DOSA, quantity: 3 }]);
    let cart = await gw.applyCoupon("study20");
    expect(cart.couponCode).toBe("STUDY20");
    expect(cart.discountPaise).toBe(Math.floor(29700 * 0.2));

    const coupons = await gw.listCoupons();
    expect(coupons.find((c) => c.code === "STUDY20")).toMatchObject({ applicable: true, discountPaise: 5940 });
    expect(coupons.find((c) => c.code === "SQUAD150")).toMatchObject({ applicable: false });

    cart = await gw.updateCart([{ ...DOSA, quantity: 1 }]);
    expect(cart.couponCode).toBeNull();
    expect(cart.discountPaise).toBe(0);
  });

  it("caps percentage coupons at their maximum", async () => {
    const { gw } = mock();
    await gw.updateCart([{ ...BOWL, quantity: 4 }]); // ₹996 → 20% = ₹199.20, capped at ₹80
    expect((await gw.applyCoupon("STUDY20")).discountPaise).toBe(8000);
    expect((await gw.removeCoupon()).discountPaise).toBe(0);
  });
});
