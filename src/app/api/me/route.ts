import { UpdateProfileRequest } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { getUserForPersona, toUserProfile, updatePersonaProfile } from "@/lib/db";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const user = await getUserForPersona(persona);
  return ok(toUserProfile(user));
});

export const PATCH = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, UpdateProfileRequest);
  const updated = await updatePersonaProfile(persona, body);
  return ok(updated);
});
