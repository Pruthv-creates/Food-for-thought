import { DineoutSlotsQuery } from "@/contracts/swiggy";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { IdParam, gatewayFor } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request, ctx: RouteContext<"/api/swiggy/dineout/restaurants/[id]/slots">) => {
  const restaurantId = IdParam.parse((await ctx.params).id);
  const { date, guests } = parseQuery(req, DineoutSlotsQuery);
  return ok(await gatewayFor(req).dineoutSlots({ restaurantId, date, guests }));
});
