/**
 * eval_runs (PRD 7). Until src/lib/db exists, a run is a JSON file; then only this file changes.
 * evals/reports/ is local. evals/latest.json is committed, so the deployed scorecard has something to show.
 */
import fs from "node:fs";
import path from "node:path";
import { EvalRun } from "@/contracts/ai";
import committed from "../../../../evals/latest.json";
import type { CaseResult } from "./run";

const root = () => path.join(/* turbopackIgnore: true */ process.cwd(), "evals");
const SAMPLE = "sample-";
export const reportsDir = () => path.join(root(), "reports");

/** Saves the report with every case. `publish` also makes it the committed scorecard. A sample never becomes the scorecard. */
export function saveRun(run: EvalRun, cases: CaseResult[], { publish, sample = false }: { publish: boolean; sample?: boolean }): string {
  fs.mkdirSync(reportsDir(), { recursive: true });
  const file = path.join(reportsDir(), `${sample ? SAMPLE : ""}${run.runAt.replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...run, cases }, null, 2) + "\n");
  if (publish) fs.writeFileSync(path.join(root(), "latest.json"), JSON.stringify(run, null, 2) + "\n");
  return file;
}

/** The newest complete run by a real model, else the newest of any kind. */
export function latestRun(): EvalRun | null {
  let files: string[] = [];
  try {
    files = fs.readdirSync(reportsDir()).filter((f) => f.endsWith(".json") && !f.startsWith(SAMPLE));
  } catch {
    // No local reports, for example on Vercel.
  }
  const read = (f: string): EvalRun[] => {
    try {
      return [EvalRun.parse(JSON.parse(fs.readFileSync(path.join(reportsDir(), f), "utf8")))];
    } catch {
      return []; // a half-written or old report
    }
  };
  return newest([...files.flatMap(read), ...EvalRun.array().parse([committed].filter((r) => "id" in r))]);
}

export function newest(runs: EvalRun[]): EvalRun | null {
  const rank = (r: EvalRun) => `${r.mode === "model" && r.notRun === 0 ? 1 : 0}${r.runAt}`;
  return [...runs].sort((a, b) => rank(b).localeCompare(rank(a)))[0] ?? null;
}
