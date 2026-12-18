import { beforeEach, describe, expect, it } from "vitest";
import { resetMemoryDb } from "@/lib/db";
import {
  canSeeCanteenOrder,
  getCanteenOrderById,
  listCanteenMenu,
  listCanteenTicketsOrdered,
  placeCanteenOrder,
  resetCanteenState,
  setCanteenOnline,
  setSlotCapacityForTest,
  updateCanteenOrder,
} from "@/lib/engine/canteen/service";
import { getWalletSummaryForPersona } from "@/lib/engine/wallet/service";

describe("skip-the-line canteen pre-order (P4.7)", () => {
  const baseNow = new Date("2026-12-18T12:30:00+05:30");

  beforeEach(() => {
    resetMemoryDb();
    resetCanteenState(baseNow);
  });

  it("pre-orders for 1:10 PM slot and collects with OTP in mock mode", async () => {
    const menu = await listCanteenMenu();
    const order = await placeCanteenOrder(
      "kabir",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }] },
      baseNow,
    );

    expect(order.slotLabel).toBe("1:10 PM");
    expect(order.otp).toMatch(/^\d{4}$/);
    expect(order.status).toBe("confirmed");

    // Collect within 15-min hold (at 1:18 PM)
    const collectTime = new Date("2026-12-18T13:18:00+05:30");
    const collected = await updateCanteenOrder(
      order.id,
      { action: "collect", otp: order.otp! },
      "kabir",
      collectTime,
    );
    expect(collected.status).toBe("collected");
    expect(collected.collectedAt).not.toBeNull();
  });

  it("enforces 10-minute slot capacity cap", async () => {
    const menu = await listCanteenMenu();
    setSlotCapacityForTest("slot-1310", 2);

    await placeCanteenOrder(
      "riya",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 2 }] },
      baseNow,
    );

    await expect(
      placeCanteenOrder(
        "kabir",
        { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }] },
        baseNow,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("refunds instantly to wallet and offers 1-tap swap when sold out after payment", async () => {
    const menu = await listCanteenMenu();
    const beforeBal = (await getWalletSummaryForPersona("riya", baseNow)).balancePaise;

    const soldOutOrder = await placeCanteenOrder(
      "riya",
      {
        slotId: "slot-1310",
        items: [{ dishId: menu[0].id, quantity: 1 }],
        simulateSoldOut: true,
      },
      baseNow,
    );

    expect(soldOutOrder.status).toBe("sold_out_refund");
    expect(soldOutOrder.refundPaise).toBe(menu[0].pricePaise);
    expect(soldOutOrder.swapOffers.length).toBeGreaterThan(0);

    const afterBal = (await getWalletSummaryForPersona("riya", baseNow)).balancePaise;
    expect(afterBal - beforeBal).toBe(menu[0].pricePaise);

    // 1-tap swap creates confirmed order with OTP
    const swapped = await updateCanteenOrder(
      soldOutOrder.id,
      { action: "swap", swapDishId: soldOutOrder.swapOffers[0].id },
      "riya",
      baseNow,
    );
    expect(swapped.status).toBe("confirmed");
    expect(swapped.otp).toMatch(/^\d{4}$/);
  });

  it("expires order after 15-minute late pickup hold", async () => {
    const menu = await listCanteenMenu();
    const order = await placeCanteenOrder(
      "riya",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }] },
      baseNow,
    );

    // 1:10 PM + 15 min = 1:25 PM; at 1:26 PM it must be expired
    const afterHold = new Date("2026-12-18T13:26:00+05:30");
    const refreshed = getCanteenOrderById(order.id, afterHold);
    expect(refreshed.status).toBe("expired");

    await expect(
      updateCanteenOrder(order.id, { action: "collect", otp: order.otp! }, "riya", afterHold),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("generates WhatsApp fallback preview when canteen is offline and orders tickets by slot", async () => {
    const menu = await listCanteenMenu();
    await placeCanteenOrder(
      "riya",
      { slotId: "slot-1320", items: [{ dishId: menu[0].id, quantity: 1 }] },
      baseNow,
    );
    await placeCanteenOrder(
      "kabir",
      { slotId: "slot-1300", items: [{ dishId: menu[1].id, quantity: 1 }] },
      baseNow,
    );

    const tickets = listCanteenTicketsOrdered(baseNow);
    expect(tickets.map((t) => t.slotLabel)).toEqual(["1:00 PM", "1:20 PM"]);

    setCanteenOnline(false);
    const offline = await placeCanteenOrder(
      "meera",
      { slotId: "slot-1310", items: [{ dishId: menu[2].id, quantity: 1 }] },
      baseNow,
    );
    expect(offline.status).toBe("offline_fallback");
    expect(offline.whatsappPreview).toContain("1:10 PM");
    expect(offline.whatsappPreview).toContain(menu[2].name);
  });

  it("after today's slots have passed, an order is for tomorrow and stays valid", async () => {
    const menu = await listCanteenMenu();
    const evening = new Date("2026-12-18T21:00:00+05:30");
    const order = await placeCanteenOrder(
      "riya",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }] },
      evening,
    );
    expect(order.slotStartsAt).toBe("2026-12-19T13:10:00+05:30");
    expect(getCanteenOrderById(order.id, evening).status).toBe("confirmed");
  });

  it("a sold-out order swaps once, and only a live order moves along the counter", async () => {
    const menu = await listCanteenMenu();
    const soldOut = await placeCanteenOrder(
      "riya",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }], simulateSoldOut: true },
      baseNow,
    );
    const swap = { action: "swap" as const, swapDishId: soldOut.swapOffers[0].id };
    await expect(updateCanteenOrder(soldOut.id, { action: "mark_preparing" }, "ops", baseNow)).rejects.toMatchObject({ status: 409 });
    const swapped = await updateCanteenOrder(soldOut.id, swap, "riya", baseNow);
    await expect(updateCanteenOrder(soldOut.id, swap, "riya", baseNow)).rejects.toMatchObject({ status: 409 });
    expect(getCanteenOrderById(soldOut.id, baseNow).swappedToId).toBe(swapped.id);
  });

  it("other students cannot see an order or its pickup code", async () => {
    const menu = await listCanteenMenu();
    const order = await placeCanteenOrder(
      "riya",
      { slotId: "slot-1310", items: [{ dishId: menu[0].id, quantity: 1 }] },
      baseNow,
    );
    expect(canSeeCanteenOrder(order, "riya")).toBe(true);
    expect(canSeeCanteenOrder(order, "ops")).toBe(true);
    expect(canSeeCanteenOrder(order, "kabir")).toBe(false);
  });
});
