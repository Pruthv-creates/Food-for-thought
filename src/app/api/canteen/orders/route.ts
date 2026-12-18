import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { canSeeCanteenOrder, listCanteenTicketsOrdered, placeCanteenOrder } from "@/lib/engine/canteen/service";

const PlaceOrderBody = z.object({
  slotId: z.string().min(1),
  items: z.array(z.object({ dishId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1),
  simulateSoldOut: z.boolean().optional(),
});

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  return ok(listCanteenTicketsOrdered().filter((order) => canSeeCanteenOrder(order, persona)));
});

export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, PlaceOrderBody);
  const order = await placeCanteenOrder(persona, body);
  return ok(order, { status: 201 });
});
