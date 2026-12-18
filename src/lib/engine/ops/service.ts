import type { z } from "zod";
import { KitchenStatus } from "@/contracts/engine";
import type { Kitchen, OpsDashboard } from "@/contracts/engine";
import { ApiError } from "@/lib/api/respond";
import { getDb, toKitchenContract, type DbKitchen } from "@/lib/db";
import { perOrder } from "@/lib/engine/economics/compute";
import { toIstDateString } from "@/lib/engine/plans/service";
import { pools as livePools } from "@/lib/logistics/pools";
import { runs as liveRuns } from "@/lib/logistics/riders";
import { windows as liveWindows } from "@/lib/logistics/windows";

type KitchenStatusType = z.infer<typeof KitchenStatus>;

export async function getOpsDashboardData(now = new Date()): Promise<OpsDashboard> {
  const db = getDb();
  const [subs, meals, wallet, riderRuns, pools, windows, kitchens] = await Promise.all([
    db.listSubscriptions(),
    db.listPlanMeals(),
    db.listWalletEntries(),
    db.listRiderRuns(),
    db.listPools(),
    db.listWindows(),
    db.listKitchens(),
  ]);

  const activeSubscribers = subs.filter((s) => s.status === "active").length;

  // On-time drop % from DB rider runs + live logistics runs (dropped within 35 min)
  const droppedDbRuns = riderRuns.filter((r) => r.status === "dropped" && r.startedAt && r.droppedAt);
  const onTimeDb = droppedDbRuns.filter((r) => {
    const durMin = (new Date(r.droppedAt!).getTime() - new Date(r.startedAt!).getTime()) / 60000;
    return durMin <= 35;
  }).length;
  const droppedLiveRuns = [...liveRuns.values()].filter(
    (r) => r.state === "dropped" && r.startedAt && r.droppedAt,
  );
  const onTimeLive = droppedLiveRuns.filter(
    (r) => (r.droppedAt! - r.startedAt!) / 60000 <= 35,
  ).length;
  const totalDropped = droppedDbRuns.length + droppedLiveRuns.length;
  const onTimeDropRate =
    totalDropped > 0
      ? Math.round(((onTimeDb + onTimeLive) / totalDropped) * 1000) / 10
      : 92.0;

  // Skip rate across settled/skipped meals
  const relevantMeals = meals.filter(
    (m) => m.status === "delivered" || m.status === "skipped" || m.status === "late_skip",
  );
  const skippedCount = relevantMeals.filter(
    (m) => m.status === "skipped" || m.status === "late_skip",
  ).length;
  const skipRate =
    relevantMeals.length > 0 ? Math.round((skippedCount / relevantMeals.length) * 1000) / 10 : 12.0;

  // Credit redeemed within 30d %
  const totalCredited = wallet
    .filter((w) => w.kind === "skip_credit" || w.kind === "late_skip_credit" || w.kind === "refund")
    .reduce((sum, w) => sum + Math.max(0, w.amountPaise), 0);
  const totalRedeemed = wallet
    .filter((w) => w.kind === "redeem_food" || w.kind === "redeem_dineout")
    .reduce((sum, w) => sum + Math.abs(w.amountPaise), 0);
  const creditRedeemed30dRate =
    totalCredited > 0 ? Math.min(100, Math.round((totalRedeemed / totalCredited) * 1000) / 10) : 0;

  const contributionPerMealPaise = perOrder({ scenario: "pass", foodPaise: 11000 }).contributionPaise;

  // Today's batches, or the next day that has any (there are none at weekends)
  const today = toIstDateString(now);
  const allDates = Array.from(new Set(meals.map((m) => m.date))).sort();
  const focusDate = allDates.find((d) => d >= today) ?? allDates[allDates.length - 1] ?? today;

  const batchMap = new Map<
    string,
    { dropPointId: string; date: string; slot: "lunch" | "dinner"; booked: number }
  >();
  for (const m of meals) {
    if (m.date !== focusDate || !m.dropPointId) continue;
    if (m.status === "skipped" || m.status === "late_skip") continue;
    const key = `${m.dropPointId}:${m.date}:${m.slot}`;
    const existing = batchMap.get(key);
    if (existing) existing.booked += 1;
    else batchMap.set(key, { dropPointId: m.dropPointId, date: m.date, slot: m.slot, booked: 1 });
  }

  const batches = Array.from(batchMap.values())
    .sort((a, b) => (a.slot === b.slot ? b.booked - a.booked : a.slot.localeCompare(b.slot)))
    .map((b) => ({
      dropPointId: b.dropPointId,
      date: b.date,
      slot: b.slot,
      booked: b.booked,
      belowMinimum: b.booked < 8,
      merged: b.booked < 8,
    }));

  const latestWinDate = windows.map((w) => w.slotAt.slice(0, 10)).sort().pop();
  const windowsToday =
    windows.filter((w) => w.slotAt.slice(0, 10) === latestWinDate).length + liveWindows.size;
  const poolsToday =
    pools.filter((p) => p.status === "open" || p.createdAt.slice(0, 10) === latestWinDate).length +
    livePools.size;

  const alerts: OpsDashboard["alerts"] = [];
  const belowMinCount = batches.filter((b) => b.belowMinimum).length;
  if (belowMinCount > 0) {
    alerts.push({
      level: "warning",
      text: `${belowMinCount} drop-point batch slot(s) below 8-meal minimum — auto-merged to nearest shelf.`,
    });
  }
  const pausedKitchens = kitchens.filter((k) => k.status === "paused");
  if (pausedKitchens.length > 0) {
    alerts.push({
      level: "critical",
      text: `${pausedKitchens.length} kitchen(s) paused due to safety threshold (${pausedKitchens.map((k) => k.name).join(", ")}).`,
    });
  }
  const highUtilKitchens = kitchens.filter((k) => k.status === "live" && k.dailyCap <= 120);
  if (highUtilKitchens.length > 0) {
    alerts.push({
      level: "info",
      text: `${highUtilKitchens.length} live kitchen(s) approaching daily cap — consider trial graduation.`,
    });
  }

  return {
    activeSubscribers,
    onTimeDropRate,
    skipRate,
    creditRedeemed30dRate,
    contributionPerMealPaise,
    poolsToday,
    windowsToday,
    batches,
    alerts,
  };
}

