"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Store } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import type { CanteenOrder } from "@/lib/engine/canteen/service";
import { engineFetch } from "./clientFetch";
import { slotDayLabel } from "./slotDay";

export function OpsCanteenClient() {
  const [tickets, setTickets] = useState<CanteenOrder[]>([]);
  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [orders, overview] = await Promise.all([
      engineFetch<CanteenOrder[]>("/api/canteen/orders", { persona: "ops" }),
      engineFetch<{ online: boolean }>("/api/canteen", { persona: "ops" }),
    ]);
    return { orders, online: overview.online };
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .then(({ orders, online: isOn }) => {
        if (!active) return;
        setTickets(orders);
        setOnline(isOn);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load canteen tickets");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  async function advanceTicket(id: string, action: "mark_preparing" | "mark_ready") {
    setError(null);
    try {
      await engineFetch<CanteenOrder>(`/api/canteen/orders/${id}`, {
        method: "PATCH",
        persona: "ops",
        body: JSON.stringify({ action }),
      });
      const res = await load();
      setTickets(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function toggleCanteen() {
    setError(null);
    try {
      const res = await engineFetch<{ online: boolean }>("/api/canteen", {
        method: "PATCH",
        persona: "ops",
        body: JSON.stringify({ online: !online }),
      });
      setOnline(res.online);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Toggle failed");
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink pb-16">
      <div className="mx-auto max-w-5xl px-6 pt-6 flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/ops"
              aria-label="Back to Ops"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-surface"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand">
                Skip-the-Line Ticket Board (P2)
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight">TSEC Canteen Slots</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleCanteen()}
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                online ? "bg-fresh text-white" : "bg-danger text-white"
              }`}
            >
              <Store className="h-4 w-4" />
              {online ? "Canteen Online" : "Canteen Offline (WhatsApp mode)"}
            </button>
            <Link
              href="/canteen"
              className="min-h-[44px] inline-flex items-center rounded-xl border border-border-strong bg-surface px-4 text-xs font-bold"
            >
              Open Student View
            </Link>
          </div>
        </header>

        {error && (
          <div role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-48 rounded-2xl bg-brand-soft animate-pulse" />
        ) : tickets.length === 0 ? (
          <div className="rounded-2xl bg-surface border border-border p-8 text-center">
            <Clock className="h-8 w-8 text-brand mx-auto mb-2" />
            <p className="text-base font-extrabold">No canteen pre-orders yet</p>
            <p className="text-xs text-muted mt-1">
              Pre-order a meal from /canteen to see tickets ordered chronologically by 10-min pickup slot.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tickets.map((t) => (
              <article
                key={t.id}
                className="rounded-2xl bg-surface border border-border p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-brand">{slotDayLabel({ label: t.slotLabel, slotStartsAt: t.slotStartsAt })}</span>
                    <span className="font-mono text-muted">{t.orderRef}</span>
                  </div>
                  <p className="text-sm font-extrabold">{t.studentName}</p>
                  <ul className="text-xs text-muted space-y-0.5">
                    {t.items.map((i) => (
                      <li key={i.dishId}>
                        {i.quantity} × {i.name}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-border pt-3 flex items-center justify-between gap-2 tnum">
                  <div className="text-xs">
                    <span className="font-bold">{formatINR(t.totalPaise)}</span>
                    {t.otp && <span className="ml-2 font-mono text-fresh-text">OTP {t.otp}</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() => void advanceTicket(t.id, "mark_preparing")}
                        className="min-h-[36px] rounded-lg bg-brand-soft px-3 text-xs font-bold text-brand-text"
                      >
                        Prepare
                      </button>
                    )}
                    {t.status === "preparing" && (
                      <button
                        type="button"
                        onClick={() => void advanceTicket(t.id, "mark_ready")}
                        className="min-h-[36px] rounded-lg bg-fresh px-3 text-xs font-bold text-white"
                      >
                        Place on Shelf
                      </button>
                    )}
                    <span className="rounded-full bg-border px-2.5 py-1 text-[10px] font-bold uppercase">
                      {t.status.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
