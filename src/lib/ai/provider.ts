/**
 * The only way the app talks to an LLM (D-002). Server-only.
 * AI_PROVIDER = gemini (default) | anthropic | groq | stub. AI_MODEL = the model id (Groq has its own, GROQ_MODEL).
 * With GROQ_API_KEY and GROQ_MODEL set, Groq answers whenever Gemini is busy, slow or out of quota.
 * `stub` replays fixtures/ai/** so the screens work without a key; it only knows the recorded sentences.
 */
import { z } from "zod";
import { ApiError } from "@/lib/api/respond";
import { AIParseError, aiNotConfigured } from "./errors";
import type { AIClient, AIImage } from "./types";

type Common<T> = { system: string; schema: z.ZodType<T>; temperature?: number; client?: AIClient };

let cached: { key: string; client: AIClient } | undefined;

export async function getAIClient(): Promise<AIClient> {
  const provider = process.env.AI_PROVIDER || "gemini";
  const model = process.env.AI_MODEL ?? "";
  const { GEMINI_API_KEY, GROQ_API_KEY, GROQ_MODEL } = process.env;
  const key = [provider, model, GEMINI_API_KEY, GROQ_API_KEY, GROQ_MODEL].join("|");
  if (cached?.key === key) return cached.client;
  // SDKs are imported on demand: only the chosen one is loaded.
  let client: AIClient;
  if (provider === "stub") client = (await import("./providers/stub")).stubClient();
  else if (provider === "groq") client = (await import("./providers/groq")).groqClient();
  else if (provider !== "gemini" && provider !== "anthropic") throw aiNotConfigured("AI_PROVIDER must be gemini, anthropic or groq.");
  else if (!model) throw aiNotConfigured("AI_MODEL is empty.");
  else if (provider === "anthropic") client = (await import("./providers/anthropic")).anthropicClient(model);
  else {
    const hasBackup = Boolean(GROQ_API_KEY && GROQ_MODEL);
    client = (await import("./providers/gemini")).geminiClient(model, { hasBackup });
    if (hasBackup) client = withBackup(client, (await import("./providers/groq")).groqClient());
  }
  cached = { key, client };
  return client;
}

/** Asks `backup` when `main` is busy, slow or out of quota. Setup mistakes (501) still surface. */
export function withBackup(main: AIClient, backup: AIClient): AIClient {
  return {
    name: `${main.name}+${backup.name}`,
    async complete(req) {
      try {
        return await main.complete(req);
      } catch (e) {
        if (!(e instanceof ApiError) || (e.status !== 429 && e.status !== 503)) throw e;
        console.info(JSON.stringify({ event: "ai_backup", from: main.name, to: backup.name, status: e.status }));
        return backup.complete(req);
      }
    },
  };
}

export function generateJSON<T>({ user, ...rest }: Common<T> & { user: string }): Promise<T> {
  return run({ ...rest, user });
}

export function generateWithImage<T>({ prompt, imageBase64, mime, ...rest }: Common<T> & { prompt: string; imageBase64: string; mime: AIImage["mime"] }): Promise<T> {
  return run({ ...rest, user: prompt, image: { base64: imageBase64, mime } });
}

/** Ask, validate with zod, and on a bad answer ask once more with the problem spelled out. */
async function run<T>({ system, user, schema, temperature = 0, image, client }: Common<T> & { user: string; image?: AIImage }): Promise<T> {
  const ai = client ?? (await getAIClient());
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  delete jsonSchema.$schema;
  let problem = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = performance.now();
    const res = await ai.complete({
      system,
      user: problem ? `${user}\n\nYour previous answer was rejected: ${problem}\nReturn only JSON that matches the schema.` : user,
      jsonSchema,
      temperature,
      image,
    });
    const parsed = parseJSON(res.text, schema);
    // Never log what the student typed or what the model said.
    console.info(
      JSON.stringify({ event: "ai_call", client: ai.name, attempt, ok: parsed.ok, ms: Math.round(performance.now() - started), inputTokens: res.inputTokens, outputTokens: res.outputTokens }),
    );
    if (parsed.ok) return parsed.data;
    problem = parsed.problem;
  }
  throw new AIParseError(problem);
}

function parseJSON<T>(text: string, schema: z.ZodType<T>): { ok: true; data: T } | { ok: false; problem: string } {
  let json: unknown;
  try {
    json = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return { ok: false, problem: "it was not valid JSON." };
  }
  const r = schema.safeParse(json);
  return r.success ? { ok: true, data: r.data } : { ok: false, problem: z.prettifyError(r.error).slice(0, 600) };
}
