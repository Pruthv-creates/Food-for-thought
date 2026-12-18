import type { WalletEntry } from "@/contracts/engine";
import { getDb } from "../client";
import type { DbWalletEntry } from "../types";

export function toWalletContract(entry: DbWalletEntry): WalletEntry {
  return {
    id: entry.id,
    amountPaise: entry.amountPaise,
    kind: entry.kind,
    refId: entry.refId,
    expiresAt: entry.expiresAt,
    createdAt: entry.createdAt,
  };
}

export async function listUserWallet(userId: string): Promise<DbWalletEntry[]> {
  return getDb().listWalletEntries(userId);
}

export async function appendWalletEntry(entry: Omit<DbWalletEntry, "id">): Promise<DbWalletEntry> {
  return getDb().appendWalletEntry(entry);
}
