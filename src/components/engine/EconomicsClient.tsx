"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, RotateCcw, TrendingUp } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import { monthly, perOrder } from "@/lib/engine/economics/compute";

const signedINR = (paise: number) => `${paise > 0 ? "+" : ""}${formatINR(paise)}`;

export function EconomicsClient() {
  const [mealPriceRupees, setMealPriceRupees] = useState(110);
  const [batchSize, setBatchSize] = useState(12);
  const [windowBatchSize, setWindowBatchSize] = useState(15);
  const [commissionPct, setCommissionPct] = useState(20);
  const [singleRiderRupees, setSingleRiderRupees] = useState(38);
  const [subscribersPerCampus, setSubscribersPerCampus] = useState(250);
  const [copiedJson, setCopiedJson] = useState(false);

  const foodPaise = mealPriceRupees * 100;
  const windowMealRupees = mealPriceRupees === 110 ? 90 : mealPriceRupees;
  const windowFoodPaise = windowMealRupees * 100;
  const commissionRate = commissionPct / 100;
  const singleDeliveryPaise = singleRiderRupees * 100;

  const scenarios = useMemo(() => {
    return [
      {
        key: "solo" as const,
        title: "Solo Order",
        subtitle: `₹${mealPriceRupees} meal · 1 rider`,
        data: perOrder({
          scenario: "solo",
          foodPaise,
          commissionRateOverride: commissionRate,
          singleDeliveryPaiseOverride: singleDeliveryPaise,
        }),
      },
      {
        key: "pass" as const,
        title: "Hostel Pass Batch",
        subtitle: `₹${mealPriceRupees} meal · ${batchSize} bags/run`,
        data: perOrder({
          scenario: "pass",
          foodPaise,
          batchSize,
          commissionRateOverride: commissionRate,
          singleDeliveryPaiseOverride: singleDeliveryPaise,
        }),
      },
      {
        key: "window" as const,
        title: "Drop Window",
        subtitle: `₹${windowMealRupees} meal · ${windowBatchSize} orders/run`,
        data: perOrder({
          scenario: "window",
          foodPaise: windowFoodPaise,
          batchSize: windowBatchSize,
          commissionRateOverride: commissionRate,
          singleDeliveryPaiseOverride: singleDeliveryPaise,
        }),
      },
      {
        key: "pool" as const,
        title: "Hostel Pool",
        subtitle: "6 members · ₹150 avg",
        data: perOrder({
          scenario: "pool",
          foodPaise: 15000,
          membersInPool: 6,
          commissionRateOverride: commissionRate,
          singleDeliveryPaiseOverride: singleDeliveryPaise,
        }),
      },
    ];
  }, [foodPaise, windowFoodPaise, windowMealRupees, batchSize, windowBatchSize, commissionRate, singleDeliveryPaise, mealPriceRupees]);

  const pilot = useMemo(
    () =>
      monthly({
        subscribers: subscribersPerCampus,
        mealsPerSubscriber: 32,
        windowsPerDay: 2,
        ordersPerWindow: windowBatchSize,
        poolsPerDay: 6,
        campuses: 10,
        passMealPricePaise: foodPaise,
        windowOrderPricePaise: windowFoodPaise,
        passBatchSize: batchSize,
        commissionRateOverride: commissionRate,
        singleDeliveryPaiseOverride: singleDeliveryPaise,
      }),
    [subscribersPerCampus, batchSize, windowBatchSize, foodPaise, windowFoodPaise, commissionRate, singleDeliveryPaise],
  );

  function resetDefaults() {
    setMealPriceRupees(110);
    setBatchSize(12);
    setWindowBatchSize(15);
    setCommissionPct(20);
    setSingleRiderRupees(38);
    setSubscribersPerCampus(250);
  }

  function exportScenarioJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      assumptions: {
        mealPriceRupees,
        batchSize,
        windowBatchSize,
        commissionPct,
        singleRiderRupees,
      },
      scenarios: scenarios.map((s) => ({ title: s.title, ...s.data })),
      tenCampusPilotMonthly: pilot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "swiggy-campus-unit-economics.json";
    a.click();
    URL.revokeObjectURL(url);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  }

  const maxLineAbs = 4000;

  return (
    <div className="min-h-screen bg-canvas text-ink pb-16">
      <div className="mx-auto max-w-6xl px-6 pt-6 flex flex-col gap-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/ops"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-surface"
              aria-label="Back to Ops Dashboard"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand">
                Unit Economics Engine · Swiggy Campus
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight" data-testid="economics-headline">
                A ₹110 meal loses ₹3.3 alone and earns ₹16 in a batch
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-3.5 text-xs font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              Reset benchmark
            </button>
            <button
              type="button"
              onClick={exportScenarioJson}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white shadow-xs"
            >
              <Download className="h-4 w-4" />
              {copiedJson ? "Exported JSON" : "Export scenario JSON"}
            </button>
          </div>
        </header>

        {/* Live Sliders */}
        <section
          aria-label="Unit economics assumptions"
          className="rounded-2xl bg-surface border border-border p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
        >
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="flex justify-between">
              <span>Pass Meal Price</span>
              <span className="text-brand tnum">₹{mealPriceRupees}</span>
            </span>
            <input
              type="range"
              min={70}
              max={250}
              step={5}
              value={mealPriceRupees}
              onChange={(e) => setMealPriceRupees(Number(e.target.value))}
              className="accent-brand"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="flex justify-between">
              <span>Pass Batch Size</span>
              <span className="text-fresh-text tnum">{batchSize} bags</span>
            </span>
            <input
              type="range"
              min={4}
              max={24}
              step={1}
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="accent-fresh"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="flex justify-between">
              <span>Window Batch Size</span>
              <span className="text-fresh-text tnum">{windowBatchSize} orders</span>
            </span>
            <input
              type="range"
              min={8}
              max={25}
              step={1}
              value={windowBatchSize}
              onChange={(e) => setWindowBatchSize(Number(e.target.value))}
              className="accent-fresh"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="flex justify-between">
              <span>Commission</span>
              <span className="tnum">{commissionPct}%</span>
            </span>
            <input
              type="range"
              min={12}
              max={28}
              step={1}
              value={commissionPct}
              onChange={(e) => setCommissionPct(Number(e.target.value))}
              className="accent-brand"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="flex justify-between">
              <span>Single Rider Cost</span>
              <span className="tnum">₹{singleRiderRupees}</span>
            </span>
            <input
              type="range"
              min={25}
              max={55}
              step={1}
              value={singleRiderRupees}
              onChange={(e) => setSingleRiderRupees(Number(e.target.value))}
              className="accent-brand"
            />
          </label>
        </section>

        {/* Side-by-side Waterfall Comparison */}
        <section
          aria-label="Scenario waterfall comparison"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {scenarios.map(({ key, title, subtitle, data }) => {
            const positive = data.contributionPaise >= 0;
            return (
              <article
                key={key}
                data-testid={`scenario-${key}`}
                className="rounded-2xl bg-surface border border-border p-4 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold">{title}</h2>
                      <p className="text-xs text-muted">{subtitle}</p>
                    </div>
                    <span
                      data-testid={`contribution-${key}`}
                      className={`rounded-xl px-2.5 py-1 text-sm font-extrabold tnum ${
                        positive
                          ? "bg-fresh-soft text-fresh-text"
                          : "bg-danger-soft text-danger"
                      }`}
                    >
                      {positive ? "+" : ""}
                      {formatINR(data.contributionPaise)}
                    </span>
                  </div>

                  {/* Waterfall bars */}
                  <div className="mt-4 space-y-2.5">
                    {data.lines.map((line) => {
                      const isPos = line.paise >= 0;
                      const pct = Math.min(100, Math.round((Math.abs(line.paise) / maxLineAbs) * 100));
                      return (
                        <div key={line.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-ink truncate pr-2">
                              {line.label}
                            </span>
                            <span
                              className={`font-bold tnum shrink-0 ${
                                isPos ? "text-fresh-text" : "text-danger"
                              }`}
                            >
                              {isPos ? "+" : ""}
                              {formatINR(line.paise)}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-brand-soft overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isPos ? "bg-fresh" : "bg-blush"
                              }`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-muted">{line.source}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border pt-3 flex items-center justify-between text-xs">
                  <span className="font-bold text-muted">Net Contribution</span>
                  <span
                    className={`text-base font-extrabold tnum ${
                      positive ? "text-fresh-text" : "text-danger"
                    }`}
                  >
                    {positive ? "+" : ""}
                    {formatINR(data.contributionPaise)}
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        {/* 10-Campus Pilot P&L */}
        <section
          aria-label="10-campus monthly pilot P&L"
          className="rounded-2xl bg-surface border border-border p-5 shadow-xs flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-fresh-text" />
              <div>
                <h2 className="text-lg font-extrabold">10-Campus Monthly Pilot P&amp;L</h2>
                <p className="text-xs text-muted">
                  Projection assuming {subscribersPerCampus} active Pass subscribers/campus · 2 Drop Windows/day · 6 Pools/day
                </p>
              </div>
            </div>
            <label className="flex items-center gap-3 text-xs font-bold">
              <span>Subscribers/campus: {subscribersPerCampus}</span>
              <input
                type="range"
                min={100}
                max={600}
                step={25}
                value={subscribersPerCampus}
                onChange={(e) => setSubscribersPerCampus(Number(e.target.value))}
                className="accent-brand"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tnum">
              <thead>
                <tr className="border-b border-border text-xs text-muted uppercase">
                  <th className="py-2 pr-4">Channel (10 Campuses / Month)</th>
                  <th className="py-2 pr-4">Order Volume</th>
                  <th className="py-2 pr-4">Monthly Contribution</th>
                  <th className="py-2">Basis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-2.5 pr-4 font-bold">Hostel Pass Batches</td>
                  <td className="py-2.5 pr-4">{pilot.passMealsPerMonth.toLocaleString("en-IN")} meals</td>
                  <td className="py-2.5 pr-4 font-bold text-fresh-text">
                    {signedINR(pilot.passContributionPaise)}
                  </td>
                  <td className="py-2.5 text-xs text-muted">assumption: 32 meals/sub/mo</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-bold">Drop Windows</td>
                  <td className="py-2.5 pr-4">{pilot.windowOrdersPerMonth.toLocaleString("en-IN")} orders</td>
                  <td className="py-2.5 pr-4 font-bold text-fresh-text">
                    {signedINR(pilot.windowContributionPaise)}
                  </td>
                  <td className="py-2.5 text-xs text-muted">assumption: 2 windows/day × 30d</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-bold">Hostel Pools</td>
                  <td className="py-2.5 pr-4">{pilot.poolOrdersPerMonth.toLocaleString("en-IN")} member orders</td>
                  <td className="py-2.5 pr-4 font-bold text-fresh-text">
                    {signedINR(pilot.poolContributionPaise)}
                  </td>
                  <td className="py-2.5 text-xs text-muted">assumption: 6 pools/day × 6 members</td>
                </tr>
                <tr className="bg-canvas">
                  <td className="py-3 pr-4 font-extrabold">Total Batched Contribution</td>
                  <td className="py-3 pr-4 font-bold">
                    {(
                      pilot.passMealsPerMonth +
                      pilot.windowOrdersPerMonth +
                      pilot.poolOrdersPerMonth
                    ).toLocaleString("en-IN")}{" "}
                    total
                  </td>
                  <td className="py-3 pr-4 font-extrabold text-fresh-text">
                    {signedINR(pilot.totalContributionPaise)}
                  </td>
                  <td className="py-3 text-xs font-bold text-fresh-text">
                    Net swing vs solo: {signedINR(pilot.netSwingVsSoloPaise)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
