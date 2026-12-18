/**
 * Server-only database client & store factory (Arpita · D4).
 * Uses MemoryDb when DB_MODE !== "supabase", or Supabase service-role client otherwise.
 */
import type { SyntheticDataset } from "../../../scripts/generate-synthetic";
import { MemoryDb } from "./memory";
import { createSupabaseAdminClient, SupabaseDb } from "./supabase";
import type { DbStore } from "./types";

if (typeof window !== "undefined" && !process.env.VITEST) {
  throw new Error("src/lib/db/client.ts is server-only and must never be imported in client components.");
}

const globalForDb = globalThis as typeof globalThis & {
  __swiggyCampusMemoryDb?: MemoryDb;
  __swiggyCampusSupabaseDb?: SupabaseDb;
};

export function getSupabaseAdminClient() {
  return createSupabaseAdminClient();
}

export function getDb(): DbStore {
  if (process.env.DB_MODE === "supabase") {
    if (!globalForDb.__swiggyCampusSupabaseDb) {
      globalForDb.__swiggyCampusSupabaseDb = new SupabaseDb();
    }
    return globalForDb.__swiggyCampusSupabaseDb;
  }

  if (!globalForDb.__swiggyCampusMemoryDb) {
    globalForDb.__swiggyCampusMemoryDb = new MemoryDb();
  }
  return globalForDb.__swiggyCampusMemoryDb;
}

export function resetMemoryDb(initial?: SyntheticDataset): MemoryDb {
  const db = new MemoryDb(initial);
  globalForDb.__swiggyCampusMemoryDb = db;
  return db;
}
