import { connection } from "next/server";
import { ok, withErrors } from "@/lib/api/respond";
import { getOpsDashboardData } from "@/lib/engine/ops/service";

export const GET = withErrors(async () => {
  await connection();
  const data = await getOpsDashboardData();
  return ok(data);
});
