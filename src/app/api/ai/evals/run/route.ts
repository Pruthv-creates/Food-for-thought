import { z } from "zod";
import { ApiError, ok, parseBody, withErrors } from "@/lib/api/respond";
import { loadCases } from "@/lib/ai/evals/cases";
import { mainClient, patientClient } from "@/lib/ai/evals/clients";
import { runEvals, type Answerer } from "@/lib/ai/evals/run";
import { reportsDir, saveRun } from "@/lib/ai/evals/store";

const Body = z.object({
  /** recorded takes a second. model asks the real AI and can take 20 minutes on a free key; `npm run evals` suits that better. */
  mode: z.enum(["recorded", "model"]).default("recorded"),
});
let running = false;

/** Runs the eval suite. For development only: it needs EVALS_ENABLED=true, because a model run spends AI quota. */
export const POST = withErrors(async (req: Request) => {
  if (process.env.EVALS_ENABLED !== "true") throw new ApiError("UNAUTHORIZED", "Evals are turned off here. Set EVALS_ENABLED=true to run them.", 403);
  const { mode } = await parseBody(req, Body);
  if (running) throw new ApiError("CONFLICT", "An eval run is already in progress.", 409);
  running = true;
  try {
    const cases = loadCases();
    let who: Answerer = { mode: "recorded" };
    if (mode === "model") {
      const patient = patientClient(await mainClient(), { dir: `${reportsDir()}/answers` });
      who = { mode, name: patient.name, answer: patient.answer };
    }
    const { run, results } = await runEvals(cases, who);
    saveRun(run, results, { publish: false });
    return ok(run);
  } finally {
    running = false;
  }
});
