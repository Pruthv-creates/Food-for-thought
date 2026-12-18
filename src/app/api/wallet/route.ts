import { getPersona } from "@/lib/api/persona";
import { ok, withErrors } from "@/lib/api/respond";
import { getWalletSummaryForPersona } from "@/lib/engine/wallet/service";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const summary = await getWalletSummaryForPersona(persona);
  return ok(summary);
});
