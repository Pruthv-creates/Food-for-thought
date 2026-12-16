/**
 * Constraint card rules. Pure functions with no AI, shared by the API and the /ask screen,
 * so an edit or a tapped answer updates the card at once without another AI call.
 */
import type { ConstraintCard } from "@/contracts/ai";
import { formatINR } from "@/lib/client/format";

export const MAX_PEOPLE = 40;
export type CardPatch = Partial<Omit<ConstraintCard, "missing" | "clarifyingQuestion" | "budgetIncludesFees">>;

/** Recomputes the total, `missing` and the clarifying question. */
export function refreshCard(card: ConstraintCard): ConstraintCard {
  const { clarifyingQuestion: _old, ...rest } = card;
  void _old;
  const perPerson = rest.budgetPerPersonPaise;
  const next: ConstraintCard = {
    ...rest,
    budgetTotalPaise: perPerson === null ? rest.budgetTotalPaise : rest.people === null ? null : perPerson * rest.people,
  };
  const missing: string[] = [];
  if (next.people === null) missing.push("people");
  if (next.budgetTotalPaise === null && perPerson === null) missing.push("budgetTotalPaise");
  if (!next.diet.length) missing.push("diet");
  if (next.deliverBy === null) missing.push("deliverBy");
  if (next.deliverTo === "other" && card.missing.includes("deliverTo")) missing.push("deliverTo");
  next.missing = missing;
  const q = question(next);
  return q ? { ...next, clarifyingQuestion: { text: q.text, options: q.choices.map((c) => c.label) } } : next;
}

/** A student's edit. Typing a total replaces an earlier per-head budget. */
export function editCard(card: ConstraintCard, patch: CardPatch): ConstraintCard {
  const perHead = "budgetTotalPaise" in patch && !("budgetPerPersonPaise" in patch) ? { budgetPerPersonPaise: null } : {};
  return refreshCard({ ...card, ...perHead, ...patch, missing: card.missing.filter((m) => !(m in patch)) });
}

/** A tapped option of `clarifyingQuestion`. Unknown options leave the card as it is. */
export function answerQuestion(card: ConstraintCard, option: string): ConstraintCard {
  const choice = question(card)?.choices.find((c) => c.label === option);
  return choice ? editCard(card, choice.patch) : card;
}

/** Only people and budget block the search, so only they are asked about. One question at a time. */
function question(card: ConstraintCard): { text: string; choices: { label: string; patch: CardPatch }[] } | null {
  if (card.people === null)
    return {
      text: `How many people is this for? (up to ${MAX_PEOPLE})`,
      choices: [
        { label: "Just me", patch: { people: 1 } },
        { label: "2 people", patch: { people: 2 } },
        { label: "4 people", patch: { people: 4 } },
      ],
    };
  if (card.budgetTotalPaise === null) {
    const people = card.people;
    return {
      text: `What is the total budget for ${people === 1 ? "you" : `all ${people} of you`}, including fees?`,
      choices: [15000, 20000, 30000].map((perHead) => ({ label: formatINR(perHead * people), patch: { budgetTotalPaise: perHead * people } })),
    };
  }
  return null;
}

export const PLACE_LABELS: Record<ConstraintCard["deliverTo"], string> = {
  hostel_gate: "Hostel gate",
  college_gate: "College gate",
  drop_point: "Drop-point",
  other: "Somewhere else",
};

/** "20:15" → "8:15 PM" */
export function time12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** One line that carries the card, including edits, into the next message's history. */
export function describeCard(c: ConstraintCard): string {
  const budget =
    c.budgetPerPersonPaise !== null
      ? `${formatINR(c.budgetPerPersonPaise)} per person`
      : c.budgetTotalPaise !== null
        ? `${formatINR(c.budgetTotalPaise)} total`
        : "unknown";
  const list = (xs: string[], none: string) => (xs.length ? xs.join(", ") : none);
  return [
    `people: ${c.people ?? "unknown"}`,
    `budget: ${budget}`,
    `diet: ${list(c.diet, "not given")}`,
    `protein: ${c.proteinPreference}`,
    `avoid: ${list(c.allergies, "nothing")}`,
    `deliver by: ${c.deliverBy ?? "not given"}`,
    `deliver to: ${c.missing.includes("deliverTo") ? "not given" : PLACE_LABELS[c.deliverTo]}`,
    `cuisine: ${list(c.cuisineHints, "any")}`,
  ]
    .join("; ")
    .slice(0, 500);
}
