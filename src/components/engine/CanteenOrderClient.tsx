"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Copy, MessageSquare, RefreshCw, ShieldAlert } from "lucide-react";
import { formatINR } from "@/lib/client/format";
import type { CanteenOrder } from "@/lib/engine/canteen/service";
import { engineFetch, invalidateApiCache, useActivePersona } from "./clientFetch";
import { slotDayLabel } from "./slotDay";

export function CanteenOrderClient({ orderId }: { orderId: string }) {
  const persona = useActivePersona();
  const router = useRouter();
  const [order, setOrder] = useState<CanteenOrder | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    const res = await engineFetch<CanteenOrder>(`/api/canteen/orders/${orderId}`, { persona });
    return res;
  }, [orderId, persona]);

  useEffect(() => {
    let active = true;
    loadOrder()
      .then((res) => {
        if (!active) return;
        setOrder(res);
        setOtpInput(res.otp ?? "");
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load canteen order");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadOrder]);

  async function handleCollect(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await engineFetch<CanteenOrder>(`/api/canteen/orders/${order.id}`, {
        method: "PATCH",
        persona,
        body: JSON.stringify({ action: "collect", otp: otpInput.trim() }),
      });
      setOrder(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Collection failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSwap(dishId: string) {
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      const swapped = await engineFetch<CanteenOrder>(`/api/canteen/orders/${order.id}`, {
        method: "PATCH",
        persona,
        body: JSON.stringify({ action: "swap", swapDishId: dishId }),
      });
      invalidateApiCache("wallet");
      router.push(`/canteen/orders/${swapped.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-8 text-ink">
      <div className="flex items-center justify-between">
        <Link
          href="/canteen"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-brand-text"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Canteen
        </Link>
        <Link
          href="/drop/b"
          className="inline-flex min-h-[40px] items-center rounded-full bg-brand-soft px-3 text-xs font-bold text-brand-text"
        >
          Open Shelf B
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </div>
      )}

      {loading || !order ? (
        <div className="h-48 rounded-2xl bg-brand-soft animate-pulse" />
      ) : (
        <>
          {/* Header summary */}
          <section className="rounded-2xl bg-surface border border-border p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-muted">{order.orderRef}</span>
              <span className="rounded-full bg-fresh-soft px-2.5 py-0.5 text-xs font-bold uppercase text-fresh-text">
                {order.status.replace(/_/g, " ")}
              </span>
            </div>
            <h1 className="text-lg font-extrabold">Pickup: {slotDayLabel({ label: order.slotLabel, slotStartsAt: order.slotStartsAt })}</h1>
            <p className="text-xs text-muted flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-brand" />
              15-min late pickup hold until {new Date(order.holdUntil).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </p>
            <div className="border-t border-border pt-2 space-y-1 text-sm tnum">
              {order.items.map((item) => (
                <div key={item.dishId} className="flex justify-between">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-bold">{formatINR(item.unitPricePaise * item.quantity)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Sold-out instant refund + swap offers */}
          {order.status === "sold_out_refund" && (
            <section className="rounded-2xl border border-brand bg-brand-soft p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 text-brand-text shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-extrabold text-brand-text">
                    Item sold out — instant refund of {formatINR(order.refundPaise)} credited!
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {order.swappedToId ? (
                      <Link href={`/canteen/orders/${order.swappedToId}`} className="font-bold underline">
                        You swapped this. See the new order.
                      </Link>
                    ) : (
                      <>Pick a 1-tap swap below for your {order.slotLabel} slot:</>
                    )}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {order.swapOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="rounded-xl bg-surface p-3 flex items-center justify-between gap-2 border border-border"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{offer.name}</p>
                      <p className="text-xs text-muted tnum">{formatINR(offer.pricePaise)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSwap(offer.id)}
                      className="min-h-[40px] shrink-0 inline-flex items-center gap-1 rounded-xl bg-brand px-3 text-xs font-bold text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Swap
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Offline WhatsApp fallback preview */}
          {order.status === "offline_fallback" && (
            <section className="rounded-2xl border border-fresh/50 bg-fresh-soft p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-fresh-text">
                <MessageSquare className="h-4 w-4" />
                WhatsApp Fallback Message Preview
              </div>
              <p className="rounded-xl bg-surface p-3 text-xs font-mono text-ink border border-border">
                {order.whatsappPreview}
              </p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(order.whatsappPreview);
                  setCopiedWa(true);
                  setTimeout(() => setCopiedWa(false), 2000);
                }}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-fresh text-white text-xs font-bold"
              >
                <Copy className="h-4 w-4" />
                {copiedWa ? "Copied WhatsApp Message" : "Copy WhatsApp Pre-Order"}
              </button>
            </section>
          )}

          {/* OTP Pickup Shelf Card */}
          {order.otp && order.status !== "collected" && order.status !== "expired" && (
            <section className="rounded-2xl bg-[#3B2E26] text-[#FFEDE4] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-brand">
                  Pickup Shelf B · Slot #{order.shelfSlot ?? 1}
                </span>
                <span className="text-xs text-[#7CF7BC] font-bold">OTP Ready</span>
              </div>
              <p className="text-4xl font-extrabold tracking-[0.25em] text-center tnum" data-testid="canteen-otp">
                {order.otp}
              </p>
              <form onSubmit={handleCollect} className="flex gap-2">
                <input
                  id="canteen-otp-input"
                  name="otp"
                  type="text"
                  maxLength={4}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 4-digit OTP"
                  className="flex-1 min-h-[44px] rounded-xl bg-surface px-3 text-sm font-bold text-ink tnum"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] rounded-xl bg-fresh px-4 text-xs font-extrabold text-white"
                >
                  {busy ? "Verifying..." : "Collect Order"}
                </button>
              </form>
            </section>
          )}

          {order.status === "collected" && (
            <div className="rounded-2xl bg-fresh-soft border border-fresh/40 p-4 flex items-center gap-3 text-sm font-extrabold text-fresh-text">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Collected with OTP! Enjoy your meal.</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
