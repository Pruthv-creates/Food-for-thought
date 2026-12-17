"use server";
// Temporary D2 simulator until the shared Swiggy and economics adapters land.
import { z } from "zod";
import { Persona } from "@/contracts/common";
import { personaIds } from "./demo";
import {
  getGateway,
  check,
  bill,
  day,
  restaurants,
  orders,
  payments,
  coupons,
  lookup,
} from "./core";
import { squads } from "./squads";
import { track } from "./checkout";
import { windows, sweep } from "./windows";

export async function fixtureCart(
  persona: string,
  windowId: string | null,
  update?: unknown,
) {
  const id = personaIds[Persona.parse(persona)];
  check(id !== personaIds.admin);
  const gateway = getGateway();
  const slot = windowId ? lookup(windows, z.string().parse(windowId)) : null;
  if (update) {
    const b = z
      .object({ qty: z.array(z.int().min(0).max(50)), coupon: z.string() })
      .parse(update);
    gateway.update(id, b.qty, b.coupon);
  }
  const c = gateway.getCart(id);
  return {
    ...c,
    bill: bill(c.items, c.coupon, !!windowId),
    window: slot?.point ?? null,
    scheduledAt: slot?.due,
    lastOrderId: Array.from(orders.values()).findLast((o) => o.userId === id)
      ?.id,
    coupons,
    payments,
    walletPaise: 0,
    isDemo: true,
  };
}
export async function fixtureTracking(persona: string, id: string) {
  sweep();
  return track(z.uuid().parse(id), personaIds[Persona.parse(persona)]);
}
export async function fixtureDining(persona: string) {
  const uid = personaIds[Persona.parse(persona)];
  const recent = Array.from(squads.values())
    .reverse()
    .filter((s) => s.members.includes(uid))
    .slice(0, 5)
    .map((s) => ({
      id: s.id,
      restaurant: s.restaurant,
      slot: s.slot,
      status: s.status === "arrived" ? "seated" : s.status,
    }));
  return {
    recent,
    restaurants: process.env.NO_DINEOUT ? [] : restaurants,
    date: day(Date.now() + 86400000),
  };
}
export async function fixtureSlots(restaurant: string, date: string) {
  return getGateway().slots(
    z.string().parse(restaurant),
    z.iso.date().parse(date),
  );
}
