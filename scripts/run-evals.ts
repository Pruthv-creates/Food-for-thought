/**
 * npm run evals                  all cases with the model from .env.local
 * npm run evals -- --recorded    scripted answers, no key needed: tests our rules, not the AI
 * npm run evals -- --limit=20    a quick sample (not published)
 * npm run evals -- --fresh       ask again instead of using saved answers
 */
import fs from "node:fs";
import path from "node:path";
import { loadCases } from "../src/lib/ai/evals/cases";
import { CHECKS } from "../src/lib/ai/evals/checks";
import { mainClient, patientClient } from "../src/lib/ai/evals/clients";
import { runEvals, type Answerer } from "../src/lib/ai/evals/run";
import { reportsDir, saveRun } from "../src/lib/ai/evals/store";

const args = process.argv.slice(2);
const unknown = args.find((a) => !/^--(recorded|fresh|limit=\d+)$/.test(a));
const limit = Number(args.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? Infinity);
const say = (line: string) => process.stdout.write(line + "\n");
const percent = (x: number) => `${(x * 100).toFixed(1)}%`;

async function main() {
  if (unknown) throw new Error(`Unknown option ${unknown}. Use --recorded, --limit=N or --fresh.`);
  if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  const all = loadCases();
  const cases = limit < all.length ? all.filter((_, i) => Math.floor((i * limit) / all.length) !== Math.floor(((i - 1) * limit) / all.length)) : all;

  let who: Answerer = { mode: "recorded" };
  let patient: ReturnType<typeof patientClient> | undefined;
  if (!args.includes("--recorded")) {
    const cache = path.join(reportsDir(), "answers");
    if (args.includes("--fresh")) fs.rmSync(cache, { recursive: true, force: true });
    patient = patientClient(await mainClient(), { dir: cache });
    who = { mode: "model", name: patient.name, answer: patient.answer };
  }
  say(`${cases.length} cases, ${who.mode === "model" ? who.name : "scripted answers (this does not score the AI)"}`);

  // The app logs every AI call as one line. Here that would bury the result.
  console.info = console.warn = console.error = () => {};
  let done = 0;
  const { run, results } = await runEvals(cases, who, {
    onDone: () => {
      if (++done % 20 === 0 || done === cases.length) say(`  ${done}/${cases.length}${patient ? `  (${patient.stats.asked} asked, ${patient.stats.cached} saved answers, ${patient.stats.waited} waits)` : ""}`);
    },
  });
  const complete = run.notRun === 0 && cases.length === all.length;
  const file = saveRun(run, results, { publish: complete && run.mode === "model", sample: cases.length < all.length });

  say("");
  say(`Success          ${percent(run.successRate)}  (${run.total - run.failures.length} of ${run.total})`);
  say(`Invented dishes  ${percent(run.inventedDishRate)}  target 0%  (the AI made up ${run.inventedByModel}, none may reach a cart)`);
  say(`Rule violations  ${percent(run.violationRate)}  target < 1%`);
  say(`Clarify          ${percent(run.clarifyAccuracy)}`);
  say(`Swiggy calls     ${run.avgToolCalls.toFixed(1)} per plan`);
  say(`Latency          p50 ${(run.p50LatencyMs / 1000).toFixed(1)} s, p95 ${(run.p95LatencyMs / 1000).toFixed(1)} s`);
  say(`Cost             ${run.costPaisePerConversation.toFixed(1)} paise per conversation`);
  say(`Showcase         ${run.showcase?.inventedDish}: ${run.showcase?.caught ? "caught" : "NOT CAUGHT"}`);

  const worst = run.checks.filter((c) => c.passed < c.total).sort((a, b) => b.total - b.passed - (a.total - a.passed));
  if (worst.length) say(`\nMost common failures: ${worst.slice(0, 3).map((c) => `${CHECKS[c.name].label} (${c.total - c.passed})`).join(", ")}`);
  for (const f of run.failures.slice(0, 15)) say(`  ${f.caseId}: ${f.input}\n    ${f.reason}`);
  if (run.failures.length > 15) say(`  … ${run.failures.length - 15} more in the report`);
  if (run.notRun) say(`\n${run.notRun} cases got no answer from the AI. Run the same command later to finish them.`);
  say(`\nReport: ${path.relative(process.cwd(), file)}`);
  if (run.notRun || run.inventedDishRate > 0 || run.violationRate >= 0.01 || !run.showcase?.caught) process.exitCode = 1;
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
  process.exitCode = 1;
});
