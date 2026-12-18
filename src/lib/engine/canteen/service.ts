import crypto from "node:crypto";
import type { Diet, Persona } from "@/contracts/common";
import { ApiError } from "@/lib/api/respond";
import { getDb, getUserForPersona } from "@/lib/db";
import { addDays, dishMatchesDiet, toIstDateString } from "@/lib/engine/plans/service";
import { personaIds } from "@/lib/logistics/demo";
import { collect as collectShelfBag, placeBag as placeShelfBag } from "@/lib/logistics/shelf/shelf";

export interface CanteenMenuItem {
  id: string;
  name: string;
  pricePaise: number;
  kcal: number | null;
  proteinG: number | null;
  dietTags: Diet[];
  inStock: boolean;
}

export interface CanteenSlot {
  id: string;
  label: string; // e.g. "1:10 PM"
  slotStartsAt: string;
  capacity: number;
  booked: number;
}

export type CanteenOrderStatus =
  | "confirmed"
  | "preparing"
  | "ready_on_shelf"
  | "collected"
  | "sold_out_refund"
  | "expired"
  | "offline_fallback";

export interface CanteenOrder {
  id: string;
  orderRef: string;
  userId: string;
  persona: Persona;
  studentName: string;
  slotId: string;
  slotLabel: string;
  slotStartsAt: string;
  holdUntil: string;
  items: Array<{ dishId: string; name: string; quantity: number; unitPricePaise: number }>;
  totalPaise: number;
  status: CanteenOrderStatus;
  otp: string | null;
  dropPointId: string;
  shelfSlot: number | null;
  refundPaise: number;
  swapOffers: CanteenMenuItem[];
  whatsappPreview: string;
  createdAt: string;
  collectedAt: string | null;
  /** The order that replaced this one after a sold-out swap. One swap per order. */
  swappedToId?: string;
}

export interface CanteenState {
  id: string;
  name: string;
  dropPointId: string;
  online: boolean;
  holdMinutes: number;
  slots: CanteenSlot[];
  orders: CanteenOrder[];
  soldOutDishIds: Set<string>;
}

const LATE_HOLD_MINUTES = 15;
const DEFAULT_SLOT_CAPACITY = 12;

const globalCanteen = globalThis as typeof globalThis & {
  __swiggyCampusCanteen?: CanteenState;
};

function buildTodaySlots(now = new Date()): CanteenSlot[] {
  const dateStr = toIstDateString(now);
  const specs = [
    { id: "slot-1300", label: "1:00 PM", hhmm: "13:00" },
    { id: "slot-1310", label: "1:10 PM", hhmm: "13:10" },
    { id: "slot-1320", label: "1:20 PM", hhmm: "13:20" },
    { id: "slot-1330", label: "1:30 PM", hhmm: "13:30" },
    { id: "slot-1700", label: "5:00 PM", hhmm: "17:00" },
    { id: "slot-1710", label: "5:10 PM", hhmm: "17:10" },
    { id: "slot-1720", label: "5:20 PM", hhmm: "17:20" },
  ];
  return specs.map((s) => ({
    id: s.id,
    label: s.label,
    slotStartsAt: `${dateStr}T${s.hhmm}:00+05:30`,
    capacity: DEFAULT_SLOT_CAPACITY,
    booked: 0,
  }));
}

export function getCanteenState(now = new Date()): CanteenState {
  if (!globalCanteen.__swiggyCampusCanteen) {
    globalCanteen.__swiggyCampusCanteen = {
      id: "canteen-tsec-main",
      name: "TSEC Main Canteen",
      dropPointId: "b",
      online: true,
      holdMinutes: LATE_HOLD_MINUTES,
      slots: buildTodaySlots(now),
      orders: [],
      soldOutDishIds: new Set<string>(),
    };
  }
  return globalCanteen.__swiggyCampusCanteen;
}

