"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { ConciergeProposal, ConstraintCard as CardSchema, type ConstraintCard as Card } from "@/contracts/ai";
import type { Order } from "@/contracts/swiggy";
import { describeCard, editCard } from "@/lib/ai/concierge/card";
import { useActivePersona } from "@/lib/client/api";
import { formatINR } from "@/lib/client/format";
import { callApi, messageOf } from "./api";
import { ConfirmSheet } from "./ConfirmSheet";
import { ConstraintCard } from "./ConstraintCard";
import { ProposalCard } from "./ProposalCard";

const EXAMPLES = [
  "₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe",
  "₹150 per head, 6 of us, veg lunch",
  "Jain dinner for 4 at the hostel gate",
];
const MAX = 500;
type History = { role: "user" | "assistant"; text: string }[];

/** Campus Concierge: a sentence → editable constraints → a real cart → an explicit "Place order". */
export function AskScreen() {
  // The cart belongs to the persona, so a switch starts a new conversation.
  return <Conversation key={useActivePersona()} />;
}

function Conversation() {
  const [messages, setMessages] = useState<string[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"reading" | "planning" | null>(null);
  const [error, setError] = useState<{ message: string; retry: () => void } | null>(null);
  const [proposal, setProposal] = useState<ConciergeProposal | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [stuck, setStuck] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);

  // A finished plan or order is shown from its top; everything else scrolls to the newest message.
  const finished = proposal?.confirmToken ?? proposal?.explanation ?? null;
  useEffect(() => {
    if (!messages.length) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const target = finished || order ? result : end;
    target.current?.scrollIntoView?.({ block: target === result ? "start" : "end", behavior: calm ? "auto" : "smooth" });
    // A swap changes the token but should not move the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, busy, error, order]);

  function clearPlan() {
    setProposal(null);
    setSeen([]);
    setStuck([]);
    setReviewing(false);
    setError(null);
  }

  async function ask(text: string, shown: string[]) {
    clearPlan();
    setOrder(null);
    setBusy("reading");
    const history: History = card
      ? [...shown.slice(0, -1).slice(-3).map((t) => ({ role: "user" as const, text: t })), { role: "assistant", text: describeCard(card) }]
      : [];
    try {
      setCard(await callApi("/api/ai/concierge/parse", CardSchema, { message: text, history }));
    } catch (e) {
      setError({ message: messageOf(e), retry: () => void ask(text, shown) });
    } finally {
      setBusy(null);
    }
  }

  async function plan(constraints: Card) {
    clearPlan();
    setCard(constraints);
    setBusy("planning");
    try {
      setProposal(await callApi("/api/ai/concierge/plan", ConciergeProposal, { constraints }));
    } catch (e) {
      setError({ message: messageOf(e), retry: () => void plan(constraints) });
    } finally {
      setBusy(null);
    }
  }

  async function swap(constraints: Card, itemId: string) {
    setSwapping(itemId);
    try {
      const next = await callApi("/api/ai/concierge/plan", ConciergeProposal, { constraints, swap: { itemId, seen: seen.slice(-50) } });
      setProposal(next);
      if (next.cart?.items.some((i) => i.itemId === itemId)) setStuck([...stuck, itemId]);
      else setSeen([...seen, itemId]);
    } catch (e) {
      setProposal(null);
      setError({ message: messageOf(e), retry: () => void plan(constraints) });
    } finally {
      setSwapping(null);
    }
  }

  function send(text: string) {
    const message = text.trim();
    if (!message || busy || swapping) return;
    const shown = [...messages, message];
    setMessages(shown);
    setDraft("");
    void ask(message, shown);
  }

  function startOver() {
    clearPlan();
    setOrder(null);
    setCard(null);
    setMessages([]);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  return (
    // StudentShell draws the frame, the top bar and the bottom nav; this fills the space between them.
    <div className="-mx-4 -mb-4 flex flex-1 flex-col text-[#1C1C1C] dark:text-[#F5F5F5] dark:scheme-dark">
      <header className="px-5 pb-2 pt-2">
        <h1 className="text-[28px] font-extrabold leading-tight">What are we eating?</h1>
      </header>

      <div className="flex-1 space-y-4 px-5 py-4" aria-live="polite" aria-busy={busy !== null}>
        {!messages.length && (
          <>
            <p className="text-base leading-relaxed">
              Tell me how many people, your budget, diet and when you need it. English, Hindi or Hinglish all work.
            </p>
            <ul className="space-y-2">
              {EXAMPLES.map((x) => (
                <li key={x}>
                  <button type="button" onClick={() => send(x)} className="min-h-11 w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-left text-[15px] leading-snug dark:border-white/15 dark:bg-[#1E1E1E]">
                    {x}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {messages.map((m, i) => (
          <p key={i} className="ml-auto w-fit max-w-[85%] break-words rounded-3xl rounded-br-md bg-[#FC8019] px-4 py-3 text-[15px] font-semibold leading-snug text-[#1C1C1C]">
            {m}
          </p>
        ))}

        {card && busy !== "reading" && !order && (
          <div inert={busy !== null || swapping !== null}>
            <ConstraintCard
              card={card}
              onChange={(c) => {
                clearPlan();
                setCard(c);
              }}
              onConfirm={() => void plan(card)}
            />
          </div>
        )}

        <div ref={result} className="scroll-mt-20">
          {busy ? (
            <CardSkeleton label={busy === "reading" ? "Reading your request" : "Checking menus, prices and delivery times"} />
          ) : error ? (
            <div role="alert" className="rounded-3xl bg-white p-5 dark:bg-[#1E1E1E]">
              <p className="text-[15px] leading-relaxed">{error.message}</p>
              <button type="button" onClick={error.retry} className="mt-3 min-h-11 rounded-2xl border border-black/15 px-5 font-semibold dark:border-white/20">
                Try again
              </button>
            </div>
          ) : order ? (
            <OrderCard order={order} onAgain={startOver} />
          ) : (
            card && proposal && (
              <ProposalCard card={card} proposal={proposal} swapping={swapping} stuck={stuck} onSwap={(id) => void swap(card, id)} onReview={() => setReviewing(true)} onReplan={(c) => void plan(c)} />
            )
          )}
        </div>
        <div ref={end} className="scroll-mb-40" />
      </div>

      <form onSubmit={submit} className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-20 flex items-end gap-2 border-t border-black/5 bg-[#FFF7F2] p-4 dark:border-white/10 dark:bg-[#121212]">
        <textarea
          aria-label="Your request"
          rows={1}
          maxLength={MAX}
          value={draft}
          placeholder={card ? "Try “make it 6 people”" : "₹400 for 2, veg, by 9 PM"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-black/15 bg-white px-4 py-3 text-base placeholder:text-[#686B78] dark:border-white/20 dark:bg-[#1E1E1E] dark:placeholder:text-[#A9ABB5]"
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim() || busy !== null || swapping !== null} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#FC8019] text-[#1C1C1C] disabled:opacity-45">
          <ArrowUp size={22} />
        </button>
      </form>
      {reviewing && card && proposal?.cart && proposal.confirmToken && (
        <ConfirmSheet
          card={card}
          cart={proposal.cart}
          confirmToken={proposal.confirmToken}
          onPlace={(deliverTo) => setCard(editCard(card, { deliverTo }))}
          onClose={() => setReviewing(false)}
          onPlaced={(o) => {
            clearPlan();
            setOrder(o);
          }}
        />
      )}
    </div>
  );
}

/** Until Shreyas's /orders/[id] page exists (PRD 5.5), the order is confirmed here. */
function OrderCard({ order, onAgain }: { order: Order; onAgain: () => void }) {
  return (
    <section aria-label="Order placed" role="status" className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#1E1E1E]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-extrabold">Order placed</h2>
        {order.isDemo && <span className="rounded-full bg-[#FFC043]/30 px-3 py-1 text-[14px] font-semibold text-[#6B4A00] dark:text-[#FFD98A]">Demo order</span>}
      </div>
      <p className="mt-2 text-[15px] leading-relaxed">
        {order.etaMinutes !== null && `Arriving in about ${order.etaMinutes} min. `}
        {order.isDemo && "No real order was sent to Swiggy and nothing was charged."}
      </p>
      <ul className="mt-3 text-[15px]">
        {order.items.map((i) => (
          <li key={i.itemId}>{i.quantity} × {i.name}</li>
        ))}
      </ul>
      <p className="mt-2 font-semibold">Total {formatINR(order.totalPaise)}</p>
      <button type="button" onClick={onAgain} className="mt-4 min-h-11 rounded-2xl border border-black/15 px-5 font-semibold dark:border-white/20">
        Start a new order
      </button>
    </section>
  );
}

function CardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="rounded-3xl bg-white p-5 dark:bg-[#1E1E1E]">
      <p className="mb-4 text-[15px]">{label}</p>
      <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
        {["w-2/3", "w-full", "w-5/6", "w-1/2", "w-full"].map((w, i) => (
          <div key={i} className={`h-6 rounded-full bg-black/10 dark:bg-white/10 ${w}`} />
        ))}
      </div>
    </div>
  );
}
