// @vitest-environment node
import { describe, expect, it } from "vitest";
import { answerQuestion, describeCard, editCard, withSavedDiet } from "@/lib/ai/concierge/card";
import { Extraction, toCard } from "@/lib/ai/concierge/parse";

const NOW = Date.parse("2026-12-15T10:00:00+05:30");
const raw = (x: Partial<Extraction> = {}): Extraction => ({
  people: null, budgetRupees: null, budgetBasis: "total", diet: [], highProtein: false, avoid: [], deliverHour: null,
  deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [], ...x,
});

describe("constraint card edits", () => {
  it("asks for people, then for a budget that fits the group, then stops", () => {
    let card = toCard(raw(), NOW);
    expect(card.clarifyingQuestion?.options).toEqual(["Just me", "2 people", "4 people"]);
    card = answerQuestion(card, "4 people");
    expect(card.clarifyingQuestion?.options).toEqual(["₹600", "₹800", "₹1,200"]);
    card = answerQuestion(card, "₹800");
    expect(card).toMatchObject({ people: 4, budgetTotalPaise: 80000 });
    expect(card.clarifyingQuestion).toBeUndefined();
    expect(answerQuestion(card, "₹800")).toBe(card);
  });

  it("scales a per-head budget with people until the student types a total", () => {
    let card = toCard(raw({ budgetRupees: 150, budgetBasis: "per_person" }), NOW);
    card = answerQuestion(card, "2 people");
    expect(card.budgetTotalPaise).toBe(30000);
    card = editCard(card, { people: 5 });
    expect(card.budgetTotalPaise).toBe(75000);
    card = editCard(card, { budgetTotalPaise: 60000 });
    expect(card.budgetPerPersonPaise).toBeNull();
    expect(editCard(card, { people: 6 }).budgetTotalPaise).toBe(60000);
  });

  it("tells an unknown place from a chosen 'somewhere else'", () => {
    const card = toCard(raw({ people: 1, budgetRupees: 200 }), NOW);
    expect(card.missing).toContain("deliverTo");
    expect(editCard(card, { deliverTo: "other" }).missing).not.toContain("deliverTo");
    expect(editCard(card, { people: 2 }).missing).toContain("deliverTo");
  });

  it("drops impossible numbers instead of passing them on", () => {
    expect(toCard(raw({ people: 0, budgetRupees: -50 }), NOW)).toMatchObject({ people: null, budgetTotalPaise: null });
    expect(toCard(raw({ budgetRupees: 1e9 }), NOW).budgetTotalPaise).toBeNull();
  });

  it.each([
    ["2026-12-15T10:00:00+05:30", raw({ deliverHour: 8 }), "20:00"],
    ["2026-12-15T07:00:00+05:30", raw({ deliverHour: 8 }), "08:00"],
    ["2026-12-15T21:30:00+05:30", raw({ deliverHour: 8 }), "20:00"], // passed today: plan reports it as too late
    ["2026-12-15T10:00:00+05:30", raw({ deliverHour: 12 }), "12:00"],
    ["2026-12-15T22:00:00+05:30", raw({ deliverHour: 12 }), "00:00"],
    ["2026-12-15T10:00:00+05:30", raw({ deliverHour: 12, meridiem: "am" }), "00:00"],
    ["2026-12-15T10:00:00+05:30", raw({ deliverHour: 21, deliverMinute: 5 }), "21:05"],
    ["2026-12-15T23:40:00+05:30", raw({ deliverInMinutes: 30 }), "00:10"],
  ])("resolves the deadline at %s", (now, x, expected) => {
    expect(toCard(x, Date.parse(now)).deliverBy).toBe(expected);
  });

  it("describes the card in one line for the next message", () => {
    const card = toCard(raw({ people: 4, budgetRupees: 500, diet: ["jain"], deliverTo: "hostel_gate" }), NOW);
    expect(describeCard(card)).toBe("people: 4; budget: ₹500 total; diet: jain; protein: normal; avoid: nothing; deliver by: not given; deliver to: Hostel gate; cuisine: any");
  });
});

describe("withSavedDiet", () => {
  const card = (patch: object = {}) => toCard(raw({ people: 4, budgetRupees: 600, ...patch }), NOW);
  it("fills veg, Jain and vegan in for any group", () => {
    for (const d of ["veg", "jain", "vegan"] as const) expect(withSavedDiet(card(), d)).toMatchObject({ diet: [d], missing: expect.not.arrayContaining(["diet"]) });
  });
  it("fills non-veg and egg in only for an order for one", () => {
    expect(withSavedDiet(card(), "nonveg").diet).toEqual([]);
    expect(withSavedDiet(card({ people: null }), "egg").diet).toEqual([]);
    expect(withSavedDiet(card({ people: 1 }), "nonveg").diet).toEqual(["nonveg"]);
  });
  it("leaves the card alone when the student said a diet or asked for meat, or nothing useful is saved", () => {
    for (const [c, d] of [[card({ diet: ["egg"] }), "jain"], [card({ cuisines: ["chicken biryani"] }), "jain"], [card(), undefined], [card(), "other"]] as const) expect(withSavedDiet(c, d)).toBe(c);
  });
});
