import type { Persona } from "@/contracts/common";
import type { RedeemRequest, RedeemResult, SkipResult, WalletEntry, WalletSummary } from "@/contracts/engine";
import { ApiError } from "@/lib/api/respond";
import { getDb, getUserForPersona, toWalletContract, type DbWalletEntry } from "@/lib/db";
import { addDays, isoWeekFromDate, toIstDateString } from "@/lib/engine/plans/service";
import type { z } from "zod";

const CREDIT_EXPIRY_DAYS = 60;
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

interface CreditLot {
  id: string;
  remainingPaise: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface FifoEvaluation {
  balancePaise: number;
  unexpiredLots: CreditLot[];
  newlyExpiredLots: Array<{ lotId: string; amountPaise: number; expiredAt: string }>;
}

/**
 * Evaluates an append-only wallet ledger chronologically using FIFO consumption
 * of oldest non-expired credits first.
 */
export function evaluateFifoLedger(entries: DbWalletEntry[], now = new Date()): FifoEvaluation {
  const sorted = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const lots: CreditLot[] = [];
  const recordedExpiryRefs = new Set(
    sorted.filter((e) => e.kind === "expire" && e.refId).map((e) => e.refId as string),
  );
  const newlyExpiredLots: Array<{ lotId: string; amountPaise: number; expiredAt: string }> = [];

  const expireBefore = (cutoffMs: number) => {
    for (const lot of lots) {
      if (lot.remainingPaise <= 0 || !lot.expiresAt) continue;
      const expMs = new Date(lot.expiresAt).getTime();
      if (expMs <= cutoffMs) {
        if (!recordedExpiryRefs.has(lot.id)) {
          newlyExpiredLots.push({
            lotId: lot.id,
            amountPaise: lot.remainingPaise,
            expiredAt: lot.expiresAt,
          });
          recordedExpiryRefs.add(lot.id);
        }
        lot.remainingPaise = 0;
      }
    }
  };

  for (const entry of sorted) {
    const entryMs = new Date(entry.createdAt).getTime();
    // Expire any credits that lapsed before this event occurred
    expireBefore(entryMs);

    if (entry.kind === "boost" && entry.metadata?.instantApplied === true) {
      // Instant Dineout boost is consumed on that order and does not add spendable balance
      continue;
    }

    if (entry.amountPaise > 0) {
      lots.push({
        id: entry.id,
        remainingPaise: entry.amountPaise,
        expiresAt: entry.expiresAt,
        createdAt: entry.createdAt,
      });
    } else if (entry.amountPaise < 0) {
      if (entry.kind === "expire" && entry.refId) {
        const target = lots.find((l) => l.id === entry.refId);
        if (target) {
          target.remainingPaise = Math.max(0, target.remainingPaise + entry.amountPaise);
        }
        continue;
      }

      // FIFO consume oldest active lots first
      let toConsume = Math.abs(entry.amountPaise);
      for (const lot of lots) {
        if (toConsume <= 0) break;
        if (lot.remainingPaise <= 0) continue;
        const take = Math.min(lot.remainingPaise, toConsume);
        lot.remainingPaise -= take;
        toConsume -= take;
      }
    }
  }

  // Finally expire anything past `now`
  expireBefore(now.getTime());

  const unexpiredLots = lots.filter((l) => l.remainingPaise > 0);
  const balancePaise = unexpiredLots.reduce((sum, l) => sum + l.remainingPaise, 0);

  return { balancePaise, unexpiredLots, newlyExpiredLots };
}

export async function expireCredits(userId: string, now = new Date()): Promise<DbWalletEntry[]> {
  const db = getDb();
  const entries = await db.listWalletEntries(userId);
  const evalResult = evaluateFifoLedger(entries, now);

  const appended: DbWalletEntry[] = [];
  for (const exp of evalResult.newlyExpiredLots) {
    const row = await db.appendWalletEntry({
      userId,
      amountPaise: -exp.amountPaise,
      kind: "expire",
      refId: exp.lotId,
      idempotencyKey: `expire:${exp.lotId}`,
      metadata: { reason: "60_day_expiry" },
      expiresAt: null,
      createdAt: exp.expiredAt,
      isSynthetic: false,
    });
    appended.push(row);
  }
  return appended;
}

export async function skipMealForPersona(
  persona: Persona,
  mealId: string,
  now = new Date(),
): Promise<SkipResult> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  const meal = await db.getPlanMealById(mealId);
  if (!meal || meal.userId !== user.id) {
    throw new ApiError("NOT_FOUND", `Meal not found: ${mealId}`, 404);
  }
  if (meal.status === "skipped" || meal.status === "late_skip") {
    throw new ApiError("CONFLICT", "Meal has already been skipped", 409);
  }
  if (meal.status !== "planned") {
    throw new ApiError("CONFLICT", `Cannot skip meal in status "${meal.status}"`, 409);
  }

  const slotMs = new Date(meal.slotStartsAt).getTime();
  const diffMs = slotMs - now.getTime();
  if (diffMs <= 0) {
    throw new ApiError("CONFLICT", "Cannot skip a meal after its slot has started", 409);
  }

  const isEarly = diffMs >= TWELVE_HOURS_MS;
  const kind: "skip_credit" | "late_skip_credit" = isEarly ? "skip_credit" : "late_skip_credit";
  const creditPaise = isEarly ? meal.pricePaise : Math.round(meal.pricePaise * 0.5);
  const newStatus = isEarly ? "skipped" : "late_skip";

