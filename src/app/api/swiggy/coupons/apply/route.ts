import { ApplyCouponRequest } from "@/contracts/swiggy";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

export const POST = withErrors(async (req: Request) => {
  const { code } = await parseBody(req, ApplyCouponRequest);
  return ok(await gatewayFor(req).applyCoupon(code));
});

/** Remove the applied coupon (D-015). */
export const DELETE = withErrors(async (req: Request) => ok(await gatewayFor(req).removeCoupon()));
