import { SwiggyStatus } from "@/contracts/swiggy";
import { ok, withErrors } from "@/lib/api/respond";
import { getPersona } from "@/lib/api/persona";
import { swiggyMode } from "@/lib/swiggy/gateway";
import { connectAll } from "@/lib/swiggy/mcp/client";

/** Live mode connects to each server first, so `tools` holds the real tool count per server. */
export const GET = withErrors(async (req: Request) => {
  getPersona(req); // reads the request, so this route is rendered per request
  const mode = swiggyMode();
  return ok(SwiggyStatus.parse({ mode, ...(mode === "live" ? await connectAll() : { connected: true, lastError: null, tools: {} }) }));
});
