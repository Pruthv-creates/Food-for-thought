import { z } from "zod";
import { ok, parseQuery, withErrors } from "@/lib/api/respond";
import { getAdminCampusReport } from "@/lib/engine/ops/service";

const AdminReportQuery = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const GET = withErrors(async (req: Request) => {
  const { month } = parseQuery(req, AdminReportQuery);
  const report = await getAdminCampusReport(month);
  return ok(report);
});
