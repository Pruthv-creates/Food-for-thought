import { z } from "zod";
import { EconomicsScenario } from "@/contracts/engine";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { perOrder } from "@/lib/engine/economics/compute";

const EconomicsQuery = z.object({
  scenario: EconomicsScenario.default("pass"),
  foodPaise: z.coerce.number().int().min(100).max(500000).default(11000),
  batchSize: z.coerce.number().int().min(1).max(100).optional(),
  membersInPool: z.coerce.number().int().min(1).max(40).optional(),
  commissionRate: z.coerce.number().min(0.05).max(0.4).optional(),
  singleDeliveryPaise: z.coerce.number().int().min(500).max(10000).optional(),
});

export const GET = withErrors(async (req: Request) => {
  const q = parseQuery(req, EconomicsQuery);
  const breakdown = perOrder({
    scenario: q.scenario,
    foodPaise: q.foodPaise,
    batchSize: q.batchSize,
    membersInPool: q.membersInPool,
    commissionRateOverride: q.commissionRate,
    singleDeliveryPaiseOverride: q.singleDeliveryPaise,
  });
  return ok(breakdown);
});
