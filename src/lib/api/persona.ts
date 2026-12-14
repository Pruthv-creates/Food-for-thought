/**
 * Demo "auth": the UI sends header `x-persona` (D-005). No real login in the prototype.
 */
import { Persona } from "@/contracts/common";

export const PERSONA_HEADER = "x-persona";
export const DEFAULT_PERSONA: Persona = "riya";

export function getPersona(req: Request): Persona {
  const raw = req.headers.get(PERSONA_HEADER)?.trim().toLowerCase();
  const parsed = Persona.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_PERSONA;
}