  await db.updatePlanMeal(meal.id, {
    status: newStatus,
    skippedAt: now.toISOString(),
  });

  const createdDate = toIstDateString(now);
  const expiresAt = `${addDays(createdDate, CREDIT_EXPIRY_DAYS)}T23:59:59+05:30`;

  await db.appendWalletEntry({
    userId: user.id,
    amountPaise: creditPaise,
    kind,
    refId: meal.id,
    idempotencyKey: `skip:${meal.id}`,
    metadata: {
      mealDate: meal.date,
      slot: meal.slot,
      isEarly,
    },
    expiresAt,
    createdAt: now.toISOString(),
    isSynthetic: false,
  });

  // Check if this is the 5th (or more) skip in the meal's calendar week
  const week = isoWeekFromDate(meal.date);
  // Only this plan's meals: switching tiers marks the old plan's meals skipped too
  const planMeals = await db.listPlanMeals({ subscriptionId: meal.subscriptionId });
  const skipsThisWeek = planMeals.filter(
    (m) =>
      isoWeekFromDate(m.date) === week &&
      (m.status === "skipped" || m.status === "late_skip"),
  ).length;

  return {
    mealId: meal.id,
    creditPaise,
    kind,
    suggestSmallerPlan: skipsThisWeek >= 5,
  };
}

export async function getWalletSummaryForPersona(
  persona: Persona,
  now = new Date(),
): Promise<WalletSummary> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  await expireCredits(user.id, now);
  const entries = await db.listWalletEntries(user.id);
  const evalResult = evaluateFifoLedger(entries, now);

  const soonCutoffMs = now.getTime() + 14 * 86400000;
  const expiringLots = evalResult.unexpiredLots
    .filter((l) => l.expiresAt && new Date(l.expiresAt).getTime() <= soonCutoffMs)
    .sort((a, b) => (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));

  let expiringSoon: WalletSummary["expiringSoon"] = null;
  if (expiringLots.length > 0 && expiringLots[0].expiresAt) {
    const earliestDate = expiringLots[0].expiresAt.slice(0, 10);
    const sameWindowAmount = expiringLots
      .filter((l) => l.expiresAt && l.expiresAt.slice(0, 10) === earliestDate)
      .reduce((sum, l) => sum + l.remainingPaise, 0);
    expiringSoon = { amountPaise: sameWindowAmount, on: earliestDate };
  }

  return {
    balancePaise: evalResult.balancePaise,
    expiringSoon,
    nonCashable: true,
  };
}

export async function getWalletLedgerForPersona(
  persona: Persona,
  now = new Date(),
): Promise<WalletEntry[]> {
  const db = getDb();
  const user = await getUserForPersona(persona);
  await expireCredits(user.id, now);
  const entries = await db.listWalletEntries(user.id);
  return [...entries]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toWalletContract);
}

export async function redeemWalletForPersona(
  persona: Persona,
  input: z.infer<typeof RedeemRequest>,
  now = new Date(),
): Promise<RedeemResult> {
  const db = getDb();
  const user = await getUserForPersona(persona);

  const idemKey = `redeem:${user.id}:${input.idempotencyKey}`;
  const existing = await db.findWalletByIdempotencyKey(idemKey);
  if (existing && existing.metadata && typeof existing.metadata.result === "object" && existing.metadata.result !== null) {
    return existing.metadata.result as RedeemResult;
  }

  await expireCredits(user.id, now);
  const entries = await db.listWalletEntries(user.id);
  const { balancePaise } = evaluateFifoLedger(entries, now);

  // Max 50% of order can be covered by wallet credits
  const maxCoverPaise = Math.floor(input.orderAmountPaise * 0.5);
  const appliedPaise = Math.min(balancePaise, maxCoverPaise);

  const eligibleForBoost = input.target === "dineout" && (input.guests ?? 1) >= 3 && appliedPaise > 0;
  const boostPaise = eligibleForBoost ? Math.round(appliedPaise * 0.2) : 0;
  const remainingBalancePaise = balancePaise - appliedPaise;

  const result: RedeemResult = {
    appliedPaise,
    boostPaise,
    remainingBalancePaise,
  };

  if (appliedPaise > 0) {
    await db.appendWalletEntry({
      userId: user.id,
      amountPaise: -appliedPaise,
      kind: input.target === "dineout" ? "redeem_dineout" : "redeem_food",
      refId: input.idempotencyKey,
      idempotencyKey: idemKey,
      metadata: {
        target: input.target,
        orderAmountPaise: input.orderAmountPaise,
        guests: input.guests ?? 1,
        result,
      },
      expiresAt: null,
      createdAt: now.toISOString(),
      isSynthetic: false,
    });
  } else {
    // Still record zero-amount idempotency marker? Or return result directly without mutating ledger
    // If balance is 0, don't pollute ledger with 0-paise row; idempotency is safe because balance is 0
  }

  if (boostPaise > 0) {
    const swiggySharePaise = Math.floor(boostPaise / 2);
    const restaurantSharePaise = boostPaise - swiggySharePaise;
    await db.appendWalletEntry({
      userId: user.id,
      amountPaise: boostPaise,
      kind: "boost",
      refId: input.idempotencyKey,
      idempotencyKey: `boost:${user.id}:${input.idempotencyKey}`,
      metadata: {
        instantApplied: true,
        guests: input.guests ?? 1,
        swiggySharePaise,
        restaurantSharePaise,
      },
      expiresAt: null,
      createdAt: new Date(now.getTime() + 1).toISOString(),
      isSynthetic: false,
    });
  }

  return result;
}
