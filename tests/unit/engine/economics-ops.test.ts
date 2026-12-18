import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetMemoryDb } from "@/lib/db";
import { monthly, perOrder } from "@/lib/engine/economics/compute";
import { ECONOMICS_CONSTANTS } from "@/lib/engine/economics/constants";
import {
  getAdminCampusReport,
  getOpsDashboardData,
  patchKitchenWithRules,
} from "@/lib/engine/ops/service";
import { subscribePersona } from "@/lib/engine/plans/service";
import { tiers as logisticsPoolTiers } from "@/lib/logistics/pools";
import { schedule as scheduleWindows } from "@/lib/logistics/windows";

describe("unit economics, ops & admin (P4.5 & P4.6)", () => {
  beforeEach(() => {
    resetMemoryDb();
  });

  it("T21: matches exact headline contribution values in integer paise", () => {
    const solo = perOrder({ scenario: "solo", foodPaise: 11000 });
    expect(solo.contributionPaise).toBe(-330); // -₹3.30

    const pass = perOrder({ scenario: "pass", foodPaise: 11000, batchSize: 12 });
    expect(Math.round(pass.contributionPaise / 10) / 10).toBe(16); // +₹16.0
    expect(Number.isInteger(pass.contributionPaise)).toBe(true);

    const win = perOrder({ scenario: "window", foodPaise: 9000, batchSize: 15 });
    expect(Math.round(win.contributionPaise / 10) / 10).toBe(16.1); // +₹16.1
    expect(Number.isInteger(win.contributionPaise)).toBe(true);
  });

  it("satisfies batch size monotonicity for Pass and Window scenarios", () => {
    for (const scenario of ["pass", "window"] as const) {
      let prev = -Infinity;
      for (const batchSize of [4, 8, 12, 15, 20, 24]) {
        const res = perOrder({ scenario, foodPaise: 11000, batchSize });
        expect(res.contributionPaise).toBeGreaterThanOrEqual(prev);
        prev = res.contributionPaise;
      }
    }

    const pilot = monthly({
      subscribers: 250,
      mealsPerSubscriber: 32,
      windowsPerDay: 2,
      ordersPerWindow: 15,
      poolsPerDay: 6,
      campuses: 10,
    });
    expect(pilot.totalContributionPaise).toBeGreaterThan(0);
    expect(pilot.netSwingVsSoloPaise).toBeGreaterThan(pilot.totalContributionPaise);
  });

  it("enforces kitchen onboarding state machine rules", async () => {
    const db = getDb();
    const noFssai = await db.createKitchen({
      name: "Unlicensed Kitchen",
      fssaiNumber: null,
      licenceTier: null,
      status: "applied",
      dailyCap: 80,
      rating: null,
      safetyComplaints7d: 0,
      isSynthetic: false,
    });

    // Cannot leave applied without FSSAI + licenceTier
    await expect(
      patchKitchenWithRules({ id: noFssai.id, nextStatus: "audit" }),
    ).rejects.toMatchObject({ status: 409 });

    // Add FSSAI and move applied -> audit -> trial
    await patchKitchenWithRules({
      id: noFssai.id,
      fssaiNumber: "11524001009999",
      licenceTier: "state",
      nextStatus: "audit",
    });
    await patchKitchenWithRules({ id: noFssai.id, nextStatus: "trial", rating: 3.7 });

    // Rating < 4.0 cannot go live
    await expect(
      patchKitchenWithRules({ id: noFssai.id, nextStatus: "live" }),
    ).rejects.toMatchObject({ status: 409 });

    // Rating >= 4.0 -> live succeeds
    const live = await patchKitchenWithRules({
      id: noFssai.id,
      rating: 4.3,
      nextStatus: "live",
    });
    expect(live.status).toBe("live");

    // 3 safety complaints in 7 days auto-pauses
    const autoPaused = await patchKitchenWithRules({
      id: noFssai.id,
      safetyComplaints7d: 3,
    });
    expect(autoPaused.status).toBe("paused");
  });

  it("computes Ops dashboard aggregates from synthetic data and live logistics", async () => {
    const before = await getOpsDashboardData();
    expect(before.activeSubscribers).toBeGreaterThan(100);
    expect(before.onTimeDropRate).toBeGreaterThan(50);
    expect(before.skipRate).toBeGreaterThan(0);
    expect(before.batches.length).toBeGreaterThan(0);

    // Pool tier constants stay aligned with Shreyas's logistics/pools
    expect(ECONOMICS_CONSTANTS.poolTier1ThresholdPaise.value).toBe(logisticsPoolTiers[1][0]);
    expect(ECONOMICS_CONSTANTS.poolTier2ThresholdPaise.value).toBe(logisticsPoolTiers[0][0]);

    // Live windows created in logistics reflect in Ops dashboard
    const created = scheduleWindows("2026-12-18", false);
    const after = await getOpsDashboardData();
    expect(after.windowsToday).toBeGreaterThanOrEqual(before.windowsToday + created.length);
  });

  it("returns anonymised counts only in Admin campus report", async () => {
    const report = await getAdminCampusReport("2026-12");
    expect(report.totalDeliveries).toBeGreaterThan(0);
    expect(report.privacyNotice).toBe("Individual data requires student consent");
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("Riya Sharma");
    expect(serialized).not.toContain("Kabir Mehta");
    expect(serialized).not.toContain("Meera Shah");
  });

  it("the 10-campus totals use the same sliders as the cards above them", () => {
    const base = { subscribers: 250, mealsPerSubscriber: 32, windowsPerDay: 2, ordersPerWindow: 15, poolsPerDay: 6 };
    const pilot = monthly({ ...base, passBatchSize: 6, commissionRateOverride: 0.15, singleDeliveryPaiseOverride: 5000 });
    const card = perOrder({
      scenario: "pass",
      foodPaise: 11000,
      batchSize: 6,
      commissionRateOverride: 0.15,
      singleDeliveryPaiseOverride: 5000,
    });
    expect(pilot.passContributionPaise).toBe(250 * 32 * card.contributionPaise);
  });

  it("ops shows the next batches, even after someone buys a month of meals", async () => {
    const now = new Date("2026-12-18T10:00:00+05:30");
    const plan = (await getDb().listPlans())[0];
    await subscribePersona("riya", plan.id, now);
    const dashboard = await getOpsDashboardData(now);
    expect(new Set(dashboard.batches.map((b) => b.date))).toEqual(new Set(["2026-12-18"]));
  });
});
