"use client";

import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import type { ConstraintCard } from "@/contracts/ai";
import { Order, PaymentOption, type Cart } from "@/contracts/swiggy";
import { PLACE_LABELS } from "@/lib/ai/concierge/card";
import { formatINR } from "@/lib/client/format";
import { callApi, messageOf } from "./api";
import { Bill } from "./ProposalCard";

const field = "min-h-11 rounded-xl border border-black/15 bg-white px-3 text-[15px] font-semibold dark:border-white/20 dark:bg-[#2A2A2A]";

/** The only place in /ask and /reel that orders. It needs the cart's confirmToken and a tap on "Place order". */
export function ConfirmSheet({ card, cart, confirmToken, onPlace, onClose, onPlaced }: {
  card: Pick<ConstraintCard, "deliverTo" | "missing">;
  cart: Cart;
  confirmToken: string;
  onPlace: (place: ConstraintCard["deliverTo"]) => void;
  onClose: () => void;
  onPlaced: (order: Order) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState<PaymentOption[]>([]);
  const [payment, setPayment] = useState("");
  const [state, setState] = useState<"idle" | "placing">("idle");
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const placeId = useId();
  const payId = useId();
  const placeUnknown = card.missing.includes("deliverTo");

  useEffect(() => {
    const d = dialog.current!;
    if (!d.open) {
      if (d.showModal) d.showModal();
      else d.setAttribute("open", "");
    }
    let live = true;
    callApi("/api/swiggy/payment-options", z.array(PaymentOption))
      .then((all) => {
        if (!live) return;
        const usable = all.filter((o) => o.available);
        setOptions(usable);
        setPayment(usable[0]?.id ?? "");
      })
      .catch((e) => live && setError(messageOf(e)));
    return () => {
      live = false;
    };
  }, []);

  async function place() {
    setState("placing");
    setError(null);
    try {
      onPlaced(await callApi("/api/swiggy/orders", Order, { confirmToken, paymentMethodId: payment }));
    } catch (e) {
      setError(messageOf(e));
      setState("idle");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (state === "idle") onClose();
      }}
      className="mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-white p-5 text-[#1C1C1C] backdrop:bg-black/50 dark:bg-[#1E1E1E] dark:text-[#F5F5F5] dark:scheme-dark"
    >
      <h2 id={titleId} className="text-[22px] font-extrabold">Check your order</h2>
      <ul className="mt-3 space-y-1.5 text-[15px]">
        {cart.items.map((i) => (
          <li key={i.itemId} className="flex justify-between gap-3">
            <span>{i.quantity} × {i.name}</span>
            <span className="tabular-nums">{formatINR(i.totalPaise)}</span>
          </li>
        ))}
      </ul>
      <Bill cart={cart} />

      <div className="mt-4 flex items-center justify-between gap-4">
        <label htmlFor={placeId} className="text-[15px]">Deliver to</label>
        <select id={placeId} className={field} value={placeUnknown ? "" : card.deliverTo} onChange={(e) => onPlace(e.target.value as ConstraintCard["deliverTo"])}>
          {placeUnknown && <option value="" disabled>Choose a place</option>}
          {Object.entries(PLACE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex items-center justify-between gap-4">
        <label htmlFor={payId} className="text-[15px]">Pay with</label>
        <select id={payId} className={field} value={payment} disabled={!options.length} onChange={(e) => setPayment(e.target.value)}>
          {!options.length && <option value="">Loading</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </div>

      {error && <p role="alert" className="mt-4 text-[15px] leading-relaxed text-[#8C1D18] dark:text-[#F2B8B5]">{error}</p>}
      <button type="button" disabled={placeUnknown || !payment || state === "placing"} onClick={() => void place()} className="mt-5 min-h-12 w-full rounded-2xl bg-[#FC8019] text-base font-extrabold text-[#1C1C1C] disabled:opacity-45">
        {state === "placing" ? "Placing order" : `Place order, ${formatINR(cart.totalPaise)}`}
      </button>
      <button type="button" disabled={state === "placing"} onClick={onClose} className="mt-2 min-h-12 w-full rounded-2xl font-semibold disabled:opacity-45">
        Go back
      </button>
    </dialog>
  );
}
