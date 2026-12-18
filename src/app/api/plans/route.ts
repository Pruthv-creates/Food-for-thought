import { ok, withErrors } from "@/lib/api/respond";
import { listPlans, toPlanContract } from "@/lib/db";

export const GET = withErrors(async () => {
  const plans = await listPlans();
  return ok(plans.map(toPlanContract));
});
