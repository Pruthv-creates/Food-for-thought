import { OrderListQuery, PlaceOrderRequest } from "@/contracts/swiggy";
import { ok, parseBody, parseQuery, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

/** Order history, newest first (`?limit=20`). */
export const GET = withErrors(async (req: Request) => ok(await gatewayFor(req).listOrders(parseQuery(req, OrderListQuery))));

/**
 * Place the current cart. Needs the cart's `confirmToken` (409 CONFIRM_TOKEN_INVALID if the cart changed).
 * Mock mode always returns a demo order (`isDemo: true`). Retrying with the same token returns the same order.
 */
export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, PlaceOrderRequest);
  return ok(await gatewayFor(req).placeOrder(body), { status: 201 });
});
