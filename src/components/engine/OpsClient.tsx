"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3, Building2, ChefHat, ShieldAlert, TrendingUp } from "lucide-react";
import type { OpsDashboard } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";
import { engineFetch } from "./clientFetch";

interface DropPointSummary {
  id: string;
  name: string;
  kind: "shelf" | "locker";
}

export function OpsClient() {
  const [data, setData] = useState<OpsDashboard | null>(null);
  const [dropPoints, setDropPoints] = useState<Record<string, DropPointSummary>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, pts] = await Promise.all([
        engineFetch<OpsDashboard>("/api/ops/dashboard", { persona: "ops" }),
        engineFetch<DropPointSummary[]>("/api/ops/drop-points", { persona: "ops" }),
      ]);
      setData(res);
      setDropPoints(Object.fromEntries(pts.map((p) => [p.id, p])));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Ops dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      engineFetch<OpsDashboard>("/api/ops/dashboard", { persona: "ops" }),
      engineFetch<DropPointSummary[]>("/api/ops/drop-points", { persona: "ops" }),
    ])
      .then(([res, pts]) => {
        if (!active) return;
        setData(res);
        setDropPoints(Object.fromEntries(pts.map((p) => [p.id, p])));
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load Ops dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#FFF8F5] text-[#1C1C1C] pb-16">
      <div className="mx-auto max-w-6xl px-6 pt-6 flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DEC1B0]/60 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FC8019]">
              Swiggy City Lead · TSEC Pilot
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">Campus Operations Dashboard</h1>
          </div>

          <nav className="flex flex-wrap gap-2">
            <Link
              href="/ops/economics"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FC8019] px-4 text-xs font-bold text-white"
            >
              <TrendingUp className="h-4 w-4" />
              Unit Economics
            </Link>
            <Link
              href="/ops/kitchens"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DEC1B0] bg-white px-3.5 text-xs font-bold"
            >
              <ChefHat className="h-4 w-4" />
              Kitchens
            </Link>
            <Link
              href="/ops/runs"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DEC1B0] bg-white px-3.5 text-xs font-bold"
            >
              Rider Runs
            </Link>
            <Link
              href="/ops/canteen"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DEC1B0] bg-white px-3.5 text-xs font-bold"
            >
              Canteen Board
            </Link>
            <Link
              href="/evals"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DEC1B0] bg-white px-3.5 text-xs font-bold"
            >
              <BarChart3 className="h-4 w-4" />
              AI Evals
            </Link>
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DEC1B0] bg-white px-3.5 text-xs font-bold"
            >
              <Building2 className="h-4 w-4" />
              College Report
            </Link>
          </nav>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FFDAD6] border border-[#BA1A1A]/40 p-4 text-sm font-medium text-[#93000A] flex items-center justify-between"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold"
            >
              Retry
            </button>
          </div>
        )}

        {loading || !data ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#FAE4D8] animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Stat Tiles */}
            <section
              aria-label="Key operations metrics"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
            >
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Active Pass Subs</p>
                <p className="text-2xl font-extrabold mt-1 tnum">{data.activeSubscribers}</p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">On-Time Drop %</p>
                <p className="text-2xl font-extrabold text-[#1BA672] mt-1 tnum">
                  {data.onTimeDropRate}%
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Skip Rate</p>
                <p className="text-2xl font-extrabold mt-1 tnum">{data.skipRate}%</p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Credit Redeemed 30d</p>
                <p className="text-2xl font-extrabold text-[#FC8019] mt-1 tnum">
                  {data.creditRedeemed30dRate}%
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Contribution / Meal</p>
                <p className="text-2xl font-extrabold text-[#006C48] mt-1 tnum">
                  +{formatINR(data.contributionPerMealPaise)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Pools / Windows</p>
                <p className="text-2xl font-extrabold mt-1 tnum">
                  {data.poolsToday} / {data.windowsToday}
                </p>
              </div>
            </section>

            {/* Alerts */}
            {data.alerts.length > 0 && (
              <section aria-label="Operational alerts" className="flex flex-col gap-2">
                {data.alerts.map((alert, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl px-4 py-3 text-sm font-semibold flex items-center gap-3 border ${
                      alert.level === "critical"
                        ? "bg-[#FFDAD6] border-[#BA1A1A]/40 text-[#93000A]"
                        : alert.level === "warning"
                          ? "bg-[#FFF1EA] border-[#FC8019]/40 text-[#5E2A00]"
                          : "bg-white border-[#DEC1B0]/60 text-[#1C1C1C]"
                    }`}
                  >
                    {alert.level === "critical" ? (
                      <ShieldAlert className="h-5 w-5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 shrink-0 text-[#FC8019]" />
                    )}
                    <span>{alert.text}</span>
                  </div>
                ))}
              </section>
            )}

            {/* Today's Batches */}
            <section className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
              <h2 className="text-lg font-extrabold mb-3">Today&apos;s Drop-Point Batches</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tnum">
                  <thead>
                    <tr className="border-b border-[#DEC1B0]/60 text-xs text-[#686B78] uppercase">
                      <th className="py-2 pr-4">Drop Point</th>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Slot</th>
                      <th className="py-2 pr-4">Booked</th>
                      <th className="py-2">Batch Rule (Min 8)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DEC1B0]/40">
                    {data.batches.map((b, idx) => {
                      const dp = dropPoints[b.dropPointId];
                      return (
                      <tr key={`${b.dropPointId}-${b.slot}-${idx}`}>
                        <td className="py-2.5 pr-4 font-semibold">
                          <span>{dp ? dp.name : `${b.dropPointId.slice(0, 8)}…`}</span>
                          {dp && (
                            <span className="ml-2 rounded-full bg-[#FFF1EA] px-2 py-0.5 text-[10px] font-bold uppercase text-[#984800]">
                              {dp.kind}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4">{b.date}</td>
                        <td className="py-2.5 pr-4 uppercase font-bold text-[#FC8019]">{b.slot}</td>
                        <td className="py-2.5 pr-4 font-bold">{b.booked} meals</td>
                        <td className="py-2.5">
                          {b.belowMinimum ? (
                            <span className="rounded-full bg-[#FFF1EA] px-2.5 py-0.5 text-xs font-bold text-[#984800]">
                              Below min · Merged
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#1BA672]/15 px-2.5 py-0.5 text-xs font-bold text-[#006C48]">
                              Dispatched Batch
                            </span>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
