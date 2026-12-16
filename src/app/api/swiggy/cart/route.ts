import { CartUpdate } from "@/contracts/swiggy";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

/** Read the persona's cart. */
export const GET = withErrors(async (req: Request) => ok(await gatewayFor(req).getCart()));

/** Set quantities: `{ items: [{ itemId, restaurantId, quantity }] }`. Quantity 0 removes the item. */
export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, CartUpdate);
  return ok(await gatewayFor(req).updateCart(body.items));
});

/** Empty the cart. */
export const DELETE = withErrors(async (req: Request) => ok(await gatewayFor(req).flushCart()));
