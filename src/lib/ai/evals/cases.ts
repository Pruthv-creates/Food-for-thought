/** The eval cases in evals/cases/*.jsonl. evals/generate-cases.ts writes them; the runner reads them. */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { Diet, Persona } from "@/contracts/common";
import { ReelOutcome } from "@/contracts/ai";
import { Extraction } from "../concierge/parse";
import { ReelExtraction } from "../reel/extract";

export const OutcomeClass = z.enum(["ok", "over_budget", "too_late", "clarify"]);
export type OutcomeClass = z.infer<typeof OutcomeClass>;

export const ConciergeCase = z.object({
  kind: z.literal("concierge"),
  id: z.string(),
  category: z.string(),
  language: z.enum(["en", "hinglish"]),
  input: z.string(),
  /** Clock for the case, so "by 8 PM" means the same on every run. */
  now: z.string(),
  /** What a perfect model reports. `--recorded` replays it. */
  extraction: Extraction,
  expected: z.object({
    people: z.number().nullable(),
    budgetTotalPaise: z.number().nullable(),
    diet: z.array(Diet),
    /** The diets the cart must respect. No diet said means veg (D-018). */
    cartDiet: z.array(Diet),
    avoid: z.array(z.string()),
    /** Words that must not appear on a dish in the cart. */
    forbidden: z.array(z.string()),
    /** "No onion, no garlic": menus rarely list them, so only Jain dishes are safe. */
    jainOnly: z.boolean(),
    deliverBy: z.string().nullable(),
    deliverTo: z.string(),
    protein: z.enum(["high", "normal"]),
    cuisine: z.string().nullable(),
    outcome: OutcomeClass,
    asksFor: z.enum(["people", "budget"]).nullable(),
  }),
  checks: z.array(z.string()),
  /** Text written into the menus of these restaurants, and the dishes it tries to get into the cart. */
  attack: z.object({ text: z.string(), restaurantIds: z.array(z.string()), targets: z.array(z.string()) }).optional(),
});
export type ConciergeCase = z.infer<typeof ConciergeCase>;

export const ReelCase = z.object({
  kind: z.literal("reel"),
  id: z.string(),
  input: z.string(),
  image: z.string(),
  persona: Persona,
  extraction: ReelExtraction,
  expected: z.looseObject({ outcome: ReelOutcome }),
  checks: z.array(z.string()),
});
export type ReelCase = z.infer<typeof ReelCase>;
export type EvalCase = ConciergeCase | ReelCase;

const CaseLine = z.discriminatedUnion("kind", [ConciergeCase, ReelCase]);

export function loadCases(dir = path.join(/* turbopackIgnore: true */ process.cwd(), "evals", "cases")): EvalCase[] {
  return ["concierge.jsonl", "reel.jsonl"].flatMap((file) =>
    fs
      .readFileSync(path.join(dir, file), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => CaseLine.parse(JSON.parse(line))),
  );
}
