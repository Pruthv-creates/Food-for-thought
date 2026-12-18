import { z } from "zod";
import { getPersona } from "@/lib/api/persona";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { getWrappedForPersona } from "@/lib/engine/wrapped/service";

const WrappedQuery = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const { month } = parseQuery(req, WrappedQuery);
  const data = await getWrappedForPersona(persona, month);
  return ok(data);
});
