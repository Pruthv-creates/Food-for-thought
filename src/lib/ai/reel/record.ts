/**
 * reel_matches rows (PRD 7). In memory until src/lib/db exists; then only this file changes.
 * Never holds the image, the caption or the link.
 */
import { randomUUID } from "node:crypto";
import type { ReelMatch } from "@/contracts/ai";
import type { Persona } from "@/contracts/common";

export type ReelInputKind = "screenshot" | "link" | "caption";
export type ReelMatchRow = {
  id: string;
  user_id: Persona;
  input_kind: ReelInputKind;
  outcome: ReelMatch["outcome"];
  dish_name: string | null;
  restaurant_name: string | null;
  confidence: number;
  created_at: string;
};

const MAX_ROWS = 500;
const rows = () => {
  const g = globalThis as typeof globalThis & { __reelMatches?: ReelMatchRow[] };
  return (g.__reelMatches ??= []);
};

export async function recordReelMatch(persona: Persona, inputKind: ReelInputKind, m: ReelMatch): Promise<void> {
  const all = rows();
  all.push({
    id: randomUUID(),
    user_id: persona,
    input_kind: inputKind,
    outcome: m.outcome,
    dish_name: m.dishName,
    restaurant_name: m.restaurantName,
    confidence: m.confidence,
    created_at: new Date().toISOString(),
  });
  if (all.length > MAX_ROWS) all.splice(0, all.length - MAX_ROWS);
}

export const listReelMatches = (): readonly ReelMatchRow[] => rows();
