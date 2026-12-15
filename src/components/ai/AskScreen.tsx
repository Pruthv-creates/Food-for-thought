"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { z } from "zod";
import { ConstraintCard as CardSchema, type ConstraintCard as Card } from "@/contracts/ai";
import { apiResponse } from "@/contracts/common";
import { describeCard } from "@/lib/ai/concierge/card";
import { ConstraintCard } from "./ConstraintCard";

const EXAMPLES = [
  "₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe",
  "₹150 per head, 6 of us, veg lunch",
  "Jain dinner for 4 at the hostel gate",
];
const MAX = 500;
type History = { role: "user" | "assistant"; text: string }[];

async function parseMessage(message: string, history: History): Promise<Card> {
  const res = await fetch("/api/ai/concierge/parse", {
    method: "POST",
    headers: { "content-type": "application/json", "x-persona": localStorage.getItem("persona") ?? "riya" },
    body: JSON.stringify({ message, history }),
  });
  const body = apiResponse(CardSchema).parse(await res.json());
  if (!body.ok) throw new Error(body.error.message);
  return body.data;
}

/** Campus Concierge, step 1: type a sentence, get an editable constraint card. */
export function AskScreen() {
  const [messages, setMessages] = useState<string[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "confirmed">("idle");
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!messages.length) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView?.({ block: "end", behavior: calm ? "auto" : "smooth" });
  }, [messages, state, error]);

  async function ask(text: string, shown: string[]) {
    setState("loading");
    setError(null);
    const history: History = card
      ? [...shown.slice(0, -1).slice(-3).map((t) => ({ role: "user" as const, text: t })), { role: "assistant", text: describeCard(card) }]
      : [];
    try {
      setCard(await parseMessage(text, history));
    } catch (e) {
      // Network and malformed-response errors have no message worth showing.
      const readable = e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError) && !(e instanceof z.ZodError);
      setError(readable ? e.message : "We couldn't reach the concierge. Check your connection and try again.");
    } finally {
      setState("idle");
    }
  }

  function send(text: string) {
    const message = text.trim();
    if (!message || state === "loading") return;
    const shown = [...messages, message];
    setMessages(shown);
    setDraft("");
    void ask(message, shown);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  return (
    <div className="min-h-dvh bg-[#F3EAE3] text-[#1C1C1C] dark:bg-black dark:text-[#F5F5F5] dark:scheme-dark" style={{ fontFamily: "var(--font-jakarta), sans-serif" }}>
      <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-[#FFF7F2] shadow-xl dark:bg-[#121212]">
        <header className="px-5 pb-2 pt-6">
          <h1 className="text-[28px] font-extrabold leading-tight">What are we eating?</h1>
        </header>

        <div className="flex-1 space-y-4 px-5 py-4" aria-live="polite" aria-busy={state === "loading"}>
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

          {state === "loading" ? (
            <CardSkeleton />
          ) : error ? (
            <div role="alert" className="rounded-3xl bg-white p-5 dark:bg-[#1E1E1E]">
              <p className="text-[15px] leading-relaxed">{error}</p>
              <button type="button" onClick={() => void ask(messages.at(-1)!, messages)} className="mt-3 min-h-11 rounded-2xl border border-black/15 px-5 font-semibold dark:border-white/20">
                Try again
              </button>
            </div>
          ) : (
            card && (
              <>
                <ConstraintCard
                  card={card}
                  onChange={(c) => {
                    setCard(c);
                    setState("idle");
                  }}
                  onConfirm={() => setState("confirmed")}
                />
                {/* P3.4 replaces this with the grounded cart from /api/ai/concierge/plan. */}
                {state === "confirmed" && (
                  <p role="status" className="rounded-3xl bg-white p-5 text-[15px] leading-relaxed dark:bg-[#1E1E1E]">
                    Your details are set. Picking dishes is coming in the next update.
                  </p>
                )}
              </>
            )
          )}
          <div ref={end} className="scroll-mb-28" />
        </div>

        <form onSubmit={submit} className="sticky bottom-0 flex items-end gap-2 border-t border-black/5 bg-[#FFF7F2] p-4 dark:border-white/10 dark:bg-[#121212]">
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
          <button type="submit" aria-label="Send" disabled={!draft.trim() || state === "loading"} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#FC8019] text-[#1C1C1C] disabled:opacity-45">
            <ArrowUp size={22} />
          </button>
        </form>
      </main>
    </div>
  );
}

function CardSkeleton() {
  return (
    <div role="status" className="rounded-3xl bg-white p-5 dark:bg-[#1E1E1E]">
      <span className="sr-only">Reading your request</span>
      <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
        {["w-2/3", "w-full", "w-5/6", "w-1/2", "w-full"].map((w, i) => (
          <div key={i} className={`h-6 rounded-full bg-black/10 dark:bg-white/10 ${w}`} />
        ))}
      </div>
    </div>
  );
}
