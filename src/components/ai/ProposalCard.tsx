"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { RefreshCw } from "lucide-react";
import type { ConciergeProposal, ConstraintCard } from "@/contracts/ai";
import type { Cart, MenuItem } from "@/contracts/swiggy";
import { editCard, time12 } from "@/lib/ai/concierge/card";
import { splitCart, type SplitMode } from "@/lib/ai/concierge/shares";
import { formatINR } from "@/lib/client/format";

const panel = "rounded-3xl bg-white p-5 shadow-sm dark:bg-[#1E1E1E]";
const muted = "text-[#686B78] dark:text-[#A9ABB5]";
const secondary = "min-h-12 w-full rounded-2xl border border-black/15 px-4 text-left font-semibold disabled:opacity-45 dark:border-white/20";
const DIET_LABEL: Record<string, string> = { veg: "Veg", jain: "Jain", egg: "Egg", nonveg: "Non-veg", vegan: "Vegan", other: "Other" };

type Props = {
  card: ConstraintCard;
  proposal: ConciergeProposal;
  /** The dish being swapped, if any. */
  swapping: string | null;
  /** Dishes with no alternative left. */
  stuck: string[];
  onSwap: (itemId: string) => void;
  onReview: () => void;
  /** Plan again with a changed card (bigger budget, fewer people, later time). */
  onReplan: (card: ConstraintCard) => void;
};

export function ProposalCard(props: Props) {
  const { proposal } = props;
  return proposal.status === "ok" && proposal.cart ? <CartProposal {...props} cart={proposal.cart} /> : <Alternatives {...props} />;
}

