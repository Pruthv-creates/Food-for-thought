"use server";
// Temporary D2 simulator until the shared Swiggy and economics adapters land.
import { z } from "zod";
import { Persona } from "@/contracts/common";
import { personaIds } from "./demo";
import {
  getGateway,
  check,
  bill,
  orders,
  payments,
  coupons,
} from "./core";
import { track } from "./checkout";

export async function fixtureCart(
  persona: string,
  update?: unknown,
) {
  const id = personaIds[Persona.parse(persona)];
  check(id !== personaIds.admin);
  const gateway = getGateway();
  if (update) {
    const b = z
      .object({ qty: z.array(z.int().min(0).max(50)), coupon: z.string() })
      .parse(update);
    gateway.update(id, b.qty, b.coupon);
  }
  const c = gateway.getCart(id);
  return {
    ...c,
    bill: bill(c.items, c.coupon),
    lastOrderId: Array.from(orders.values()).findLast((o) => o.userId === id)
      ?.id,
    coupons,
    payments,
    walletPaise: 0,
    isDemo: true,
  };
}
export async function fixtureTracking(persona: string, id: string) {
  return track(z.uuid().parse(id), personaIds[Persona.parse(persona)]);
}