/** A slot that has started opens again, empty, for the next day. Otherwise evening orders expire at once. */
function rollPastSlots(slots: CanteenSlot[], now: Date): void {
  for (const slot of slots) {
    while (new Date(slot.slotStartsAt).getTime() <= now.getTime()) {
      slot.slotStartsAt = `${addDays(slot.slotStartsAt.slice(0, 10), 1)}${slot.slotStartsAt.slice(10)}`;
      slot.booked = 0;
    }
  }
  slots.sort((a, b) => a.slotStartsAt.localeCompare(b.slotStartsAt));
}

export function resetCanteenState(now = new Date()): CanteenState {
  globalCanteen.__swiggyCampusCanteen = {
    id: "canteen-tsec-main",
    name: "TSEC Main Canteen",
    dropPointId: "b",
    online: true,
    holdMinutes: LATE_HOLD_MINUTES,
    slots: buildTodaySlots(now),
    orders: [],
    soldOutDishIds: new Set<string>(),
  };
  return globalCanteen.__swiggyCampusCanteen;
}

export async function listCanteenMenu(): Promise<CanteenMenuItem[]> {
  const state = getCanteenState();
  const dishes = await getDb().listDishes();
  return dishes.slice(0, 14).map((d) => ({
    id: d.id,
    name: d.name,
    pricePaise: d.pricePaise,
    kcal: d.kcal,
    proteinG: d.proteinG,
    dietTags: d.dietTags,
    inStock: !state.soldOutDishIds.has(d.id),
  }));
}

export async function getCanteenOverview(now = new Date()) {
  const state = getCanteenState(now);
  rollPastSlots(state.slots, now);
  const menu = await listCanteenMenu();
  return {
    id: state.id,
    name: state.name,
    dropPointId: state.dropPointId,
    online: state.online,
    holdMinutes: state.holdMinutes,
    slots: state.slots.map((s) => ({ ...s })),
    menu,
  };
}

export function setCanteenOnline(online: boolean): { online: boolean } {
  const state = getCanteenState();
  state.online = online;
  return { online: state.online };
}

export function setSlotCapacityForTest(slotId: string, capacity: number): void {
  const state = getCanteenState();
  const slot = state.slots.find((s) => s.id === slotId);
  if (slot) slot.capacity = capacity;
}

export function formatWhatsappFallback(
  studentName: string,
  slotLabel: string,
  items: Array<{ name: string; quantity: number }>,
  orderRef: string,
): string {
  const lines = items.map((i) => `${i.quantity}x ${i.name}`).join(", ");
  return `Hi TSEC Canteen! Pre-order (${orderRef}) from ${studentName} for ${slotLabel} pickup: ${lines}. Will pay at counter / UPI.`;
}

export interface PlaceCanteenOrderInput {
  slotId: string;
  items: Array<{ dishId: string; quantity: number }>;
  simulateSoldOut?: boolean;
}

