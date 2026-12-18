import { RankedQuery } from "@/contracts/engine";
import { getPersona } from "@/lib/api/persona";
import { ok, withErrors } from "@/lib/api/respond";
import { getRankedDishes } from "@/lib/engine/ranking/service";

export const GET = withErrors(async (req: Request) => {
  const persona = getPersona(req);
  const sp = new URL(req.url).searchParams;
  const rawMeal = sp.get("meal");
  const normalizedMeal =
    rawMeal === null ? true : rawMeal === "false" || rawMeal === "0" ? false : true;

  const parsed = RankedQuery.parse({
    diet: sp.get("diet") ?? undefined,
    maxPrice: sp.get("maxPrice") ?? undefined,
    meal: normalizedMeal,
    limit: sp.get("limit") ?? undefined,
  });

  const data = await getRankedDishes({
    persona,
    diet: parsed.diet,
    maxPriceRupees: parsed.maxPrice,
    meal: parsed.meal,
    limit: parsed.limit,
  });
  return ok(data);
});
