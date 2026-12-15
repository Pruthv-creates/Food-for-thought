import { InstamartCartRequest } from "@/contracts/swiggy";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

/** Price a recipe cart (quote only, nothing is ordered). */
export const POST = withErrors(async (req: Request) => {
  const { items } = await parseBody(req, InstamartCartRequest);
  return ok(await gatewayFor(req).instamartCart(items));
});