export async function placeCanteenOrder(
  persona: Persona,
  input: PlaceCanteenOrderInput,
  now = new Date(),
): Promise<CanteenOrder> {
  const state = getCanteenState(now);
  rollPastSlots(state.slots, now);
  const user = await getUserForPersona(persona);
  const slot = state.slots.find((s) => s.id === input.slotId);
  if (!slot) throw new ApiError("NOT_FOUND", `Pickup slot not found: ${input.slotId}`, 404);

  const totalQty = input.items.reduce((sum, i) => sum + i.quantity, 0);
  if (totalQty <= 0) throw new ApiError("BAD_REQUEST", "Select at least 1 item", 400);
  if (slot.booked + totalQty > slot.capacity) {
    throw new ApiError(
      "CONFLICT",
      `Slot ${slot.label} is full (${slot.booked}/${slot.capacity}). Please pick the next 10-min slot.`,
      409,
    );
  }

  const menu = await listCanteenMenu();
  const menuMap = new Map(menu.map((m) => [m.id, m]));
  const dbDishes = await getDb().listDishes();
  const dbDishMap = new Map(dbDishes.map((d) => [d.id, d]));

  const resolvedItems: CanteenOrder["items"] = [];
  let totalPaise = 0;
  let anySoldOut = Boolean(input.simulateSoldOut);

  for (const reqItem of input.items) {
    const item = menuMap.get(reqItem.dishId);
    if (!item) throw new ApiError("NOT_FOUND", `Menu item not found: ${reqItem.dishId}`, 404);
    if (!item.inStock) anySoldOut = true;
    resolvedItems.push({
      dishId: item.id,
      name: item.name,
      quantity: reqItem.quantity,
      unitPricePaise: item.pricePaise,
    });
    totalPaise += item.pricePaise * reqItem.quantity;
  }

  const id = crypto.randomUUID();
  const orderRef = `CAN-${id.slice(0, 6).toUpperCase()}`;
  const holdUntil = new Date(
    new Date(slot.slotStartsAt).getTime() + state.holdMinutes * 60000,
  ).toISOString();
  const whatsappPreview = formatWhatsappFallback(user.name, slot.label, resolvedItems, orderRef);

  // Offline canteen -> WhatsApp fallback preview
  if (!state.online) {
    const offlineOrder: CanteenOrder = {
      id,
      orderRef,
      userId: user.id,
      persona,
      studentName: user.name,
      slotId: slot.id,
      slotLabel: slot.label,
      slotStartsAt: slot.slotStartsAt,
      holdUntil,
      items: resolvedItems,
      totalPaise,
      status: "offline_fallback",
      otp: null,
      dropPointId: state.dropPointId,
      shelfSlot: null,
      refundPaise: 0,
      swapOffers: [],
      whatsappPreview,
      createdAt: now.toISOString(),
      collectedAt: null,
    };
    state.orders.push(offlineOrder);
    return offlineOrder;
  }

  // Sold-out after payment -> instant refund + swap offers
  if (anySoldOut) {
    const requestedIds = new Set(resolvedItems.map((i) => i.dishId));
    const swapOffers = menu
      .filter((m) => {
        if (requestedIds.has(m.id) || !m.inStock) return false;
        const dbDish = dbDishMap.get(m.id);
        return dbDish ? dishMatchesDiet(dbDish, user.diet) : true;
      })
      .slice(0, 3);

    await getDb().appendWalletEntry({
      userId: user.id,
      amountPaise: totalPaise,
      kind: "refund",
      refId: orderRef,
      idempotencyKey: `canteen-soldout:${orderRef}`,
      metadata: { reason: "canteen_sold_out_instant_refund" },
      expiresAt: `${toIstDateString(new Date(now.getTime() + 60 * 86400000))}T23:59:59+05:30`,
      createdAt: now.toISOString(),
      isSynthetic: false,
    });

    const refundedOrder: CanteenOrder = {
      id,
      orderRef,
      userId: user.id,
      persona,
      studentName: user.name,
      slotId: slot.id,
      slotLabel: slot.label,
      slotStartsAt: slot.slotStartsAt,
      holdUntil,
      items: resolvedItems,
      totalPaise,
      status: "sold_out_refund",
      otp: null,
      dropPointId: state.dropPointId,
      shelfSlot: null,
      refundPaise: totalPaise,
      swapOffers,
      whatsappPreview,
      createdAt: now.toISOString(),
      collectedAt: null,
    };
    state.orders.push(refundedOrder);
    return refundedOrder;
  }

  // Success: reserve slot capacity & place pickup bag on Shreyas's shelf at slot start for OTP collection
  slot.booked += totalQty;
  const shelfPlacedMs = Math.max(now.getTime(), new Date(slot.slotStartsAt).getTime());
  const shelfBag = placeShelfBag(orderRef, personaIds[persona], state.dropPointId, shelfPlacedMs);

  const confirmed: CanteenOrder = {
    id,
    orderRef,
    userId: user.id,
    persona,
    studentName: user.name,
    slotId: slot.id,
    slotLabel: slot.label,
    slotStartsAt: slot.slotStartsAt,
    holdUntil,
    items: resolvedItems,
    totalPaise,
    status: "confirmed",
    otp: shelfBag.otp,
    dropPointId: state.dropPointId,
    shelfSlot: shelfBag.slot,
    refundPaise: 0,
    swapOffers: [],
    whatsappPreview,
    createdAt: now.toISOString(),
    collectedAt: null,
  };
  state.orders.push(confirmed);
  return confirmed;
}

