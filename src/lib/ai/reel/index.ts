/** Reel to Order: screenshot, caption or dish name → ReelMatch. The image lives only in this request's memory. */
import { ReelMatch } from "@/contracts/ai";
import type { Diet, Persona } from "@/contracts/common";
import { ApiError } from "@/lib/api/respond";
import type { AIClient, AIImage } from "../types";
import { extractReel, typedDish, type ReelExtraction } from "./extract";
import { recordReelMatch, type ReelInputKind } from "./record";
import { resolveReel, type ReelContext } from "./resolve";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** PRD section 3. Until GET /api/me exists (Arpita), the persona decides the diet. */
const PERSONA_DIET: Record<Persona, Diet> = { riya: "veg", kabir: "nonveg", meera: "jain", ops: "nonveg", admin: "nonveg" };

export type ReelRequest = { image?: AIImage; caption?: string; link?: string; dish?: string };

export async function matchReel(
  req: ReelRequest,
  { persona, diet = PERSONA_DIET[persona], client, ...ctx }: Omit<ReelContext, "diet"> & { persona: Persona; diet?: Diet; client?: AIClient },
): Promise<ReelMatch> {
  const started = performance.now();
  const kind: ReelInputKind = req.image ? "screenshot" : req.caption || req.dish ? "caption" : "link";
  let seen: ReelExtraction;
  if (req.image) seen = await extractReel(req, client);
  else if (req.dish) seen = typedDish(req.dish);
  else if (req.caption) seen = await extractReel(req, client);
  else if (req.link) seen = { ...typedDish(""), confidence: 0 }; // We don't open links, so there is nothing to read yet.
  else throw new ApiError("BAD_REQUEST", "Add a screenshot, a caption or a dish name.", 400);

  const match = ReelMatch.parse(await resolveReel(seen, { ...ctx, diet }));
  await recordReelMatch(persona, kind, match);
  console.info(JSON.stringify({ event: "reel_match", kind, outcome: match.outcome, confidence: match.confidence, ms: Math.round(performance.now() - started) }));
  return match;
}

/** Trusts the file's first bytes, not its name or the type the browser sent. */
export function imageType(bytes: Uint8Array): AIImage["mime"] | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
