import { ReelTextRequest } from "@/contracts/ai";
import { getPersona } from "@/lib/api/persona";
import { ApiError, ok, parseBody, withErrors } from "@/lib/api/respond";
import { createRateLimiter } from "@/lib/ai/rateLimit";
import { MAX_IMAGE_BYTES, imageType, matchReel, type ReelRequest } from "@/lib/ai/reel";
import { gatewayFor } from "@/lib/swiggy/http";
import { campus } from "@/lib/swiggy/mock/fixtures";

const limitReels = createRateLimiter(10, 60_000);
/** Changing a filter needs no AI. */
const limitFilters = createRateLimiter(30, 60_000);
const tooBig = () => new ApiError("BAD_REQUEST", "That image is over 5 MB. Try a smaller screenshot.", 413);

/**
 * Multipart (`image`, optional `caption`, `diet`, `healthier`) or JSON `{ link?, caption?, dish?, seen?, diet?, healthier? }` → ReelMatch.
 * The image is never written anywhere: it goes from this request's memory to the AI and is dropped.
 */
export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const input: ReelRequest = req.headers.get("content-type")?.includes("multipart/form-data") ? await readForm(req) : await parseBody(req, ReelTextRequest);
  (input.seen ? limitFilters : limitReels)(persona);
  return ok(await matchReel(input, { persona, gw: gatewayFor(req), at: campus() }));
});

async function readForm(req: Request): Promise<ReelRequest> {
  // Refuse before reading when the browser already says it is too big (100 KB allowed for the form itself).
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 100_000) throw tooBig();
  const form = await req.formData().catch(() => {
    throw new ApiError("BAD_REQUEST", "The upload could not be read.", 400);
  });
  const { caption, diet } = ReelTextRequest.pick({ caption: true, diet: true }).parse({ caption: form.get("caption") || undefined, diet: form.get("diet") || undefined });
  const file = form.get("image");
  if (!(file instanceof File) || !file.size) throw new ApiError("BAD_REQUEST", "Attach the screenshot as `image`.", 400);
  if (file.size > MAX_IMAGE_BYTES) throw tooBig();
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = imageType(bytes);
  if (!mime) throw new ApiError("BAD_REQUEST", "Use a JPG, PNG or WebP screenshot.", 415);
  return { image: { base64: bytes.toString("base64"), mime }, caption, diet, healthier: form.get("healthier") === "true" };
}
