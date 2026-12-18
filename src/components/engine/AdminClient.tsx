"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Lock, MapPin, ShieldCheck } from "lucide-react";
import type { AdminCampusReport } from "@/lib/engine/ops/service";
import { engineFetch } from "./clientFetch";

export function AdminClient() {
  const [report, setReport] = useState<AdminCampusReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    engineFetch<AdminCampusReport>("/api/admin/campus-report", { persona: "admin" })
      .then((res) => {
        if (!active) return;
        setReport(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load campus report");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const maxDayCount = report
    ? Math.max(1, ...report.deliveriesPerDay.map((d) => d.count))
    : 1;

  return (
    <div className="min-h-screen bg-[#FFF8F5] text-[#1C1C1C] pb-16">
      <div className="mx-auto max-w-5xl px-6 pt-6 flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DEC1B0]/60 pb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/ops"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#DEC1B0] bg-white"
              aria-label="Back to Ops"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#FC8019]">
                College Administration View · TSEC
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight">
                Campus Delivery &amp; Drop-Point Report
              </h1>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1BA672]/15 px-3 py-1.5 text-xs font-bold text-[#006C48]">
            <ShieldCheck className="h-4 w-4" />
            Counts Only · Anonymised
          </span>
        </header>

        {/* Privacy notice */}
        <div className="rounded-2xl border border-[#1BA672]/40 bg-[#1BA672]/10 px-4 py-3 flex items-center gap-3 text-sm font-semibold text-[#006C48]">
          <Lock className="h-5 w-5 shrink-0" />
          <span>
            {report?.privacyNotice ?? "Individual data requires student consent"} — no student names,
            phone numbers, or room details are exposed.
          </span>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-[#FFDAD6] p-4 text-sm text-[#93000A]">
            {error}
          </div>
        )}

        {loading || !report ? (
          <div className="h-60 rounded-2xl bg-[#FAE4D8] animate-pulse" />
        ) : (
          <>
            {/* Summary Tiles */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Total Batch Deliveries ({report.month})</p>
                <p className="text-3xl font-extrabold mt-1 tnum">{report.totalDeliveries}</p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Peak Slots Tracked</p>
                <p className="text-lg font-extrabold mt-1">
                  {report.peakHours.map((p) => `${p.count}`).join(" / ")} meals
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
                <p className="text-xs font-bold text-[#686B78]">Reported Incidents</p>
                <p className="text-3xl font-extrabold mt-1 text-[#FC8019] tnum">
                  {report.incidentsCount}
                </p>
              </div>
            </section>

            {/* Deliveries per day bars */}
            <section className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
              <h2 className="text-lg font-extrabold mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#FC8019]" />
                Deliveries per Day
              </h2>
              <div className="flex items-end gap-2 h-40 overflow-x-auto pb-2">
                {report.deliveriesPerDay.map((d) => {
                  const pct = Math.max(8, Math.round((d.count / maxDayCount) * 100));
                  return (
                    <div key={d.date} className="flex-1 min-w-[36px] flex flex-col items-center gap-1">
                      <span className="text-[10px] font-bold tnum">{d.count}</span>
                      <div className="w-full flex items-end h-28 bg-[#FFF1EA] rounded-lg overflow-hidden">
                        <div
                          className="w-full bg-[#FC8019] rounded-t-lg"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-[#686B78] tnum">{d.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Drop-point usage */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
                <h2 className="text-base font-extrabold mb-3">Peak Campus Hours</h2>
                <div className="space-y-3">
                  {report.peakHours.map((p) => (
                    <div key={p.slotLabel} className="flex items-center justify-between text-sm tnum">
                      <span className="font-semibold">{p.slotLabel}</span>
                      <span className="font-extrabold text-[#1BA672]">{p.count} deliveries</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs">
                <h2 className="text-base font-extrabold mb-3 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#FC8019]" />
                  Drop-Point Utilisation
                </h2>
                <div className="space-y-2.5">
                  {report.dropPointUsage.map((dp) => (
                    <div key={dp.dropPointId} className="flex items-center justify-between text-sm tnum">
                      <div>
                        <span className="font-semibold">{dp.dropPointName}</span>
                        <span className="ml-2 rounded-full bg-[#FFF1EA] px-2 py-0.5 text-[10px] font-bold uppercase text-[#984800]">
                          {dp.kind}
                        </span>
                      </div>
                      <span className="font-extrabold">{dp.count} drops</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