export function refreshOrderHoldExpiry(order: CanteenOrder, now = new Date()): CanteenOrder {
  if (
    (order.status === "confirmed" || order.status === "preparing" || order.status === "ready_on_shelf") &&
    now.getTime() > new Date(order.holdUntil).getTime()
  ) {
    order.status = "expired";
  }
  return order;
}

export function getCanteenOrderById(id: string, now = new Date()): CanteenOrder {
  const state = getCanteenState(now);
  const order = state.orders.find((o) => o.id === id);
  if (!order) throw new ApiError("NOT_FOUND", `Canteen order not found: ${id}`, 404);
  return refreshOrderHoldExpiry(order, now);
}

export function listCanteenTicketsOrdered(now = new Date()): CanteenOrder[] {
  const state = getCanteenState(now);
  return state.orders
    .map((o) => refreshOrderHoldExpiry(o, now))
    .sort((a, b) =>
      a.slotStartsAt === b.slotStartsAt
        ? a.createdAt.localeCompare(b.createdAt)
        : a.slotStartsAt.localeCompare(b.slotStartsAt),
    );
}

export async function updateCanteenOrder(
  id: string,
  action: {
    action: "mark_preparing" | "mark_ready" | "collect" | "swap";
    otp?: string;
    swapDishId?: string;
  },
  persona: Persona,
  now = new Date(),
): Promise<CanteenOrder> {
  const state = getCanteenState(now);
  const order = getCanteenOrderById(id, now);

  if (action.action === "mark_preparing" || action.action === "mark_ready") {
    const [from, to] =
      action.action === "mark_preparing"
        ? (["confirmed", "preparing"] as const)
        : (["preparing", "ready_on_shelf"] as const);
    if (order.status !== from) {
      throw new ApiError("CONFLICT", `Order is ${order.status.replace(/_/g, " ")}`, 409);
    }
    order.status = to;
    return order;
  }

  if (action.action === "swap") {
    if (order.status !== "sold_out_refund") {
      throw new ApiError("CONFLICT", "Swap is only available for sold-out orders", 409);
    }
    if (order.swappedToId) throw new ApiError("CONFLICT", "You already swapped this order", 409);
    if (!action.swapDishId) throw new ApiError("BAD_REQUEST", "swapDishId required", 400);
    const swapped = await placeCanteenOrder(
      order.persona,
      { slotId: order.slotId, items: [{ dishId: action.swapDishId, quantity: 1 }] },
      now,
    );
    order.swappedToId = swapped.id;
    order.swapOffers = [];
    return swapped;
  }

  // collect with OTP + 15-min late pickup hold check
  if (order.status === "expired") {
    throw new ApiError("CONFLICT", "15-minute late pickup hold expired. Contact canteen ops.", 409);
  }
  if (!action.otp || !/^\d{4}$/.test(action.otp)) {
    throw new ApiError("BAD_REQUEST", "4-digit OTP required", 400);
  }
  const result = collectShelfBag(
    state.dropPointId,
    action.otp,
    personaIds[persona],
    now.getTime(),
  );
  if (result !== "collected") {
    throw new ApiError("BAD_REQUEST", `OTP collection failed: ${result}`, 400);
  }
  order.status = "collected";
  order.collectedAt = now.toISOString();
  return order;
}

/** Students see their own orders. The canteen counter (ops) sees all of them, with the pickup codes. */
export function canSeeCanteenOrder(order: CanteenOrder, persona: Persona): boolean {
  return persona === "ops" || order.persona === persona;
}
