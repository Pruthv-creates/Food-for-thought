import { connection } from "next/server";
import { ok, withErrors } from "@/lib/api/respond";
import { listDropPoints } from "@/lib/db";

export const GET = withErrors(async () => {
  await connection();
  const points = await listDropPoints();
  return ok(points);
});
