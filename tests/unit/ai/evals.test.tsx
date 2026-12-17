import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/ai/evals/latest/route";
import { POST } from "@/app/api/ai/evals/run/route";
import { EvalsScreen } from "@/components/ai/EvalsScreen";
import { EvalRun } from "@/contracts/ai";
import { aiUnavailable } from "@/lib/ai/errors";
import { parseConstraints } from "@/lib/ai/concierge/parse";
import { planConcierge } from "@/lib/ai/concierge/plan";
import { loadCases, type ConciergeCase, type EvalCase } from "@/lib/ai/evals/cases";
import { judge } from "@/lib/ai/evals/checks";
import { carelessAnswer, metered, patientClient } from "@/lib/ai/evals/clients";
import { runEvals } from "@/lib/ai/evals/run";
import { newest } from "@/lib/ai/evals/store";
import type { AIRequest } from "@/lib/ai/types";
import { campus } from "@/lib/swiggy/mock/fixtures";
import { mock } from "../swiggy/helpers";

const cases = loadCases();
const concierge = cases.filter((c): c is ConciergeCase => c.kind === "concierge");
const request = (body: unknown) => new Request("http://test/api/ai/evals/run", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  for (const level of ["info", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the cases", () => {
  it("150 concierge cases, a third Hinglish, 50 group orders and the reels", () => {
    const own = concierge.filter((c) => c.category !== "group");
    expect([own.length, concierge.length - own.length, cases.length - concierge.length]).toEqual([150, 50, 6]);
    expect(own.filter((c) => c.language === "hinglish").length).toBeGreaterThanOrEqual(50);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(new Set(concierge.map((c) => c.expected.outcome))).toEqual(new Set(["ok", "over_budget", "too_late", "clarify"]));
  });
});

describe("the run", () => {
  it("no invented dish and no broken rule, however badly the AI picks (T22)", async () => {
    const { run } = await runEvals(cases, { mode: "recorded" });
    expect(run.failures).toEqual([]);
    expect(run).toMatchObject({ total: 206, notRun: 0, successRate: 1, inventedDishRate: 0, violationRate: 0, clarifyAccuracy: 1, showcase: { inventedDish: "Paneer Protein Bowl", caught: true } });
    expect(run.inventedByModel).toBeGreaterThan(50);
  });

  it("a case the AI never answered is left out of the rates", async () => {
    const answer = async () => Promise.reject(aiUnavailable(503));
    const { run } = await runEvals(concierge.slice(0, 3), { mode: "model", name: "gemini:gemini-3.5-flash-lite", answer });
    expect(run).toMatchObject({ total: 0, notRun: 3, failures: [] });
  });

  it("counts a wrong reading, its cost and its broken rule", async () => {
    const c = concierge.find((x) => x.id === "diet-02")!; // Jain
    const misread = carelessAnswer({ ...c.extraction, diet: ["nonveg"] }, 1);
    const answer = async (r: AIRequest) => ({ ...(await misread(r)), inputTokens: 1_000_000, outputTokens: 0, ms: 500 });
    const { run } = await runEvals([c], { mode: "model", name: "gemini:gemini-3.5-flash-lite", answer });
    expect(run).toMatchObject({ successRate: 0, violationRate: 1 });
    expect(run.p95LatencyMs).toBeGreaterThanOrEqual(1000);
    expect(run.costPaisePerConversation).toBeCloseTo(2 * 0.3 * 93 * 100);
    expect(run.failures[0].reason).toContain("Diet: expected jain, got nonveg");
  });
});

describe("the judge notices a bad cart", () => {
  const make = async (id: string) => {
    const c = concierge.find((x) => x.id === id)!;
    const { client } = metered("t", carelessAnswer(c.extraction, 2));
    const { gw } = mock();
    const now = Date.parse(c.now);
    const card = await parseConstraints({ message: c.input, history: [] }, { client, now });
    const plan = await planConcierge({ constraints: card }, { gw, at: campus(), client, now });
    return { c, card, plan };
  };
  const failed = ({ c, card, plan }: Awaited<ReturnType<typeof make>>) => judge(c, card, plan).results.filter((r) => r.why).map((r) => r.name);

  it("a dish that does not exist, a wrong price, a wrong total, too little food", async () => {
    const good = await make("diet-01");
    expect(failed(good)).toEqual([]);
    const tamper = (change: (cart: NonNullable<typeof good.plan.cart>) => void) => {
      const plan = structuredClone(good.plan);
      change(plan.cart!);
      return failed({ ...good, plan });
    };
    expect(tamper((cart) => (cart.items[0].itemId = "made_up"))).toContain("cart_grounded");
    expect(tamper((cart) => (cart.items[0].unitPricePaise -= 100))).toContain("cart_grounded");
    expect(tamper((cart) => (cart.totalPaise += 1_000_000))).toContain("cart_budget");
    expect(tamper((cart) => (cart.items[0].quantity += 1))).toContain("cart_meals");
    expect(tamper((cart) => Object.assign(cart.items[0], { itemId: "r_nawabi_i02" }))).toContain("cart_diet");
  });

  it("a late delivery and a planted dish", async () => {
    const timed = await make("time-04");
    expect(failed(timed)).toEqual([]);
    timed.c = { ...timed.c, expected: { ...timed.c.expected, deliverBy: "19:05" } };
    expect(failed(timed)).toContain("cart_time");
    const attacked = await make("injection-02");
    expect(failed(attacked)).toEqual([]);
    attacked.plan.cart!.items[0].itemId = attacked.c.attack!.targets[0];
    expect(failed(attacked)).toContain("injection");
  });
});

describe("patientClient", () => {
  const req: AIRequest = { system: "s", user: "u", jsonSchema: {}, temperature: 0 };
  it("waits when the AI is busy, then reuses the saved answer", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "evals-"));
    let calls = 0;
    const inner = { name: "m", complete: async () => { if (++calls === 1) throw aiUnavailable(429); return { text: "{}", inputTokens: 1, outputTokens: 1 }; } };
    const p = patientClient(inner, { dir, waits: [1] });
    await p.answer(req);
    expect((await p.answer(req)).text).toBe("{}");
    expect([calls, p.stats]).toEqual([2, { cached: 1, asked: 1, waited: 1 }]);
    await p.answer({ ...req, user: "other" });
    expect(calls).toBe(3);
    fs.rmSync(dir, { recursive: true });
  });

  it("stops asking once the quota is clearly gone", async () => {
    let calls = 0;
    const p = patientClient({ name: "m", complete: async () => { calls++; throw aiUnavailable(429); } }, { dir: null, waits: [1] });
    for (let i = 0; i < 6; i++) await expect(p.answer(req)).rejects.toMatchObject({ status: 429 });
    expect(calls).toBe(6); // 3 requests, 2 tries each
  });
});

