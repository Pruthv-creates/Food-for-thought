import { SubscriptionAction } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { getSubscriptionForPersona, updateSubscriptionForPersona } from "@/lib/engine/plans/service";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const data = await getSubscriptionForPersona(persona);
  return ok(data);
});

export const PATCH = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, SubscriptionAction);
  const result = await updateSubscriptionForPersona(persona, body);
  return ok(result);
});
