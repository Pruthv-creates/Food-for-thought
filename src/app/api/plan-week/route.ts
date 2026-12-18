import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { getPlanWeekForPersona } from "@/lib/engine/plans/service";

const WeekQuery = z.object({
  week: z.string().regex(/^\d{4}-W\d{2}$/).optional(),
});

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const { week } = parseQuery(req, WeekQuery);
  const planWeek = await getPlanWeekForPersona(persona, week);
  return ok(planWeek);
});
