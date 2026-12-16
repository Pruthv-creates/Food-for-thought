import Anthropic from "@anthropic-ai/sdk";
import { transformJSONSchema } from "@anthropic-ai/sdk/lib/transform-json-schema";
import { aiUnavailable } from "../errors";
import { AI_TIMEOUT_MS, type AIClient, type AIRequest } from "../types";

/** Claude. Credentials come from ANTHROPIC_API_KEY (or an `ant auth login` profile). */
export function anthropicClient(model: string): AIClient {
  const client = new Anthropic({ timeout: AI_TIMEOUT_MS, maxRetries: 1 });
  return {
    name: `anthropic:${model}`,
    // req.temperature is not sent: current Claude models reject sampling parameters with a 400.
    async complete(req: AIRequest) {
      const content: Anthropic.ContentBlockParam[] = [{ type: "text", text: req.user }];
      if (req.image)
        content.unshift({ type: "image", source: { type: "base64", media_type: req.image.mime, data: req.image.base64 } });
      try {
        const res = await client.messages.create({
          model,
          max_tokens: 8000,
          system: req.system,
          messages: [{ role: "user", content }],
          output_config: { effort: "low", format: { type: "json_schema", schema: transformJSONSchema(req.jsonSchema) } },
        });
        // A refusal or a cut-off answer leaves no valid JSON; provider.ts then retries or fails cleanly.
        const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        return { text, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens };
      } catch (e) {
        if (e instanceof Anthropic.APIError) {
          console.error(JSON.stringify({ event: "ai_error", provider: "anthropic", status: e.status ?? null, type: e.name }));
          throw aiUnavailable(e.status);
        }
        throw e;
      }
    },
  };
}
