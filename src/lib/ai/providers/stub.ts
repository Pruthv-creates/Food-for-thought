/** Replays recorded answers from fixtures/ai/parse/*.json. Used by tests and by AI_PROVIDER=stub (no key needed). */
import { z } from "zod";
import { ApiError } from "@/lib/api/respond";
import budget from "../../../../fixtures/ai/parse/budget.json";
import diet from "../../../../fixtures/ai/parse/diet.json";
import hinglish from "../../../../fixtures/ai/parse/hinglish.json";
import missing from "../../../../fixtures/ai/parse/missing.json";
import time from "../../../../fixtures/ai/parse/time.json";
import type { AIClient } from "../types";

export const ParseCase = z.object({
  id: z.string(),
  message: z.string(),
  /** Clock for the case. Default: Tuesday 15 Dec 2026, 10:00 IST. */
  now: z.string().default("2026-12-15T10:00:00+05:30"),
  extraction: z.record(z.string(), z.unknown()),
  expect: z.record(z.string(), z.unknown()),
});
export const parseCases = [budget, diet, hinglish, missing, time].flatMap((f) => z.object({ cases: z.array(ParseCase) }).parse(f).cases);

const EMPTY = {
  people: null, budgetRupees: null, budgetBasis: "total", diet: [], highProtein: false, avoid: [], deliverHour: null,
  deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [],
};

export function stubClient(): AIClient {
  return {
    name: "stub",
    async complete({ user }) {
      const message = /<message>([\s\S]*)<\/message>/.exec(user)?.[1].trim().toLowerCase();
      const hit = parseCases.find((c) => c.message.toLowerCase() === message);
      if (!hit) throw new ApiError("NOT_IMPLEMENTED", "Demo AI only knows the example sentences. Add an AI key to .env.local to type anything.", 501);
      return { text: JSON.stringify({ ...EMPTY, ...hit.extraction }), inputTokens: null, outputTokens: null };
    },
  };
}
