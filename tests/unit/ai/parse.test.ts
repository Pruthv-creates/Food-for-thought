// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ConstraintCard } from "@/contracts/ai";
import { Extraction, parseConstraints, toCard } from "@/lib/ai/concierge/parse";
import { parseCases, stubClient } from "@/lib/ai/providers/stub";
import notOrders from "../../../fixtures/ai/parse/not-orders.json";

const at = (now: string) => Date.parse(now);

describe("concierge parse (recorded AI answers)", () => {
  it("has 29 cases with unique ids and messages", () => {
    expect(parseCases).toHaveLength(29);
    expect(new Set(parseCases.map((c) => c.id)).size).toBe(29);
    expect(new Set(parseCases.map((c) => c.message.toLowerCase())).size).toBe(29);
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

it("eggs but no meat is a diet, not also something to avoid", () => {
  const extraction = { people: 2, budgetRupees: 300, budgetBasis: "total", diet: ["egg"], highProtein: false, avoid: ["meat", "pyaaz"], deliverHour: null, deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [] };
  expect(toCard(Extraction.parse(extraction), 0).allergies).toEqual(["onion"]);
  expect(toCard(Extraction.parse({ ...extraction, diet: [] }), 0).allergies).toEqual(["meat", "onion"]);
});

describe("a budget is per person only when the student says so", () => {
  // The AI answers per_person every time here.
  const total = async (message: string, people: number, budgetRupees: number, history: { role: "user" | "assistant"; text: string }[] = []) => {
    const answer = { isFoodRequest: true, people, budgetRupees, budgetBasis: "per_person", diet: [], highProtein: false, avoid: [], deliverHour: null, deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [] };
    const client = { name: "t", complete: async () => ({ text: JSON.stringify(answer), inputTokens: 1, outputTokens: 1 }) };
    return (await parseConstraints({ message, history }, { client })).budgetTotalPaise! / 100;
  };
  it.each([
    ["team of 4, ₹250 for everyone, Jain", 4, 250], ["11 bande, 550 ke andar sabka khana", 11, 550], ["sabke liye 300, hum 6 hain", 6, 300], ["we have 90 bucks between 3 of us", 3, 90], ["₹300 for all 6 of us", 6, 300],
  ])("total: %s", async (m, n, b) => expect(await total(m, n, b)).toBe(b));
  it.each([
    ["₹150 per head, 6 of us", 6, 150], ["200 a head, 4 of us", 4, 200], ["150/person for 5", 5, 150], ["everyone pays 150, 4 people", 4, 150], ["har ek ka 200, hum 5", 5, 200],
    ["ek bande ka 180, total 5 log", 5, 180], ["sabka 150-150, hum 3", 3, 150], ["sau sau rupay, 4 log", 4, 100], ["₹130 apiece for 6", 6, 130], ["prati vyakti 160, 2 log", 2, 160],
  ])("each: %s", async (m, n, b) => expect(await total(m, n, b)).toBe(b * n));
  it("remembers it from earlier in the chat", async () => {
    expect(await total("make it 6 people", 6, 150, [{ role: "assistant", text: "people: 4; budget: ₹150 per person" }])).toBe(900);
  });
});

it("hears 'per head' in Devanagari, and no 'har' inside another word", () => {
  const basis = async (message: string) => {
    const client = { name: "fake", complete: async () => ({ text: JSON.stringify({ isFoodRequest: true, people: 4, budgetRupees: 200, budgetBasis: "per_person", diet: [], highProtein: false, avoid: [], deliverHour: null, deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [] }), inputTokens: 1, outputTokens: 1 }) };
    return (await parseConstraints({ message, history: [] }, { client })).budgetTotalPaise;
  };
  return Promise.all([
    expect(basis("4 लोग पर पर्सन 200")).resolves.toBe(80000),
    expect(basis("4 लोग हर एक के 200")).resolves.toBe(80000),
    expect(basis("शहर के बाहर 4 लोग 200 में")).resolves.toBe(20000),
  ]);
});

describe("a message that is not about food (D-034)", () => {
  it.each(notOrders.messages)("gets no order card: %s", async (message) => {
    await expect(parseConstraints({ message, history: [] }, { client: stubClient() })).rejects.toMatchObject({ code: "BAD_REQUEST", status: 400, message: expect.stringMatching(/doesn't look like a food order/) });
  });

  it("gets none either when the AI finds numbers and diets inside pasted code", async () => {
    const answer = { ...parseCases[0].extraction, isFoodRequest: false, people: 4, budgetRupees: 500, budgetBasis: "total", diet: ["jain"], highProtein: false, avoid: [], deliverHour: null, deliverMinute: null, meridiem: "unspecified", deliverInMinutes: null, deliverTo: null, cuisines: [] };
    const client = { name: "t", complete: async () => ({ text: JSON.stringify(answer), inputTokens: 1, outputTokens: 1 }) };
    await expect(parseConstraints({ message: "const people = 4", history: [] }, { client })).rejects.toThrow(/food order/);
  });
});

describe.skipIf(!process.env.RUN_LIVE_AI)("food request or not (live model)", () => {
  const ask = async (message: string) => {
    try {
      process.loadEnvFile(".env.local");
    } catch {}
    return parseConstraints({ message, history: [] });
  };
  it.each(notOrders.messages)("not an order: %s", { timeout: 60_000 }, (m) => expect(ask(m)).rejects.toThrow(/food order/));
  it.each(notOrders.orders)("an order: %s", { timeout: 60_000 }, async (m) => expect((await ask(m)).budgetIncludesFees).toBe(true));
});
