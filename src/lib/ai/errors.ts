import { ApiError } from "@/lib/api/respond";

/** The model answered twice with something that does not match the schema. */
export class AIParseError extends ApiError {
  constructor(readonly reason: string) {
    super("INTERNAL", "I couldn't understand that. Try saying it another way.", 502);
    this.name = "AIParseError";
  }
}

/** Missing key or model id. The message is for the developer running the app. */
export const aiNotConfigured = (what: string) =>
  new ApiError("NOT_IMPLEMENTED", `AI is not set up yet: ${what} See .env.example.`, 501);

/** Maps an HTTP status from a provider SDK to an error that is safe to show. */
export function aiUnavailable(status: number | undefined, env = { key: "the API key", model: "AI_MODEL" }): ApiError {
  if (status === 401 || status === 403) return aiNotConfigured(`${env.key} was rejected.`);
  if (status === 404) return aiNotConfigured(`${env.model} is not a model this key can use.`);
  if (status === 429) return new ApiError("RATE_LIMITED", "Our AI is busy right now. Try again in a minute.", 429);
  return new ApiError("INTERNAL", "Our AI is not responding. Try again in a moment.", 503);
}
