import { getPersona } from "@/lib/api/persona";
import { ok, withErrors } from "@/lib/api/respond";
import { skipMealForPersona } from "@/lib/engine/wallet/service";

export const POST = withErrors(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const persona = getPersona(req);
    const { id } = await ctx.params;
    const result = await skipMealForPersona(persona, id);
    return ok(result);
  },
);
