/** Reel to Order: screenshot, caption, dish name or an earlier reading → ReelMatch. The image lives only in this request's memory. */
import { ReelMatch, type ReelSeen } from "@/contracts/ai";
import type { Diet, Persona } from "@/contracts/common";
import { ApiError } from "@/lib/api/respond";
import type { AIClient, AIImage } from "../types";
import { clean, extractReel, typedDish, type ReelExtraction } from "./extract";
import { recordReelMatch, type ReelInputKind } from "./record";
import { resolveReel, type ReelContext } from "./resolve";

export { MAX_IMAGE_BYTES, imageType } from "./image";

/** PRD section 3. Used when the request does not carry the saved diet, until GET /api/me exists (Arpita). */
const PERSONA_DIET: Record<Persona, Diet> = { riya: "veg", kabir: "nonveg", meera: "jain", ops: "nonveg", admin: "nonveg" };

export type ReelRequest = { image?: AIImage; caption?: string; link?: string; dish?: string; diet?: Diet; healthier?: boolean; seen?: ReelSeen };

export async function matchReel(
  req: ReelRequest,
  { persona, diet = req.diet ?? PERSONA_DIET[persona], client, ...ctx }: Omit<ReelContext, "diet" | "healthier"> & { persona: Persona; diet?: Diet; client?: AIClient },
): Promise<ReelMatch> {
  const started = performance.now();
  const kind: ReelInputKind = req.image ? "screenshot" : req.caption || req.dish ? "caption" : "link";
  let seen: ReelExtraction;
  if (req.seen) seen = clean(req.seen);
  else if (req.image) seen = await extractReel(req, client);
  else if (req.dish) seen = typedDish(req.dish);
  else if (req.caption) seen = await extractReel(req, client);
  else if (req.link) seen = { ...typedDish(""), confidence: 0 }; // We don't open links, so there is nothing to read yet.
  else throw new ApiError("BAD_REQUEST", "Add a screenshot, a caption or a dish name.", 400);

  const match = ReelMatch.parse({ ...(await resolveReel(seen, { ...ctx, diet, healthier: req.healthier })), seen });
  if (!req.seen) await recordReelMatch(persona, kind, match); // changing a filter is not another reel
  console.info(JSON.stringify({ event: "reel_match", kind, refilter: Boolean(req.seen), outcome: match.outcome, confidence: match.confidence, ms: Math.round(performance.now() - started) }));
  return match;
}
