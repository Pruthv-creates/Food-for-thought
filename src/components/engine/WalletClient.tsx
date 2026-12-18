"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Sparkles,
  Users,
  Wallet as WalletIcon,
} from "lucide-react";
import type { WalletEntry, WalletSummary } from "@/contracts/engine";
import { formatINR } from "@/lib/client/format";
import { engineFetch, useActivePersona } from "./clientFetch";

const KIND_META: Record<
  WalletEntry["kind"],
  { label: string; badgeClass: string; isCredit: boolean }
> = {
  skip_credit: { label: "Skip Credit (100%)", badgeClass: "bg-[#1BA672]/15 text-[#006C48]", isCredit: true },
  late_skip_credit: { label: "Late Skip Credit (50%)", badgeClass: "bg-[#FC8019]/15 text-[#984800]", isCredit: true },
  refund: { label: "Pass Refund", badgeClass: "bg-[#1BA672]/15 text-[#006C48]", isCredit: true },
  boost: { label: "Dineout +20% Boost", badgeClass: "bg-[#FF5C8A]/15 text-[#93000A]", isCredit: true },
  redeem_food: { label: "Used on Food Order", badgeClass: "bg-[#FFF1EA] text-[#574236]", isCredit: false },
  redeem_dineout: { label: "Used on Dineout", badgeClass: "bg-[#FFF1EA] text-[#574236]", isCredit: false },
  expire: { label: "Expired (60-day limit)", badgeClass: "bg-[#E5E7EB] text-[#686B78]", isCredit: false },
};

export function WalletClient() {
  const persona = useActivePersona();
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [ledger, setLedger] = useState<WalletEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWallet = useCallback(async () => {
    const [sum, rows] = await Promise.all([
      engineFetch<WalletSummary>("/api/wallet", { persona }),
      engineFetch<WalletEntry[]>("/api/wallet/ledger", { persona }),
    ]);
    return { sum, rows };
  }, [persona]);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { sum, rows } = await fetchWallet();
      setSummary(sum);
      setLedger(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet");
    } finally {
      setLoading(false);
    }
  }, [fetchWallet]);

  useEffect(() => {
    let active = true;
    fetchWallet()
      .then(({ sum, rows }) => {
        if (!active) return;
        setSummary(sum);
        setLedger(rows);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load wallet");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchWallet]);

  const balance = summary?.balancePaise ?? 0;
  const boostedValue = Math.round(balance * 1.2);

  return (
    <div className="flex flex-col gap-4 pb-6 text-[#1C1C1C]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Campus Wallet</h1>
          <p className="text-xs text-[#686B78]">Skip credits &amp; Dineout boost</p>
        </div>
        <Link
          href="/plan"
          className="inline-flex min-h-[40px] items-center rounded-full bg-[#FFF1EA] px-3 text-xs font-bold text-[#984800]"
        >
          Hostel Pass
        </Link>
      </div>

      <div className="flex flex-col gap-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#BA1A1A]/40 bg-[#FFDAD6] px-4 py-3 text-sm font-medium text-[#93000A] flex items-center justify-between"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadWallet()}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#93000A]"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-36 rounded-2xl bg-[#FAE4D8] animate-pulse" />
              <div className="h-20 rounded-2xl bg-[#FAE4D8] animate-pulse" />
              <div className="h-44 rounded-2xl bg-[#FAE4D8] animate-pulse" />
            </div>
          ) : (
            <>
              {/* Big Green Balance Card */}
              <section className="rounded-2xl bg-[#006C48] text-white p-5 shadow-sm flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7CF7BC]">
                    <WalletIcon className="h-4 w-4" />
                    Available Swiggy Credit
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                    60-day validity
                  </span>
                </div>
                <p className="text-4xl font-extrabold tracking-tight tnum" data-testid="wallet-balance">
                  {formatINR(balance)}
                </p>
                <p className="text-xs text-white/85">
                  Non-cashable · Use on any Food order or Dineout with friends (covers up to 50% of bill)
                </p>
              </section>

              {/* Expiring soon banner */}
              {summary?.expiringSoon && (
                <div className="rounded-2xl border border-[#FC8019]/50 bg-[#FFF1EA] px-4 py-3 flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-[#FC8019] shrink-0" />
                  <p className="text-xs font-semibold text-[#5E2A00] tnum">
                    <strong>{formatINR(summary.expiringSoon.amountPaise)}</strong> expiring on{" "}
                    {summary.expiringSoon.on} — redeem on your next order or Squad Table!
                  </p>
                </div>
              )}

              {/* Dineout Boost Nudge when balance >= ₹300 */}
              {balance >= 30000 && (
                <section className="rounded-2xl border border-[#FF5C8A]/40 bg-white p-4 shadow-xs flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="h-10 w-10 rounded-full bg-[#FF5C8A]/15 text-[#FF5C8A] inline-flex items-center justify-center shrink-0">
                      <Users className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold tnum">
                        Use on Dineout with 3+ friends: worth {formatINR(boostedValue)}
                      </p>
                      <p className="text-xs text-[#686B78] mt-0.5">
                        Get +20% instant boost (50/50 Swiggy + restaurant funded) on Squad Table bills.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/squad/new"
                    className="min-h-[44px] shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#FF5C8A] px-3 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Book
                  </Link>
                </section>
              )}

              {/* Ledger List */}
              <section aria-label="Wallet ledger" className="flex flex-col gap-2.5">
                <h2 className="text-base font-extrabold">Credit Ledger</h2>
                {ledger.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 p-5 text-center">
                    <Clock className="h-7 w-7 text-[#686B78] mx-auto mb-1.5" />
                    <p className="text-sm font-bold">No credit activity yet</p>
                    <p className="text-xs text-[#686B78] mt-1">
                      Skip a Hostel Pass meal ahead of time to earn 100% Swiggy credit.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white border border-[#DEC1B0]/60 divide-y divide-[#DEC1B0]/40 overflow-hidden">
                    {ledger.map((entry) => {
                      const meta = KIND_META[entry.kind];
                      const positive = entry.amountPaise > 0;
                      return (
                        <div
                          key={entry.id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`h-9 w-9 rounded-full inline-flex items-center justify-center shrink-0 ${
                                positive
                                  ? "bg-[#1BA672]/15 text-[#1BA672]"
                                  : "bg-[#FFF1EA] text-[#984800]"
                              }`}
                            >
                              {positive ? (
                                <ArrowDownLeft className="h-4 w-4" />
                              ) : (
                                <ArrowUpRight className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                              <p className="text-xs text-[#686B78] mt-0.5 truncate">
                                {entry.createdAt.slice(0, 10)}
                                {entry.expiresAt ? ` · exp ${entry.expiresAt.slice(0, 10)}` : ""}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-sm font-extrabold tnum shrink-0 ${
                              positive ? "text-[#1BA672]" : "text-[#1C1C1C]"
                            }`}
                          >
                            {positive ? "+" : ""}
                            {formatINR(entry.amountPaise)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
  );
}
