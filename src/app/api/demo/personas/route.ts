import { connection } from "next/server";
import { ok, withErrors } from "@/lib/api/respond";
import { listPersonaSummaries } from "@/lib/db";

export const GET = withErrors(async () => {
  await connection();
  const personas = await listPersonaSummaries();
  return ok(personas);
});
