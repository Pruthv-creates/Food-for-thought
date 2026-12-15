import { ok, withErrors } from "@/lib/api/respond";
import { IdParam, gatewayFor } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request, ctx: RouteContext<"/api/swiggy/restaurants/[id]/menu">) => {
  const id = IdParam.parse((await ctx.params).id);
  return ok(await gatewayFor(req).getMenu(id));
});
