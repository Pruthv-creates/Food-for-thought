import { SwiggyStatus } from "@/contracts/swiggy";
import { ok, withErrors } from "@/lib/api/respond";
import { getPersona } from "@/lib/api/persona";
import { swiggyMode } from "@/lib/swiggy/gateway";

export const GET = withErrors(async (req: Request) => {
  getPersona(req); // reads the request, so this route is rendered per request
  const mode = swiggyMode();
  return ok(SwiggyStatus.parse({ mode, connected: mode === "mock", lastError: null, tools: {} }));
});
