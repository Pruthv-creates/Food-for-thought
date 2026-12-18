import { connection } from "next/server";
import { z } from "zod";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { getCanteenOverview, setCanteenOnline } from "@/lib/engine/canteen/service";

const PatchCanteenBody = z.object({
  online: z.boolean(),
});

export const GET = withErrors(async () => {
  await connection();
  const data = await getCanteenOverview();
  return ok(data);
});

export const PATCH = withErrors(async (req: Request) => {
  const body = await parseBody(req, PatchCanteenBody);
  return ok(setCanteenOnline(body.online));
});
