import Groq from "groq-sdk";
import { aiNotConfigured, aiUnavailable } from "../errors";
import { AI_TIMEOUT_MS, type AIClient, type AIRequest } from "../types";

/** Groq. Answers when Gemini is busy, or always with AI_PROVIDER=groq. */
export function groqClient(): AIClient {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;
  if (!apiKey) throw aiNotConfigured("GROQ_API_KEY is empty.");
  if (!model) throw aiNotConfigured("GROQ_MODEL is empty.");
  const visionModel = process.env.GROQ_VISION_MODEL || model;
  const client = new Groq({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: 0 });
  return {
    name: `groq:${model}`,
    async complete(req: AIRequest) {
      const text = { type: "text" as const, text: req.user };
      const image = req.image && { type: "image_url" as const, image_url: { url: `data:${req.image.mime};base64,${req.image.base64}` } };
      try {
        const res = await client.chat.completions.create({
          model: req.image ? visionModel : model,
          temperature: req.temperature,
          reasoning_effort: "low",
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: image ? [text, image] : req.user },
          ],
          // strict: without it Groq models often break the schema. It needs every field required (use nullable, not optional).
          response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: req.jsonSchema } },
        });
        return {
          text: res.choices[0]?.message.content ?? "",
          inputTokens: res.usage?.prompt_tokens ?? null,
          outputTokens: res.usage?.completion_tokens ?? null,
        };
      } catch (e) {
        if (!(e instanceof Groq.APIError)) throw e;
        // The model's answer did not fit the schema. An empty answer makes provider.ts ask once more.
        if (e.status === 400 && JSON.stringify(e.error ?? "").includes("json_validate_failed")) return { text: "", inputTokens: null, outputTokens: null };
        console.error(JSON.stringify({ event: "ai_error", provider: "groq", status: e.status ?? null, type: e.name }));
        throw aiUnavailable(e.status, { key: "GROQ_API_KEY", model: "GROQ_MODEL" });
      }
    },
  };
}
