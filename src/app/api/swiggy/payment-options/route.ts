import { ok, withErrors } from "@/lib/api/respond";
import { gatewayFor } from "@/lib/swiggy/http";

export const GET = withErrors(async (req: Request) => ok(await gatewayFor(req).getPaymentOptions()));
