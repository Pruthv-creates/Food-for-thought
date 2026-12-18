"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, MessageSquare, Minus, Plus, ShieldAlert, Store, WifiOff } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import type { CanteenMenuItem, CanteenOrder, CanteenSlot } from "@/lib/engine/canteen/service";
import { engineFetch, useActivePersona } from "./clientFetch";
import { slotDayLabel } from "./slotDay";

interface CanteenOverview {
  id: string;
  name: string;
  dropPointId: string;
  online: boolean;
  holdMinutes: number;
  slots: CanteenSlot[];
  menu: CanteenMenuItem[];
}

export function CanteenClient() {
  const persona = useActivePersona();
  const router = useRouter();
  const [data, setData] = useState<CanteenOverview | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [qtyByDish, setQtyByDish] = useState<Record<string, number>>({});
  const [simulateSoldOut, setSimulateSoldOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await engineFetch<CanteenOverview>("/api/canteen", { persona });
    return res;
  }, [persona]);

  useEffect(() => {
    let active = true;
    load()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load canteen");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  const slotId = selectedSlotId ?? data?.slots.find((s) => s.booked < s.capacity)?.id;

  const totalPaise = useMemo(() => {
    if (!data) return 0;
    return data.menu.reduce((sum, item) => sum + item.pricePaise * (qtyByDish[item.id] ?? 0), 0);
  }, [data, qtyByDish]);

  const totalCount = useMemo(
    () => Object.values(qtyByDish).reduce((s, q) => s + q, 0),
    [qtyByDish],
  );

  async function toggleOnline() {
    if (!data) return;
    setError(null);
    try {
      await engineFetch<{ online: boolean }>("/api/canteen", {
        method: "PATCH",
        persona,
        body: JSON.stringify({ online: !data.online }),
      });
      const refreshed = await load();
      setData(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle canteen status");
    }
  }

  async function handlePreOrder() {
    if (totalCount === 0 || !slotId) return;
    setSubmitting(true);
    setError(null);
    try {
      const items = Object.entries(qtyByDish)
        .filter(([, q]) => q > 0)
        .map(([dishId, quantity]) => ({ dishId, quantity }));
      const order = await engineFetch<CanteenOrder>("/api/canteen/orders", {
        method: "POST",
        persona,
        body: JSON.stringify({
          slotId,
          items,
          simulateSoldOut,
        }),
      });
      router.push(`/canteen/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pre-order failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-8 text-ink">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Skip-the-Line Canteen</h1>
          <p className="text-xs text-muted">Pre-order 10-min pickup slots · 15-min hold</p>
        </div>
        <Link
          href="/plan"
          className="inline-flex min-h-[40px] items-center rounded-full bg-brand-soft px-3 text-xs font-bold text-brand-text"
        >
          Hostel Pass
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-24 rounded-2xl bg-brand-soft animate-pulse" />
          <div className="h-36 rounded-2xl bg-brand-soft animate-pulse" />
        </div>
      ) : (
        <>
          {/* Canteen Status & Demo Toggles */}
          <section className="rounded-2xl bg-[#3B2E26] text-[#FFEDE4] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="h-5 w-5 text-brand" />
                <div>
                  <h2 className="text-base font-extrabold">{data.name}</h2>
                  <p className="text-xs text-[#FFEDE4]/80">Pickup shelf B · OTP collection</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void toggleOnline()}
                className={`min-h-[36px] rounded-full px-3 text-xs font-bold ${
                  data.online ? "bg-[#1BA672]/25 text-[#7CF7BC]" : "bg-[#FF5C8A]/25 text-[#FFB4AB]"
                }`}
              >
                {data.online ? "Online" : "Offline (WhatsApp)"}
              </button>
            </div>

            {!data.online && (
              <div className="rounded-xl bg-white/10 p-3 flex items-center gap-2 text-xs">
                <WifiOff className="h-4 w-4 text-[#FFB4AB] shrink-0" />
                <span>
                  Canteen counter offline — pre-orders generate a WhatsApp fallback message preview.
                </span>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[#FFEDE4]/90 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateSoldOut}
                onChange={(e) => setSimulateSoldOut(e.target.checked)}
                className="accent-brand"
              />
              <span>Demo: simulate item sold out after payment (instant refund + swap offer)</span>
            </label>
          </section>

          {/* 10-Minute Pickup Slot Picker */}
          <section aria-label="10-minute pickup slots" className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brand" />
                Pick a 10-min Pickup Slot
              </h2>
              <span className="text-[11px] font-semibold text-muted">Hold: 15 min</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {data.slots.map((slot) => {
                const selected = slot.id === slotId;
                const full = slot.booked >= slot.capacity;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={full}
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`min-h-[52px] rounded-2xl border p-3 text-left transition ${
                      selected
                        ? "border-brand bg-brand-soft"
                        : "border-border bg-surface"
                    } disabled:opacity-45`}
                  >
                    <p className="text-sm font-extrabold tnum">{slotDayLabel(slot)}</p>
                    <p className="text-[11px] font-semibold text-muted tnum">
                      {slot.capacity - slot.booked}/{slot.capacity} left
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Menu */}
          <section aria-label="Canteen menu" className="space-y-2">
            <h2 className="text-sm font-extrabold">Canteen Menu</h2>
            <div className="space-y-2">
              {data.menu.map((item) => {
                const qty = qtyByDish[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface border border-border p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{item.name}</p>
                      <p className="text-xs text-muted tnum">
                        {formatINR(item.pricePaise)}
                        {item.proteinG ? ` · ${item.proteinG}g protein` : ""}
                        {item.kcal ? ` · ${item.kcal} kcal` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {qty > 0 ? (
                        <div className="inline-flex items-center gap-2 rounded-xl border border-brand bg-brand-soft px-2 py-1">
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() =>
                              setQtyByDish((p) => ({ ...p, [item.id]: Math.max(0, qty - 1) }))
                            }
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-surface"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="text-xs font-extrabold tnum w-4 text-center">{qty}</span>
                          <button
                            type="button"
                            aria-label={`Add more ${item.name}`}
                            onClick={() => setQtyByDish((p) => ({ ...p, [item.id]: qty + 1 }))}
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-brand text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setQtyByDish((p) => ({ ...p, [item.id]: 1 }))}
                          className="min-h-[40px] rounded-xl border border-border-strong bg-canvas px-3.5 text-xs font-bold text-brand-text"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Checkout Bar */}
          {totalCount > 0 && (
            <div className="sticky bottom-20 z-20 rounded-2xl bg-[#1C1C1C] text-white p-3.5 shadow-lg flex items-center justify-between gap-3">
              <div className="tnum">
                <p className="text-xs text-white/75">{totalCount} item(s) · simulated pay</p>
                <p className="text-base font-extrabold">{formatINR(totalPaise)}</p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePreOrder()}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-extrabold text-white"
              >
                {!data.online ? (
                  <>
                    <MessageSquare className="h-4 w-4" />
                    Preview WhatsApp
                  </>
                ) : simulateSoldOut ? (
                  <>
                    <ShieldAlert className="h-4 w-4" />
                    Test Sold-Out
                  </>
                ) : submitting ? (
                  "Booking..."
                ) : (
                  "Pre-Order & Pay"
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
