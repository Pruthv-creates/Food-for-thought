import { ok, withErrors } from "@/lib/api/respond";
import { getPersona } from "@/lib/api/persona";

export const GET = withErrors(async (req: Request) =>
  ok({
    status: "ok",
    persona: getPersona(req),
    swiggyMode: process.env.SWIGGY_MODE === "live" ? "live" : "mock",
    time: new Date().toISOString(),
  }),
);