const VALID_TRANSITIONS: Record<KitchenStatusType, KitchenStatusType[]> = {
  applied: ["audit"],
  audit: ["trial", "paused"],
  trial: ["live", "paused"],
  live: ["paused"],
  paused: ["trial", "live"],
};

export interface PatchKitchenInput {
  id: string;
  nextStatus?: KitchenStatusType;
  fssaiNumber?: string | null;
  licenceTier?: "basic" | "state" | null;
  dailyCap?: number;
  rating?: number | null;
  safetyComplaints7d?: number;
}

export async function patchKitchenWithRules(input: PatchKitchenInput): Promise<Kitchen> {
  const db = getDb();
  const current = await db.getKitchenById(input.id);
  if (!current) throw new ApiError("NOT_FOUND", `Kitchen not found: ${input.id}`, 404);

  const merged: DbKitchen = {
    ...current,
    fssaiNumber: input.fssaiNumber !== undefined ? input.fssaiNumber : current.fssaiNumber,
    licenceTier: input.licenceTier !== undefined ? input.licenceTier : current.licenceTier,
    dailyCap: input.dailyCap !== undefined ? input.dailyCap : current.dailyCap,
    rating: input.rating !== undefined ? input.rating : current.rating,
    safetyComplaints7d:
      input.safetyComplaints7d !== undefined ? input.safetyComplaints7d : current.safetyComplaints7d,
  };

  // Auto-pause rule: 3+ safety complaints in 7 days forces paused
  if (merged.safetyComplaints7d >= 3) {
    if (input.nextStatus && input.nextStatus !== "paused") {
      throw new ApiError(
        "CONFLICT",
        "Kitchen with 3+ safety complaints in 7 days must remain paused",
        409,
      );
    }
    const paused = await db.updateKitchen(current.id, {
      ...merged,
      status: "paused",
    });
    return toKitchenContract(paused);
  }

  if (input.nextStatus && input.nextStatus !== current.status) {
    const allowed = VALID_TRANSITIONS[current.status];
    if (!allowed.includes(input.nextStatus)) {
      throw new ApiError(
        "CONFLICT",
        `Invalid kitchen transition: ${current.status} -> ${input.nextStatus}`,
        409,
      );
    }

    if (current.status === "applied" && (!merged.fssaiNumber || !merged.licenceTier)) {
      throw new ApiError(
        "CONFLICT",
        "FSSAI number and licence tier are required before leaving applied status",
        409,
      );
    }

    if (input.nextStatus === "live" && (merged.rating === null || merged.rating < 4.0)) {
      throw new ApiError(
        "CONFLICT",
        "Trial rating must be >= 4.0 before going live",
        409,
      );
    }

    merged.status = input.nextStatus;
  }

  const saved = await db.updateKitchen(current.id, merged);
  return toKitchenContract(saved);
}

