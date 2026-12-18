import { PicksRequest } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { savePlanWeekPicks } from "@/lib/engine/plans/service";

export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, PicksRequest);
  const result = await savePlanWeekPicks(persona, body);
  return ok(result);
});
