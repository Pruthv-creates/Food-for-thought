import { RestaurantSearchQuery } from "@/contracts/swiggy";
import { ok, withErrors } from "@/lib/api/respond";
import { gatewayFor, geoParams } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request) =>
  ok(await gatewayFor(req).searchRestaurants(RestaurantSearchQuery.parse(geoParams(req)))),
);
