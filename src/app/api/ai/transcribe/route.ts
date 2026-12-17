import { TranscribeLang, type Transcript } from "@/contracts/ai";
import { getPersona } from "@/lib/api/persona";
import { ApiError, ok, withErrors } from "@/lib/api/respond";
import { createRateLimiter } from "@/lib/ai/rateLimit";
import { MAX_AUDIO_BYTES, transcribe } from "@/lib/ai/transcribe";

const limit = createRateLimiter(10, 60_000);
const tooLong = () => new ApiError("BAD_REQUEST", "That recording is too long. Try a shorter one.", 413);

/** Multipart `audio` (up to 2 MB) and `lang` (hi | en) → `{ text }`. The recording is never stored. */
export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES + 10_000) throw tooLong();
  const form = await req.formData().catch(() => {
    throw new ApiError("BAD_REQUEST", "The recording could not be read.", 400);
  });
  const lang = TranscribeLang.parse(form.get("lang") ?? "hi");
  const audio = form.get("audio");
  if (!(audio instanceof File) || !audio.size || !/^audio\/(webm|mp4|ogg|wav|mpeg)\b/.test(audio.type)) throw new ApiError("BAD_REQUEST", "Attach the recording as `audio`.", 400);
  if (audio.size > MAX_AUDIO_BYTES) throw tooLong();
  limit(persona);
  const answer: Transcript = { text: await transcribe(audio, lang) };
  return ok(answer);
});
