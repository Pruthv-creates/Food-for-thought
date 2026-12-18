import { z } from "zod";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { monthly } from "@/lib/engine/economics/compute";

const PilotQuery = z.object({
  subscribers: z.coerce.number().int().min(1).max(10000).default(250),
  mealsPerSubscriber: z.coerce.number().int().min(1).max(60).default(32),
  windowsPerDay: z.coerce.number().int().min(0).max(10).default(2),
  ordersPerWindow: z.coerce.number().int().min(1).max(100).default(15),
  poolsPerDay: z.coerce.number().int().min(0).max(50).default(6),
  campuses: z.coerce.number().int().min(1).max(100).default(10),
});

export const GET = withErrors(async (req: Request) => {
  const q = parseQuery(req, PilotQuery);
  const result = monthly(q);
  return ok(result);
});
