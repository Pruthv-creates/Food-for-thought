/**
 * Shared primitives for every API contract.
 * Owner: shared (seeded by Pruthvi). Changes need a DECISIONS.md entry.
 * Money is ALWAYS integer paise (D-008).
 */
import { z } from "zod";

export const Paise = z.number().int();
export type Paise = z.infer<typeof Paise>;

/** ISO 8601 timestamp string, e.g. 2026-12-15T13:00:00+05:30 */
export const IsoDateTime = z.string().min(10);
/** Calendar date YYYY-MM-DD */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const Persona = z.enum(["riya", "kabir", "meera", "ops", "admin"]);
export type Persona = z.infer<typeof Persona>;

export const Diet = z.enum(["veg", "jain", "egg", "nonveg", "vegan", "other"]);
export type Diet = z.infer<typeof Diet>;

export const ResidenceType = z.enum([
  "family",
  "hostel_mess",
  "hostel_no_mess",
  "pg_meals",
  "pg_no_meals",
  "flat",
]);
export type ResidenceType = z.infer<typeof ResidenceType>;

export const LatLng = z.object({ lat: z.number(), lng: z.number() });
export type LatLng = z.infer<typeof LatLng>;

/** Query-string coordinates (strings coerced to numbers). */
export const LatLngQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const ApiErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;

export const ApiErr = z.object({ ok: z.literal(false), error: ApiErrorBody });
export type ApiErr = z.infer<typeof ApiErr>;

export const apiOk = <T extends z.ZodType>(data: T) =>
  z.object({ ok: z.literal(true), data });

export const apiResponse = <T extends z.ZodType>(data: T) =>
  z.union([apiOk(data), ApiErr]);

export type ApiOk<T> = { ok: true; data: T };
export type ApiResponse<T> = ApiOk<T> | ApiErr;

export const PageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});

/** Error codes used across domains. Add new ones here (with a DECISIONS.md entry). */
export const ErrorCode = z.enum([
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "UNAUTHORIZED",
  "INTERNAL",
  "NOT_IMPLEMENTED",
  "SWIGGY_UNAVAILABLE",
  "CONFIRM_TOKEN_INVALID",
  "CUTOFF_PASSED",
  "PICKS_CLOSED",
  "BUDGET_EXCEEDED",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;
