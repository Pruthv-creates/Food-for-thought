import { getPersona } from "@/lib/api/persona";
import { ok, withErrors } from "@/lib/api/respond";
import { getWalletLedgerForPersona } from "@/lib/engine/wallet/service";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const ledger = await getWalletLedgerForPersona(persona);
  return ok(ledger);
});
