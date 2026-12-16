import { ConciergeParseRequest, ConstraintCard } from "@/contracts/ai";
import { getPersona } from "@/lib/api/persona";
import { ApiError, ok, parseBody, withErrors } from "@/lib/api/respond";
import { parseConstraints } from "@/lib/ai/concierge/parse";
import { refuseMedical } from "@/lib/ai/guardrails";
import { createRateLimiter } from "@/lib/ai/rateLimit";

const limit = createRateLimiter(10, 60_000);

/** One sentence (≤ 500 characters) → ConstraintCard. 10 requests a minute per persona. */
export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, ConciergeParseRequest);
  limit(getPersona(req));
  const refusal = refuseMedical(body.message);
  if (refusal) throw new ApiError("BAD_REQUEST", refusal, 400);
  return ok(ConstraintCard.parse(await parseConstraints(body)));
});
