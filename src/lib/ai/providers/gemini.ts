import { GoogleGenAI } from "@google/genai";
import { aiNotConfigured, aiUnavailable } from "../errors";
import { AI_TIMEOUT_MS, AI_TIMEOUT_WITH_BACKUP_MS, type AIClient, type AIRequest } from "../types";

const BUSY_RETRY_MS = 500;

/** Gemini through the Interactions API. `store: false`: nothing the student types is kept on Google's side for later turns. */
export function geminiClient(model: string, { hasBackup = false } = {}): AIClient {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw aiNotConfigured("GEMINI_API_KEY is empty.");
  const ai = new GoogleGenAI({ apiKey });

  async function ask(req: AIRequest, canRetry: boolean) {
    const text = { type: "text" as const, text: req.user };
    try {
      return await ai.interactions.create(
        {
          model,
          store: false,
          system_instruction: req.system,
          input: req.image ? [{ type: "image" as const, data: req.image.base64, mime_type: req.image.mime }, text] : [text],
          generation_config: { temperature: req.temperature },
          response_format: { type: "text", mime_type: "application/json", schema: req.jsonSchema },
        },
        // The SDK's own policy retries a busy model 4 times and waits 30 s or more. Without a backup we retry once, quickly, below.
        { timeout_ms: hasBackup ? AI_TIMEOUT_WITH_BACKUP_MS : AI_TIMEOUT_MS, retries: { strategy: "none" } },
      );
    } catch (e) {
      const err = e as { status?: number; statusCode?: number; name?: string; message?: string };
      // Gemini answers a wrong key with 400, not 401.
      const status = /api key/i.test(err.message ?? "") ? 401 : (err.status ?? err.statusCode);
      console.error(JSON.stringify({ event: "ai_error", provider: "gemini", status: status ?? null, type: err.name, retrying: canRetry && status === 503 }));
      if (!canRetry || status !== 503) throw aiUnavailable(status);
    }
    await new Promise((r) => setTimeout(r, BUSY_RETRY_MS));
    return ask(req, false);
  }

  return {
    name: `gemini:${model}`,
    async complete(req: AIRequest) {
      const res = await ask(req, !hasBackup);
      return {
        text: res.output_text ?? "",
        inputTokens: res.usage?.total_input_tokens ?? null,
        // Thinking is billed as output, but Gemini counts it separately.
        outputTokens: res.usage?.total_output_tokens === undefined ? null : res.usage.total_output_tokens + (res.usage.total_thought_tokens ?? 0),
      };
    },
  };
}
