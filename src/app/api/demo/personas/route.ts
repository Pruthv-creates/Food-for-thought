import { ok, withErrors } from "@/lib/api/respond";
import { listPersonaSummaries } from "@/lib/db";

export const GET = withErrors(async () => {
  const personas = await listPersonaSummaries();
  return ok(personas);
});
