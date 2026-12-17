import { getPersona } from "@/lib/api/persona";
import { ApiError, ok, withErrors } from "@/lib/api/respond";
import { latestRun } from "@/lib/ai/evals/store";

/** The newest eval run, for the /evals scorecard. */
export const GET = withErrors(async (req: Request) => {
  getPersona(req); // reads the request, so Next never caches this answer at build time
  const run = latestRun();
  if (!run) throw new ApiError("NOT_FOUND", "No eval run yet. Run npm run evals first.", 404);
  return ok(run);
});
