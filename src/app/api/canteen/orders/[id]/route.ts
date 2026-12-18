import { connection } from "next/server";
import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { getCanteenOrderById, updateCanteenOrder } from "@/lib/engine/canteen/service";

const PatchOrderBody = z.object({
  action: z.enum(["mark_preparing", "mark_ready", "collect", "swap"]),
  otp: z.string().optional(),
  swapDishId: z.string().optional(),
});

export const GET = withErrors(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    await connection();
    const { id } = await ctx.params;
    return ok(getCanteenOrderById(id));
  },
);

export const PATCH = withErrors(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const persona = getPersona(req);
    const { id } = await ctx.params;
    const body = await parseBody(req, PatchOrderBody);
    const updated = await updateCanteenOrder(id, body, persona);
    return ok(updated);
  },
);
