"use client";

import { useId, useState, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import { clsx } from "clsx";
import type { ConstraintCard as Card } from "@/contracts/ai";
import type { Diet } from "@/contracts/common";
import { formatINR } from "@/lib/client/format";
import { MAX_PEOPLE, PLACE_LABELS, answerQuestion, editCard, type CardPatch } from "@/lib/ai/concierge/card";

const DIETS: [Diet, string][] = [["veg", "Veg"], ["jain", "Jain"], ["egg", "Egg"], ["nonveg", "Non-veg"], ["vegan", "Vegan"], ["other", "Other"]];
export const DIET_NAMES = Object.fromEntries(DIETS) as Record<Diet, string>;
const chip = "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold";
const off = "border-black/15 bg-white dark:border-white/20 dark:bg-transparent";
const on = "border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-white dark:bg-white dark:text-[#1C1C1C]";
const field = "min-h-11 rounded-xl border border-black/15 bg-white px-3 text-[15px] font-semibold tabular-nums dark:border-white/20 dark:bg-[#2A2A2A]";

/** Editable constraints. Edits are applied locally by editCard, so no AI call is made. */
export function ConstraintCard({ card, dietHint, onChange, onConfirm }: { card: Card; dietHint?: string | null; onChange: (card: Card) => void; onConfirm: () => void }) {
  const edit = (patch: CardPatch) => onChange(editCard(card, patch));
  const [budgetText, setBudgetText] = useState<string | null>(null);
  const budgetId = useId();
  const timeId = useId();
  const placeId = useId();
  const people = card.people ?? 0;
  const ready = card.people !== null && card.budgetTotalPaise !== null;
  const placeUnknown = card.missing.includes("deliverTo");

  return (
    <section aria-label="Your order details" className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#1E1E1E]">
      {card.clarifyingQuestion && (
        <div role="group" aria-label={card.clarifyingQuestion.text} className="mb-5">
          <p className="mb-3 text-[17px] font-semibold">{card.clarifyingQuestion.text}</p>
          <div className="flex flex-wrap gap-2">
            {card.clarifyingQuestion.options.map((o) => (
              <button key={o} type="button" className={clsx(chip, "border-[#FC8019] bg-[#FC8019]/10")} onClick={() => onChange(answerQuestion(card, o))}>
                {o}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <Row label="People">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Fewer people" disabled={people <= 1} onClick={() => edit({ people: people - 1 })} className={stepper}>
              <Minus size={18} />
            </button>
            <output aria-label="People" className="min-w-8 text-center text-lg font-semibold tabular-nums">{card.people ?? "–"}</output>
            <button type="button" aria-label="More people" disabled={people >= MAX_PEOPLE} onClick={() => edit({ people: people + 1 })} className={stepper}>
              <Plus size={18} />
            </button>
          </div>
        </Row>

        <Row label="Total budget" htmlFor={budgetId}>
          <span className={clsx(field, "flex items-center gap-1")}>
            ₹
            <input
              id={budgetId}
              inputMode="numeric"
              placeholder="Not set"
              className="w-20 bg-transparent py-2 outline-none placeholder:font-normal placeholder:text-[#686B78] dark:placeholder:text-[#A9ABB5]"
              value={budgetText ?? (card.budgetTotalPaise === null ? "" : String(card.budgetTotalPaise / 100))}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                setBudgetText(digits);
                edit({ budgetTotalPaise: Number(digits) > 0 ? Number(digits) * 100 : null });
              }}
              onBlur={() => setBudgetText(null)}
            />
          </span>
        </Row>
        <p className="-mt-2 text-[13px] text-[#686B78] dark:text-[#A9ABB5]">
          {card.budgetPerPersonPaise !== null && `${formatINR(card.budgetPerPersonPaise)} per person. `}
          Budget includes delivery, platform fee and taxes.
        </p>

        <Group label="Diet">
          {DIETS.map(([d, label]) => (
            <Toggle key={d} pressed={card.diet.includes(d)} onClick={() => edit({ diet: card.diet.includes(d) ? card.diet.filter((x) => x !== d) : [...card.diet, d] })}>
              {label}
            </Toggle>
          ))}
        </Group>
        {dietHint && <p className="-mt-2 text-[13px] text-[#686B78] dark:text-[#A9ABB5]">{dietHint}</p>}

        <Group label="Protein">
          <Toggle pressed={card.proteinPreference === "high"} onClick={() => edit({ proteinPreference: card.proteinPreference === "high" ? "normal" : "high" })}>
            High protein
          </Toggle>
        </Group>

        {card.allergies.length > 0 && (
          <Group label="Leave out">
            {card.allergies.map((a) => (
              <Removable key={a} label={a} onRemove={() => edit({ allergies: card.allergies.filter((x) => x !== a) })} />
            ))}
          </Group>
        )}
        {card.cuisineHints.length > 0 && (
          <Group label="Craving">
            {card.cuisineHints.map((c) => (
              <Removable key={c} label={c} onRemove={() => edit({ cuisineHints: card.cuisineHints.filter((x) => x !== c) })} />
            ))}
          </Group>
        )}

        <Row label="Deliver by" htmlFor={timeId}>
          <input id={timeId} type="time" className={field} value={card.deliverBy ?? ""} onChange={(e) => edit({ deliverBy: e.target.value || null })} />
        </Row>
        <Row label="Deliver to" htmlFor={placeId}>
          <select id={placeId} className={field} value={placeUnknown ? "" : card.deliverTo} onChange={(e) => edit({ deliverTo: e.target.value as Card["deliverTo"] })}>
            {placeUnknown && <option value="" disabled>Choose a place</option>}
            {Object.entries(PLACE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Row>
      </div>

      <button type="button" disabled={!ready} onClick={onConfirm} className="mt-6 min-h-12 w-full rounded-2xl bg-[#FC8019] text-base font-extrabold text-[#1C1C1C] disabled:opacity-45">
        Find food
      </button>
    </section>
  );
}

const stepper = "grid size-11 place-items-center rounded-full border border-black/15 disabled:opacity-35 dark:border-white/20";

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  const Label = htmlFor ? "label" : "span";
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={htmlFor} className="text-[15px]">{label}</Label>
      {children}
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-[15px]">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Toggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className={clsx(chip, pressed ? on : off)}>
      {children}
    </button>
  );
}

function Removable({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className={clsx(chip, on)}>
      {label}
      <X size={16} aria-hidden />
    </button>
  );
}
