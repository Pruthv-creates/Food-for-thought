/**
 * Speech → text on our server, for browsers whose own speech recognition is missing or can't connect (D-029).
 * The recording lives only in this request's memory: it goes to Groq and is dropped. Server-only.
 */
import { ApiError } from "@/lib/api/respond";
import { aiNotConfigured, aiUnavailable } from "./errors";

export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
/** Each model has its own daily limit on a free key, so the second one doubles what we have. */
const MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"];
/** Words to expect, which stops "Jain" becoming "gen". No numbers: a hint must never put a budget in someone's mouth. */
const HINT = "Food order: लोग, per head, veg, non-veg, Jain, vegan, high protein, paneer, biryani, lunch, dinner, hostel gate, college gate.";

export async function transcribe(audio: File, lang: "hi" | "en"): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (process.env.AI_PROVIDER === "stub") throw new ApiError("NOT_IMPLEMENTED", "Voice in this browser is off in test mode. Use Chrome, or type instead.", 501);
  if (!apiKey) throw aiNotConfigured("voice in this browser needs GROQ_API_KEY. Use Chrome, or type instead.");
  const { default: Groq } = await import("groq-sdk");
  const client = new Groq({ apiKey, timeout: 15_000, maxRetries: 0 });
  const started = performance.now();
  const type = audio.type.split(";")[0];
  const file = new File([audio], `speech.${type.split("/")[1]}`, { type }); // Groq reads the format from the file name
  let status: number | undefined;
  for (const model of MODELS) {
    try {
      const { text } = await client.audio.transcriptions.create({ file, model, language: lang, prompt: HINT, temperature: 0 });
      console.info(JSON.stringify({ event: "transcribe", model, bytes: audio.size, ms: Math.round(performance.now() - started) })); // never the words
      return tidy(text);
    } catch (e) {
      if (!(e instanceof Groq.APIError)) throw e;
      console.error(JSON.stringify({ event: "ai_error", provider: "groq", model, status: e.status ?? null, type: e.name }));
      if (e.status === 400) throw new ApiError("BAD_REQUEST", "That recording could not be read. Try again, or type instead.", 400);
      status = e.status;
    }
  }
  throw aiUnavailable(status, { key: "GROQ_API_KEY", model: "The speech model" });
}

/** Whisper sometimes leaves its own markers in the text. */
export const tidy = (text: string) => text.replace(/<\|[^|]*\|>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
