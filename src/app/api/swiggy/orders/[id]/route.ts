import { ok, withErrors } from "@/lib/api/respond";
import { IdParam, gatewayFor } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request, ctx: RouteContext<"/api/swiggy/orders/[id]">) => {
  const id = IdParam.parse((await ctx.params).id);
  return ok(await gatewayFor(req).getOrder(id));
});