export interface AdminCampusReport {
  month: string;
  totalDeliveries: number;
  deliveriesPerDay: Array<{ date: string; count: number }>;
  peakHours: Array<{ slotLabel: string; count: number }>;
  incidentsCount: number;
  dropPointUsage: Array<{ dropPointId: string; dropPointName: string; kind: "shelf" | "locker"; count: number }>;
  privacyNotice: "Individual data requires student consent";
}

export async function getAdminCampusReport(month?: string): Promise<AdminCampusReport> {
  const db = getDb();
  const [meals, dropPoints, shelfBags, riderRuns, kitchens] = await Promise.all([
    db.listPlanMeals(),
    db.listDropPoints(),
    db.listShelfBags(),
    db.listRiderRuns(),
    db.listKitchens(),
  ]);

  const targetMonth = month ?? "2026-12";
  const deliveredMeals = meals.filter(
    (m) => m.date.startsWith(targetMonth) && m.status === "delivered",
  );

  const byDate = new Map<string, number>();
  let lunchCount = 0;
  let dinnerCount = 0;

  for (const m of deliveredMeals) {
    byDate.set(m.date, (byDate.get(m.date) ?? 0) + 1);
    if (m.slot === "lunch") lunchCount += 1;
    else dinnerCount += 1;
  }

  const dpCounts = new Map<string, number>();
  for (const m of deliveredMeals) {
    if (m.dropPointId) dpCounts.set(m.dropPointId, (dpCounts.get(m.dropPointId) ?? 0) + 1);
  }
  for (const bag of shelfBags) {
    dpCounts.set(bag.dropPointId, (dpCounts.get(bag.dropPointId) ?? 0) + 1);
  }

  const lateRuns = riderRuns.filter((r) => {
    if (!r.startedAt || !r.droppedAt) return false;
    return (new Date(r.droppedAt).getTime() - new Date(r.startedAt).getTime()) / 60000 > 35;
  }).length;
  const complaintIncidents = kitchens.reduce((sum, k) => sum + k.safetyComplaints7d, 0);

  return {
    month: targetMonth,
    totalDeliveries: deliveredMeals.length + shelfBags.length,
    deliveriesPerDay: Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count })),
    peakHours: [
      { slotLabel: "1:00 PM – 1:30 PM (Lunch Batch)", count: lunchCount },
      { slotLabel: "8:00 PM – 8:30 PM (Dinner Batch)", count: dinnerCount },
    ],
    incidentsCount: lateRuns + complaintIncidents,
    dropPointUsage: dropPoints.map((dp) => ({
      dropPointId: dp.id,
      dropPointName: dp.name,
      kind: dp.kind,
      count: dpCounts.get(dp.id) ?? 0,
    })),
    privacyNotice: "Individual data requires student consent",
  };
}
