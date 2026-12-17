/** Replays recorded answers from fixtures/ai/parse/*.json and fixtures/ai/reel/cases.json. Used by tests and by AI_PROVIDER=stub (no key needed). */
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError } from "@/lib/api/respond";
import budget from "../../../../fixtures/ai/parse/budget.json";
import diet from "../../../../fixtures/ai/parse/diet.json";
import hinglish from "../../../../fixtures/ai/parse/hinglish.json";
import missing from "../../../../fixtures/ai/parse/missing.json";
import notOrders from "../../../../fixtures/ai/parse/not-orders.json";
import time from "../../../../fixtures/ai/parse/time.json";
import voice from "../../../../fixtures/ai/parse/voice.json";
import reel from "../../../../fixtures/ai/reel/cases.json";
import type { AIClient, AIImage } from "../types";

export const ParseCase = z.object({
  id: z.string(),
  message: z.string(),
  /** Clock for the case. Default: Tuesday 15 Dec 2026, 10:00 IST. */
  now: z.string().default("2026-12-15T10:00:00+05:30"),
  extraction: z.record(z.string(), z.unknown()),
  expect: z.record(z.string(), z.unknown()),
});
export const parseCases = [budget, diet, hinglish, missing, time, voice].flatMap((f) => z.object({ cases: z.array(ParseCase) }).parse(f).cases);

/** Recognises only the files in public/demo-reels. */
function replayReel(image: AIImage) {
  const sha = createHash("sha256").update(Buffer.from(image.base64, "base64")).digest("hex");
  const hit = reel.cases.find((c) => c.imageSha256 === sha);
  if (!hit) throw new ApiError("NOT_IMPLEMENTED", "Demo AI only knows the images in public/demo-reels. Add an AI key to .env.local to use any screenshot.", 501);
  return { text: JSON.stringify(hit.extraction), inputTokens: null, outputTokens: null };
}

const EMPTY = {
  isFoodRequest: true, people: null, budgetRupees: null, budgetBasis: "total", diet: [], highProtein: false, avoid: [], deliverHour: null,
  deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [],
};

export function stubClient(): AIClient {
  return {
    name: "stub",
    async complete({ user, image }) {
      if (image) return replayReel(image);
      const message = /<message>([\s\S]*)<\/message>/.exec(user)?.[1].trim().toLowerCase();
      if (notOrders.messages.some((m) => m.replace(/[<>]/g, " ").trim().toLowerCase() === message)) return { text: JSON.stringify({ ...EMPTY, isFoodRequest: false }), inputTokens: null, outputTokens: null };
      const hit = parseCases.find((c) => c.message.toLowerCase() === message);
      if (!hit) throw new ApiError("NOT_IMPLEMENTED", "Demo AI only knows the example sentences. Add an AI key to .env.local to type anything.", 501);
      return { text: JSON.stringify({ ...EMPTY, ...hit.extraction }), inputTokens: null, outputTokens: null };
    },
  };
}
