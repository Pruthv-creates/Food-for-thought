import type { Kitchen } from "@/contracts/engine";
import { getDb } from "../client";
import type { DbDish, DbKitchen } from "../types";

export function toKitchenContract(k: DbKitchen): Kitchen {
  return {
    id: k.id,
    name: k.name,
    fssaiNumber: k.fssaiNumber,
    licenceTier: k.licenceTier,
    status: k.status,
    dailyCap: k.dailyCap,
    rating: k.rating,
  };
}

export async function listKitchenDishes(): Promise<DbDish[]> {
  return getDb().listDishes();
}

export async function listAllKitchens(): Promise<DbKitchen[]> {
  return getDb().listKitchens();
}
