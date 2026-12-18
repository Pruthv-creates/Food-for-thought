import { SubscribeRequest } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { subscribePersona } from "@/lib/engine/plans/service";

export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, SubscribeRequest);
  const result = await subscribePersona(persona, body.planId);
  return ok(result, { status: 201 });
});
