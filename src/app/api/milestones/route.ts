import { getPersona } from "@/lib/api/persona";
import { ok, withErrors } from "@/lib/api/respond";
import { getMilestonesForPersona } from "@/lib/engine/wrapped/service";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const milestones = await getMilestonesForPersona(persona);
  return ok(milestones);
});
