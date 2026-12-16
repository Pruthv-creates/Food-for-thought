import { ConciergePlanRequest, ConciergeProposal } from "@/contracts/ai";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { planConcierge } from "@/lib/ai/concierge/plan";
import { createRateLimiter } from "@/lib/ai/rateLimit";
import { gatewayFor } from "@/lib/swiggy/http";
import { campus } from "@/lib/swiggy/mock/fixtures";

const limitPlans = createRateLimiter(10, 60_000);
const limitSwaps = createRateLimiter(30, 60_000);

/**
 * ConstraintCard → a priced cart within budget, or an honest reason why not. Replaces the persona's cart.
 * With `swap` it replaces one dish instead (no AI). It never places an order: that needs the `confirmToken`
 * and a separate POST /api/swiggy/orders, sent when the student taps "Place order".
 */
export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, ConciergePlanRequest);
  (body.swap ? limitSwaps : limitPlans)(getPersona(req));
  return ok(ConciergeProposal.parse(await planConcierge(body, { gw: gatewayFor(req), at: campus() })));
});
