"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Mic } from "lucide-react";
import { ConciergeProposal, ConstraintCard as CardSchema, type ConstraintCard as Card } from "@/contracts/ai";
import type { Diet } from "@/contracts/common";
import type { Order } from "@/contracts/swiggy";
import { describeCard, dietOfCraving, editCard, withSavedDiet } from "@/lib/ai/concierge/card";
import { useActivePersona } from "@/lib/client/api";
import { loadProfile, useProfile } from "@/lib/client/hooks";
import { callApi, isFinal, messageOf } from "./api";
import { ConfirmSheet } from "./ConfirmSheet";
import { ConstraintCard, DIET_NAMES } from "./ConstraintCard";
import { OrderCard } from "./OrderCard";
import { ProposalCard } from "./ProposalCard";
import { useSpeech } from "./useSpeech";
import { VoicePanel } from "./VoicePanel";

const EXAMPLES = [
  "₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe",
  "₹150 per head, 6 of us, veg lunch",
  "Jain dinner for 4 at the hostel gate",
];
const MAX = 500;
type History = { role: "user" | "assistant"; text: string }[];

/** Campus Concierge: a spoken or typed sentence → editable constraints → a real cart → an explicit "Place order". */
export function AskScreen() {
  // The cart belongs to the persona, so a switch starts a new conversation.
  return <Conversation key={useActivePersona()} />;
}

function Conversation() {
  const [messages, setMessages] = useState<string[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"reading" | "planning" | null>(null);
  const [error, setError] = useState<{ message: string; retry: (() => void) | null } | null>(null);
  /** Messages that were no food request. They stay on screen but are not part of the order. */
  const [ignored, setIgnored] = useState<string[]>([]);
  const [proposal, setProposal] = useState<ConciergeProposal | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [stuck, setStuck] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  /** The diet that came from the profile and not from the student's words. */
  const [profileDiet, setProfileDiet] = useState<Diet | null>(null);
  const speech = useSpeech((text) => send(text.slice(0, MAX), true));
  const savedDiet = useProfile().data?.diet;
  const latestDiet = useRef(savedDiet);
  useEffect(() => {
    latestDiet.current = savedDiet;
  }, [savedDiet]);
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

  /** Shows a card, with the diet from the profile when the student named none. */
  function showCard(said: Card, saved = latestDiet.current): Card {
    const next = withSavedDiet(said, saved);
    if (next !== said) setProfileDiet(next.diet[0]);
    setCard(next);
    return next;
  }

  async function ask(text: string, shown: string[], spoken: boolean) {
    clearPlan();
    setOrder(null);
    setBusy("reading");
    const history: History = card
      ? [...shown.slice(0, -1).filter((t) => !ignored.includes(t)).slice(-3).map((t) => ({ role: "user" as const, text: t })), { role: "assistant", text: describeCard(card) }]
      : [];
    let next: Card;
    try {
      const said = await callApi("/api/ai/concierge/parse", CardSchema, { message: text, history });
      // The profile is normally here by now. Without one the order stays veg, and the plan says so.
      next = showCard(said, latestDiet.current ?? (await loadProfile().catch(() => null))?.diet);
    } catch (e) {
      if (isFinal(e)) setIgnored((all) => [...all, text]);
      setError({ message: messageOf(e), retry: isFinal(e) ? null : () => void ask(text, shown, spoken) });
      return;
    } finally {
      setBusy(null);
    }
    // Someone who talks shouldn't need to tap: search at once when nothing is missing. Ordering always needs a tap.
    if (spoken && next.people !== null && next.budgetTotalPaise !== null) await plan(next);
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

  function send(text: string, spoken = false) {
    const message = text.trim();
    if (!message || busy || swapping) return;
    const shown = [...messages, message];
    setMessages(shown);
    setDraft("");
    void ask(message, shown, spoken);
  }

  function startOver() {
    clearPlan();
    setOrder(null);
    setCard(null);
    setProfileDiet(null);
    setMessages([]);
    setIgnored([]);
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
              Tell me how many people, your budget and when you need it. English, Hindi or Hinglish all work.
            </p>
            {speech.supported && (
              <button type="button" onClick={speech.start} disabled={speech.listening} className="flex min-h-20 w-full items-center gap-4 rounded-3xl bg-[#FC8019] px-5 py-4 text-left text-[#1C1C1C] disabled:opacity-45">
                <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-white/35">
                  <Mic size={24} />
                </span>
                <span>
                  <span className="block text-[18px] font-extrabold">Tap and speak</span>
                  <span className="block text-[14px] leading-snug">I start searching when you stop talking.</span>
                </span>
              </button>
            )}
            <p className="text-[15px] font-semibold">{speech.supported ? "Or try one of these" : "Try one of these"}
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
              dietHint={dietHint(card, savedDiet, profileDiet)}
              onChange={(c) => {
                clearPlan();
                // Non-veg and egg wait for the head count, so look again once "How many people?" is answered.
                if (card.people === null && c.people !== null) showCard(c);
                else setCard(c);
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
              {error.retry && (
                <button type="button" onClick={error.retry} className="mt-3 min-h-11 rounded-2xl border border-black/15 px-5 font-semibold dark:border-white/20">
                  Try again
                </button>
              )}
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

      <form onSubmit={submit} className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-20 border-t border-black/5 bg-[#FFF7F2] p-4 dark:border-white/10 dark:bg-[#121212]">
        {speech.error && !speech.listening && <p role="alert" className="mb-3 text-[14px] leading-snug">{speech.error}</p>}
        {speech.listening ? (
          <VoicePanel speech={speech} />
        ) : (
          <div className="flex items-end gap-2">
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
          {speech.supported && !draft.trim() ? (
            <button type="button" aria-label="Speak" onClick={speech.start} disabled={busy !== null || swapping !== null} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#FC8019] text-[#1C1C1C] disabled:opacity-45">
              <Mic size={22} />
            </button>
          ) : (
            <button type="submit" aria-label="Send" disabled={!draft.trim() || busy !== null || swapping !== null} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#FC8019] text-[#1C1C1C] disabled:opacity-45">
              <ArrowUp size={22} />
            </button>
          )}
          </div>
        )}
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

/** Where the diet on the card comes from, when the student did not say one. */
function dietHint(card: Card, saved: Diet | undefined, fromProfile: Diet | null): string | null {
  if (fromProfile && card.diet.length === 1 && card.diet[0] === fromProfile) return `${DIET_NAMES[fromProfile]} comes from your profile. Change it if this order is different.`;
  const craving = dietOfCraving(card);
  const clash = !card.diet.length && craving && saved && saved !== "nonveg" && saved !== "other" && saved !== craving;
  return clash ? `Your profile says ${DIET_NAMES[saved]}, but you asked for ${card.cuisineHints.join(" and ")}, so I'll look for that.` : null;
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
