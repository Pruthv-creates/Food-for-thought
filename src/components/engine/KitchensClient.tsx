"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChefHat, Plus, ShieldCheck } from "lucide-react";
import type { z } from "zod";
import { KitchenStatus } from "@/contracts/engine";
import type { Kitchen } from "@/contracts/engine";
import { engineFetch } from "./clientFetch";

type KitchenStatusType = z.infer<typeof KitchenStatus>;

const STATUS_BADGE: Record<KitchenStatusType, string> = {
  applied: "bg-[#E5E7EB] text-[#1C1C1C]",
  audit: "bg-[#FFF1EA] text-[#984800]",
  trial: "bg-[#00ADF3]/15 text-[#003D59]",
  live: "bg-[#1BA672]/15 text-[#006C48]",
  paused: "bg-[#FFDAD6] text-[#93000A]",
};

const NEXT_STEP: Partial<Record<KitchenStatusType, KitchenStatusType>> = {
  applied: "audit",
  audit: "trial",
  trial: "live",
  live: "paused",
  paused: "trial",
};

export function KitchensClient() {
  const [kitchens, setKitchens] = useState<Kitchen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [fssai, setFssai] = useState("");
  const [tier, setTier] = useState<"basic" | "state">("state");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await engineFetch<Kitchen[]>("/api/kitchens", { persona: "ops" });
      setKitchens(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load kitchens");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    engineFetch<Kitchen[]>("/api/kitchens", { persona: "ops" })
      .then((list) => {
        if (!active) return;
        setKitchens(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load kitchens");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusyId("create");
    setError(null);
    try {
      await engineFetch<Kitchen>("/api/kitchens", {
        method: "POST",
        persona: "ops",
        body: JSON.stringify({
          name: name.trim(),
          fssaiNumber: fssai.trim() || null,
          licenceTier: fssai.trim() ? tier : null,
          dailyCap: 100,
        }),
      });
      setName("");
      setFssai("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add kitchen");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTransition(kitchen: Kitchen, nextStatus: KitchenStatusType) {
    setBusyId(kitchen.id);
    setError(null);
    try {
      await engineFetch<Kitchen>("/api/kitchens", {
        method: "PATCH",
        persona: "ops",
        body: JSON.stringify({ id: kitchen.id, status: nextStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transition rejected");
    } finally {
      setBusyId(null);
    }
  }

  const counts = (["applied", "audit", "trial", "live", "paused"] as const).map((s) => ({
    status: s,
    count: kitchens.filter((k) => k.status === s).length,
  }));

  return (
    <div className="min-h-screen bg-[#FFF8F5] text-[#1C1C1C] pb-16">
      <div className="mx-auto max-w-6xl px-6 pt-6 flex flex-col gap-6">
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
                Kitchen Supply Pipeline
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight">Campus Kitchens &amp; FSSAI Gate</h1>
            </div>
          </div>
        </header>

        {/* Pipeline counts */}
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {counts.map((c) => (
            <div key={c.status} className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs">
              <p className="text-xs font-bold uppercase text-[#686B78]">{c.status}</p>
              <p className="text-2xl font-extrabold mt-1 tnum">{c.count}</p>
            </div>
          ))}
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FFDAD6] border border-[#BA1A1A]/40 px-4 py-3 text-sm font-semibold text-[#93000A]"
          >
            {error}
          </div>
        )}

        {/* Quick onboard form */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-4 shadow-xs flex flex-wrap items-end gap-3"
        >
          <label htmlFor="kitchen-name" className="flex-1 min-w-[200px] flex flex-col gap-1 text-xs font-bold">
            <span>Kitchen Name</span>
            <input
              id="kitchen-name"
              name="kitchenName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bandra Millet Kitchen"
              className="min-h-[44px] rounded-xl border border-[#DEC1B0] px-3 text-sm font-medium"
            />
          </label>
          <label htmlFor="kitchen-fssai" className="w-48 flex flex-col gap-1 text-xs font-bold">
            <span>FSSAI Number (optional)</span>
            <input
              id="kitchen-fssai"
              name="fssaiNumber"
              type="text"
              value={fssai}
              onChange={(e) => setFssai(e.target.value)}
              placeholder="11524001000999"
              className="min-h-[44px] rounded-xl border border-[#DEC1B0] px-3 text-sm font-medium tnum"
            />
          </label>
          <label htmlFor="kitchen-tier" className="w-32 flex flex-col gap-1 text-xs font-bold">
            <span>Licence Tier</span>
            <select
              id="kitchen-tier"
              name="licenceTier"
              value={tier}
              onChange={(e) => setTier(e.target.value as "basic" | "state")}
              className="min-h-[44px] rounded-xl border border-[#DEC1B0] px-3 text-sm font-medium bg-white"
            >
              <option value="basic">Basic</option>
              <option value="state">State</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={busyId === "create" || !name.trim()}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#FC8019] px-4 text-xs font-bold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Kitchen
          </button>
        </form>

        {/* Kitchen table */}
        {loading ? (
          <div className="h-56 rounded-2xl bg-[#FAE4D8] animate-pulse" />
        ) : (
          <section className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 shadow-xs overflow-x-auto">
            <table className="w-full text-left text-sm tnum">
              <thead>
                <tr className="border-b border-[#DEC1B0]/60 text-xs text-[#686B78] uppercase">
                  <th className="py-2 pr-4">Kitchen</th>
                  <th className="py-2 pr-4">FSSAI / Tier</th>
                  <th className="py-2 pr-4">Daily Cap</th>
                  <th className="py-2 pr-4">Trial Rating</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Pipeline Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEC1B0]/40">
                {kitchens.map((k) => {
                  const next = NEXT_STEP[k.status];
                  return (
                    <tr key={k.id}>
                      <td className="py-3 pr-4 font-bold flex items-center gap-2">
                        <ChefHat className="h-4 w-4 text-[#FC8019]" />
                        {k.name}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {k.fssaiNumber ? (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#1BA672]" />
                            {k.fssaiNumber} ({k.licenceTier})
                          </span>
                        ) : (
                          <span className="text-[#BA1A1A] font-semibold">Missing FSSAI</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">{k.dailyCap} meals/day</td>
                      <td className="py-3 pr-4">{k.rating ? `${k.rating.toFixed(1)} ★` : "—"}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${STATUS_BADGE[k.status]}`}
                        >
                          {k.status}
                        </span>
                      </td>
                      <td className="py-3">
                        {next && (
                          <button
                            type="button"
                            disabled={busyId === k.id}
                            onClick={() => void handleTransition(k, next)}
                            className="min-h-[38px] rounded-xl border border-[#DEC1B0] bg-[#FFF8F5] px-3 text-xs font-bold hover:bg-[#FFEADF]"
                          >
                            Move to {next}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </div>
  );
}
