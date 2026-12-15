/** What every AI provider implements. Keep SDK types out of here so providers stay swappable (D-002). */
export type AIImage = { base64: string; mime: "image/png" | "image/jpeg" | "image/webp" };

export type AIRequest = {
  system: string;
  user: string;
  /** JSON Schema of the answer. Providers ask the model to follow it; provider.ts still validates with zod. */
  jsonSchema: Record<string, unknown>;
  temperature: number;
  image?: AIImage;
};

export type AIResult = { text: string; inputTokens: number | null; outputTokens: number | null };

export interface AIClient {
  readonly name: string;
  complete(req: AIRequest): Promise<AIResult>;
}

export const AI_TIMEOUT_MS = 20_000;
/** How long Gemini gets when a backup is waiting to take over. */
export const AI_TIMEOUT_WITH_BACKUP_MS = 8_000;
