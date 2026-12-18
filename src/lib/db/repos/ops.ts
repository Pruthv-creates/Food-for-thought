import { getDb } from "../client";
import type { DbReelMatch } from "../types";

export async function recordReelMatch(match: Omit<DbReelMatch, "id" | "createdAt">) {
  return getDb().recordReelMatch(match);
}

export async function listDropPoints() {
  return getDb().listDropPoints();
}

export async function listHostels() {
  return getDb().listHostels();
}