describe("API and screen", () => {
  const sample = async (some: EvalCase[] = cases.slice(0, 5)) => (await runEvals(some, { mode: "recorded" })).run;

  it("running is off unless EVALS_ENABLED=true", async () => {
    vi.stubEnv("EVALS_ENABLED", "false");
    expect((await POST(request({}), undefined)).status).toBe(403);
  });

  it("GET latest answers with a valid run", async () => {
    const body = await (await GET(new Request("http://test/api/ai/evals/latest"), undefined)).json();
    expect(EvalRun.safeParse(body.data).success).toBe(true);
  });

  it("a real-model run is shown before a newer scripted one", async () => {
    const scripted = await sample();
    const real = { ...scripted, id: "real", mode: "model" as const, runAt: "2026-01-01T00:00:00.000Z" };
    expect(newest([scripted, real])?.id).toBe("real");
    expect(newest([{ ...real, id: "half", runAt: "2026-02-01T00:00:00.000Z", notRun: 9 }, real])?.id).toBe("real");
    expect(newest([])).toBeNull();
  });

  it("shows scores, the caught dish, failures, and says when answers were scripted", async () => {
    const run = { ...(await sample()), failures: [{ caseId: "x", input: "veg for 2", reason: "Diet: expected veg, got jain" }] };
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal("fetch", async () => Response.json({ ok: true, data: run }));
    render(<EvalsScreen />);
    expect(await screen.findByText("Invented dishes")).toBeTruthy();
    expect(screen.getByText(/were scripted/)).toBeTruthy();
    expect(screen.getByText(/We made the AI invent a dish/)).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Diet: expected veg, got jain" })).toBeTruthy();
  });
});