function CartProposal({ card, proposal, cart, swapping, stuck, onSwap, onReview }: Props & { cart: Cart }) {
  const [mode, setMode] = useState<SplitMode>("equal");
  const people = card.people ?? 1;
  const shares = mode === "equal" ? proposal.shares : splitCart(cart, people, mode);
  const dish = (id: string) => proposal.dishes.find((d) => d.id === id);

  return (
    <section aria-label="Suggested order" className={panel}>
      <h2 className="text-[20px] font-extrabold leading-snug">{proposal.restaurants.map((r) => r.name).join(" + ")}</h2>
      <p className="mt-1 text-[15px] leading-relaxed">{proposal.explanation}</p>

      <ul className="mt-4 divide-y divide-black/5 dark:divide-white/10">
        {cart.items.map((i) => (
          <li key={i.itemId} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold leading-snug">
                {i.quantity} × {i.name}
              </p>
              <DishFacts dish={dish(i.itemId)} />
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <span className="font-semibold tabular-nums">{formatINR(i.totalPaise)}</span>
              {stuck.includes(i.itemId) ? (
                <span role="status" className={clsx("inline-flex min-h-11 items-center text-[14px]", muted)}>No other option fits</span>
              ) : (
                <button type="button" aria-label={`Swap ${i.name}`} disabled={swapping !== null} onClick={() => onSwap(i.itemId)} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-[#B8500A] disabled:opacity-45 dark:text-[#FC8019]">
                  <RefreshCw size={15} aria-hidden className={clsx(swapping === i.itemId && "motion-safe:animate-spin")} />
                  {swapping === i.itemId ? "Swapping" : "Swap"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Bill cart={cart} />

      {people > 1 && (
        <div className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Who pays what</h3>
            <div role="group" aria-label="How to split" className="flex rounded-full border border-black/15 p-0.5 dark:border-white/20">
              {(["equal", "items"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={clsx("min-h-10 whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold", mode === m && "bg-[#1C1C1C] text-white dark:bg-white dark:text-[#1C1C1C]")}>
                  {m === "equal" ? "Equally" : "By dish"}
                </button>
              ))}
            </div>
          </div>
          <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">
            {shares.map((s, n) => (
              <li key={s.personLabel} className="flex items-center gap-3">
                <span aria-hidden className={clsx("grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-semibold", n === 0 ? "bg-[#FC8019] text-[#1C1C1C]" : "bg-black/10 dark:bg-white/15")}>
                  {n + 1}
                </span>
                <span className="min-w-0 flex-1 text-[15px] leading-snug">
                  {s.personLabel}
                  {mode === "items" && <span className={clsx("block truncate text-[13px]", muted)}>{s.itemIds.map((id) => dish(id)?.name).join(", ")}</span>}
                </span>
                <span className="font-semibold tabular-nums">{formatINR(s.sharePaise)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Notes notes={proposal.notes} />
      <button type="button" disabled={swapping !== null} onClick={onReview} className="mt-5 min-h-12 w-full rounded-2xl bg-[#FC8019] text-base font-extrabold text-[#1C1C1C] disabled:opacity-45">
        Review order
      </button>
    </section>
  );
}

/** Nothing to order yet: says what is impossible and offers changes that work. */
function Alternatives({ card, proposal, onReplan }: Props) {
  const { cheapestThatFits: cheapest, bestUnderBudget: under, earliestBy } = proposal;
  const fed = under?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const raised = cheapest && Math.ceil(cheapest.totalPaise / 100) * 100;
  const snackOnly = proposal.notes.some((n) => n.includes("snack"));
  return (
    <section aria-label="No order yet" className={panel}>
      <p className="text-[17px] font-semibold leading-snug">{proposal.explanation}</p>
      <div className="mt-4 space-y-4">
        {cheapest && raised && (
          <div>
            <CartLines cart={cheapest} label="Cheapest for everyone" />
            <button type="button" className={clsx(secondary, "mt-2 border-[#FC8019] bg-[#FC8019]/10")} onClick={() => onReplan(editCard(card, { budgetTotalPaise: raised }))}>
              Raise the budget to {formatINR(raised)}
            </button>
          </div>
        )}
        {under && (
          <div>
            <CartLines cart={under} label={`Best within ${formatINR(card.budgetTotalPaise ?? 0)}`} />
            {!snackOnly && (
              <button type="button" className={clsx(secondary, "mt-2")} onClick={() => onReplan(editCard(card, { people: fed, budgetTotalPaise: card.budgetTotalPaise }))}>
                Order for {fed === 1 ? "1 person" : `${fed} people`} instead
              </button>
            )}
          </div>
        )}
        {proposal.status === "too_late" && earliestBy && (
          <>
            <button type="button" className={clsx(secondary, "border-[#FC8019] bg-[#FC8019]/10")} onClick={() => onReplan(editCard(card, { deliverBy: earliestBy }))}>
              Deliver by {time12(earliestBy)} instead
            </button>
            <button type="button" className={secondary} onClick={() => onReplan(editCard(card, { deliverBy: null }))}>
              Any time is fine
            </button>
          </>
        )}
      </div>
      <Notes notes={proposal.notes} />
    </section>
  );
}

function CartLines({ cart, label }: { cart: Cart; label: string }) {
  return (
    <>
      <p className="flex justify-between gap-3 text-[15px] font-semibold">
        {label}
        <span className="tabular-nums">{formatINR(cart.totalPaise)}</span>
      </p>
      <p className={clsx("text-[15px] leading-snug", muted)}>{cart.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>
    </>
  );
}

function DishFacts({ dish }: { dish: MenuItem | undefined }) {
  if (!dish) return null;
  const tags = dish.dietTags.includes("jain") || dish.dietTags.includes("vegan") ? dish.dietTags.filter((t) => t !== "veg") : dish.dietTags;
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[13px]">
      {tags.map((t) => (
        <span key={t} className={clsx("rounded-full px-2.5 py-0.5 font-semibold", t === "nonveg" ? "bg-[#B3261E]/10 text-[#8C1D18] dark:text-[#F2B8B5]" : t === "egg" ? "bg-[#FFC043]/25 text-[#6B4A00] dark:text-[#FFD98A]" : "bg-[#1BA672]/15 text-[#0B5E3F] dark:text-[#7BE0B8]")}>
          {DIET_LABEL[t]}
        </span>
      ))}
      {dish.proteinG !== null && <span className={muted}>{dish.proteinG} g protein</span>}
    </p>
  );
}

export function Bill({ cart }: { cart: Cart }) {
  const rows: [string, number][] = [
    ["Food", cart.itemTotalPaise],
    ["Delivery", cart.deliveryFeePaise],
    ["Platform fee", cart.platformFeePaise],
    ["Taxes", cart.taxesPaise],
    ...(cart.discountPaise ? ([[`Coupon ${cart.couponCode ?? ""}`.trim(), -cart.discountPaise]] as [string, number][]) : []),
  ];
  return (
    <dl className="mt-2 space-y-1 border-t border-black/10 pt-3 text-[15px] dark:border-white/15">
      {rows.map(([label, paise]) => (
        <div key={label} className={clsx("flex justify-between", muted)}>
          <dt>{label}</dt>
          <dd className="tabular-nums">{formatINR(paise)}</dd>
        </div>
      ))}
      <div className="flex justify-between pt-1 text-[17px] font-extrabold">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatINR(cart.totalPaise)}</dd>
      </div>
    </dl>
  );
}

function Notes({ notes }: { notes: string[] }) {
  if (!notes.length) return null;
  return (
    <ul className={clsx("mt-4 space-y-1.5 text-[14px] leading-snug", muted)}>
      {notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}
