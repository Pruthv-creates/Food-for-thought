import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { ApiError, ok, parseBody, withErrors } from "@/lib/api/respond";
import { canSeeCanteenOrder, getCanteenOrderById, updateCanteenOrder } from "@/lib/engine/canteen/service";

function visibleOrder(id: string, req: Request) {
  const order = getCanteenOrderById(id);
  if (!canSeeCanteenOrder(order, getPersona(req))) {
    throw new ApiError("NOT_FOUND", "This order belongs to another student", 404);
  }
  return order;
}

const PatchOrderBody = z.object({
  action: z.enum(["mark_preparing", "mark_ready", "collect", "swap"]),
  otp: z.string().optional(),
  swapDishId: z.string().optional(),
});

export const GET = withErrors(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    return ok(visibleOrder(id, req));
  },
);

export const PATCH = withErrors(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const persona = getPersona(req);
    const { id } = await ctx.params;
    const body = await parseBody(req, PatchOrderBody);
    visibleOrder(id, req);
    const updated = await updateCanteenOrder(id, body, persona);
    return ok(updated);
  },
);
