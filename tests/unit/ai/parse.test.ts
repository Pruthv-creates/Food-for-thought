// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ConstraintCard } from "@/contracts/ai";
import { Extraction, parseConstraints, toCard } from "@/lib/ai/concierge/parse";
import { parseCases, stubClient } from "@/lib/ai/providers/stub";

const at = (now: string) => Date.parse(now);

describe("concierge parse (recorded AI answers)", () => {
  it("has 25 cases with unique ids and messages", () => {
    expect(parseCases).toHaveLength(25);
    expect(new Set(parseCases.map((c) => c.id)).size).toBe(25);
    expect(new Set(parseCases.map((c) => c.message.toLowerCase())).size).toBe(25);
  });

  it.each(parseCases.map((c) => [c.id, c] as const))("%s", async (_id, c) => {
    const card = await parseConstraints({ message: c.message, history: [] }, { client: stubClient(), now: at(c.now) });
    ConstraintCard.parse(card);
    expect(card).toMatchObject(c.expect);
    expect(card.budgetIncludesFees).toBe(true);
    // A question is asked exactly when people or budget is unknown, with three options.
    const blocked = card.people === null || card.budgetTotalPaise === null;
    expect(card.clarifyingQuestion?.options.length ?? 0).toBe(blocked ? 3 : 0);
  });
});

/** The real model on the same sentences: RUN_LIVE_AI=1 npx vitest run tests/unit/ai/parse.test.ts (uses your AI key). */
describe.skipIf(!process.env.RUN_LIVE_AI)("concierge parse (live model)", () => {
  it.each(parseCases.map((c) => [c.id, c] as const))("%s", { timeout: 60_000 }, async (_id, c) => {
    try {
      process.loadEnvFile(".env.local");
    } catch {}
    const card = await parseConstraints({ message: c.message, history: [] }, { now: at(c.now) });
    expect(card).toMatchObject(c.expect);
  });
});

it("does not treat meal words as a craving", async () => {
  const extraction = { ...parseCases[0].extraction, people: 2, budgetRupees: 300, budgetBasis: "total", diet: [], highProtein: false, avoid: [], deliverHour: null, deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: ["dinner", "jain food", "Biryani", "high protein"] };
  expect(toCard(Extraction.parse(extraction), 0).cuisineHints).toEqual(["biryani"]);
});
