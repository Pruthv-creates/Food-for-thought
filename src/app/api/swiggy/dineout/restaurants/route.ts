import { DineoutSearchQuery } from "@/contracts/swiggy";
import { ok, withErrors } from "@/lib/api/respond";
import { gatewayFor, geoParams } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request) =>
  ok(await gatewayFor(req).dineoutSearch(DineoutSearchQuery.parse(geoParams(req)))),
);
