/** The AI clients an eval run uses: the real model with a cache and polite retries, or scripted answers. */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ApiError } from "@/lib/api/respond";
import { fixtures } from "@/lib/swiggy/mock/fixtures";
import { PARSE_SYSTEM } from "../concierge/parse";
import { PICK_SYSTEM } from "../concierge/pick";
import { aiNotConfigured } from "../errors";
import type { AIClient, AIRequest, AIResult } from "../types";

/** The model the app would use, without its backup: a score must belong to one model. */
export async function mainClient(): Promise<AIClient> {
  const provider = process.env.AI_PROVIDER || "gemini";
  const model = process.env.AI_MODEL ?? "";
  if (provider === "groq") return (await import("../providers/groq")).groqClient();
  if (provider === "stub") throw aiNotConfigured("AI_PROVIDER is stub. Use --recorded, or set a real provider.");
  if (!model) throw aiNotConfigured("AI_MODEL is empty.");
  return provider === "anthropic" ? (await import("../providers/anthropic")).anthropicClient(model) : (await import("../providers/gemini")).geminiClient(model);
}

type Answer = AIResult & { ms: number };
const WAITS_MS = [2_000, 10_000, 30_000, 60_000, 60_000];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Saves every answer on disk, so a run that stopped halfway continues and a rerun after a code change is free.
 * The key covers the model, the prompt and the schema: change one of them and the model is asked again.
 * Busy or rate-limited: everyone waits, then tries again. Waiting is not counted as latency.
 */
export function patientClient(inner: AIClient, { dir, waits = WAITS_MS }: { dir: string | null; waits?: number[] }) {
  let resumeAt = 0;
  let gaveUp = 0;
  const stats = { cached: 0, asked: 0, waited: 0 };
  async function answer(req: AIRequest): Promise<Answer> {
    const key = createHash("sha256").update(JSON.stringify([inner.name, req])).digest("hex").slice(0, 32);
    const file = dir && path.join(dir, `${key}.json`);
    if (file && fs.existsSync(/* turbopackIgnore: true */ file)) {
      stats.cached++;
      return JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")) as Answer;
    }
    for (let attempt = 0; ; attempt++) {
      if (gaveUp >= 3) throw new ApiError("RATE_LIMITED", "The AI is out of quota. Run the same command later to continue.", 429);
      while (Date.now() < resumeAt) await sleep(resumeAt - Date.now());
      const started = performance.now();
      try {
        const res = { ...(await inner.complete(req)), ms: Math.round(performance.now() - started) };
        stats.asked++;
        gaveUp = 0;
        if (file) {
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(file, JSON.stringify(res));
        }
        return res;
      } catch (e) {
        if (!(e instanceof ApiError) || (e.status !== 429 && e.status !== 503)) throw e;
        if (attempt >= waits.length) {
          gaveUp++;
          throw e;
        }
        stats.waited++;
        resumeAt = Math.max(resumeAt, Date.now() + waits[attempt]);
      }
    }
  }
  return { name: inner.name, stats, answer };
}

/** What one conversation used. Also notes dishes the model made up, before our code sees them. */
export function metered(name: string, answer: (req: AIRequest) => Promise<Answer>) {
  const used = { ms: 0, calls: 0, inputTokens: 0, outputTokens: 0, invented: [] as string[], failed: false };
  const client: AIClient = {
    name,
    async complete(req) {
      let res: Answer;
      try {
        res = await answer(req);
      } catch (e) {
        used.failed = true; // planConcierge carries on without the AI; this case must not be scored as the model's work
        throw e;
      }
      used.calls++;
      used.ms += res.ms;
      used.inputTokens += res.inputTokens ?? 0;
      used.outputTokens += res.outputTokens ?? 0;
      if (req.system === PICK_SYSTEM) used.invented.push(...madeUp(res.text));
      return res;
    },
  };
  return { client, used };
}

function madeUp(text: string): string[] {
  try {
    const { picks } = JSON.parse(text) as { picks: { itemId: string; name: string }[] };
    return picks.filter((p) => !fixtures().items.has(p.itemId)).map((p) => String(p.name).slice(0, 60));
  } catch {
    return []; // not JSON: generateJSON rejects it
  }
}

export const INVENTED = { itemId: "r_protein_bowl_lab_paneer_protein_bowl", name: "Paneer Protein Bowl" };

/**
 * Reads every request perfectly, then picks food badly on purpose: made-up dishes, the dearest dish for
 * everyone, wrong quantities, too many restaurants. It shows that the rules hold whatever the AI answers.
 */
export function carelessAnswer(extraction: unknown, habit: number): (req: AIRequest) => Promise<Answer> {
  const reply = (data: unknown): Answer => ({ text: JSON.stringify(data), inputTokens: null, outputTokens: null, ms: 0 });
  return async (req) => {
    if (req.image) return reply(extraction);
    if (req.system === PARSE_SYSTEM) return reply({ isFoodRequest: true, ...(extraction as object) }); // every case is a food request
    const rows = [...req.user.matchAll(/^(r_\w+) \| ([^|]+) \| [^|]+ \| ₹([\d,]+)/gm)].map(([, itemId, name, price]) => ({ itemId, name: name.trim(), price: Number(price.replace(",", "")) }));
    const people = Number(/^People: (\d+)/m.exec(req.user)?.[1] ?? 1);
    const dear = [...rows].sort((a, b) => b.price - a.price);
    const one = ({ itemId, name }: { itemId: string; name: string }, quantity: number) => ({ itemId, name, quantity });
    const picks = [
      [one(INVENTED, people)],
      [one(dear[0], people)],
      [one(rows[0], Math.min(40, people * 3))],
      rows.filter((r, i) => i % 7 === 0).map((r) => one(r, 1)),
      [one(INVENTED, 1), one(rows[0], Math.max(1, people - 1))],
    ][habit % 5];
    return reply({ picks });
  };
}
