import { DineoutBookRequest } from "@/contracts/swiggy";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, DineoutBookRequest);
  return ok(await gatewayFor(req).dineoutBook(body), { status: 201 });
});
