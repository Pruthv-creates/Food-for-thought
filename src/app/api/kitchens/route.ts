import { connection } from "next/server";
import { z } from "zod";
import { KitchenStatus } from "@/contracts/engine";
import { ok, parseBody, withErrors } from "@/lib/api/respond";
import { getDb, toKitchenContract } from "@/lib/db";
import { patchKitchenWithRules } from "@/lib/engine/ops/service";

const CreateKitchenBody = z.object({
  name: z.string().min(2).max(120),
  fssaiNumber: z.string().min(8).max(20).nullable().optional(),
  licenceTier: z.enum(["basic", "state"]).nullable().optional(),
  dailyCap: z.number().int().min(10).max(1000).default(100),
});

const PatchKitchenBody = z.object({
  id: z.string().min(1),
  status: KitchenStatus.optional(),
  fssaiNumber: z.string().min(8).max(20).nullable().optional(),
  licenceTier: z.enum(["basic", "state"]).nullable().optional(),
  dailyCap: z.number().int().min(10).max(1000).optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  safetyComplaints7d: z.number().int().min(0).max(50).optional(),
});

export const GET = withErrors(async () => {
  await connection();
  const kitchens = await getDb().listKitchens();
  return ok(kitchens.map(toKitchenContract));
});

export const POST = withErrors(async (req: Request) => {
  const body = await parseBody(req, CreateKitchenBody);
  const created = await getDb().createKitchen({
    name: body.name,
    fssaiNumber: body.fssaiNumber ?? null,
    licenceTier: body.licenceTier ?? null,
    status: "applied",
    dailyCap: body.dailyCap,
    rating: null,
    safetyComplaints7d: 0,
    isSynthetic: false,
  });
  return ok(toKitchenContract(created), { status: 201 });
});

export const PATCH = withErrors(async (req: Request) => {
  const body = await parseBody(req, PatchKitchenBody);
  const updated = await patchKitchenWithRules({
    id: body.id,
    nextStatus: body.status,
    fssaiNumber: body.fssaiNumber,
    licenceTier: body.licenceTier,
    dailyCap: body.dailyCap,
    rating: body.rating,
    safetyComplaints7d: body.safetyComplaints7d,
  });
  return ok(updated);
});
