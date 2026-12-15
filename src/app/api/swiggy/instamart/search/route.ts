import { InstamartSearchQuery } from "@/contracts/swiggy";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request) =>
  ok(await gatewayFor(req).instamartSearch(parseQuery(req, InstamartSearchQuery))),
);
