import { z } from "zod";
import { ErrorCode, Persona } from "@/contracts/common";
import { ApiError, ok, withErrors } from "@/lib/api/respond";
import { getPersona } from "@/lib/api/persona";
import { personaIds } from "./demo";
import { Problem, check } from "./core";
import { sweep } from "./windows";
import { pools, close } from "./pools";

type Input = { uid: string; id: string; body: unknown; query: URLSearchParams };
const codes: Record<string, ErrorCode> = {
  STALE_CART: "CONFIRM_TOKEN_INVALID",
  RATE_LIMIT: "RATE_LIMITED",
  CUTOFF_PASSED: "CUTOFF_PASSED",
  NOT_FOUND: "NOT_FOUND",
};
export function endpoint(handle: (input: Input) => unknown) {
  return withErrors(async (req) => {
    try {
      const header = req.headers.get("x-persona");
      if (header !== null) Persona.parse(header.trim().toLowerCase());
      const uid = personaIds[getPersona(req)];
      check(uid !== personaIds.admin, "ADMIN_COUNTS_ONLY", 403);
      const url = new URL(req.url);
      const id = z
        .string()
        .max(120)
        .parse(url.pathname.split("/")[3] ?? "");
      const body: unknown =
        req.method === "POST" ? JSON.parse((await req.text()) || "{}") : {};
      z.record(z.string(), z.unknown()).parse(body);
      sweep();
      for (const p of pools.values())
        if (p.status === "open" && Date.now() >= p.expires) close(p);
      return ok(handle({ uid, id, body, query: url.searchParams }), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (e) {
      if (e instanceof SyntaxError)
        throw new ApiError("BAD_REQUEST", "Body must be valid JSON");
      if (!(e instanceof Problem)) throw e;
      const code =
        codes[e.code] ??
        (e.status === 403
          ? "UNAUTHORIZED"
          : e.status === 409
            ? "CONFLICT"
            : "BAD_REQUEST");
      throw new ApiError(
        code,
        e.code === "CUTOFF_PASSED"
          ? "This window has closed."
          : e.code.replaceAll("_", " ").toLowerCase(),
        e.status,
        { reason: e.code, ...e.extra },
      );
    }
  });
}
