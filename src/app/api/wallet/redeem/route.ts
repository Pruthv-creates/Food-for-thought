import { RedeemRequest } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { redeemWalletForPersona } from "@/lib/engine/wallet/service";

export const POST = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const body = await parseBody(req, RedeemRequest);
  const result = await redeemWalletForPersona(persona, body);
  return ok(result);
});
