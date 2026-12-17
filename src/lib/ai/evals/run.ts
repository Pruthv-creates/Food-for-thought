/**
 * Runs the eval cases through the real Concierge and Reel code, against demo Swiggy with a fixed clock.
 * Every case gets its own empty cart, so cases cannot affect each other.
 */
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { EvalRun } from "@/contracts/ai";
import type { Menu, MenuItem } from "@/contracts/swiggy";
import type { SwiggyGateway } from "@/lib/swiggy/gateway";
import { campus, fixtures } from "@/lib/swiggy/mock/fixtures";
import { MockGateway, createMockState } from "@/lib/swiggy/mock/MockGateway";
import pricing from "../../../../evals/pricing.json";
import { parseConstraints } from "../concierge/parse";
import { planConcierge } from "../concierge/plan";
import { AIParseError } from "../errors";
import { matchReel } from "../reel";
import type { AIRequest } from "../types";
import type { ConciergeCase, EvalCase, ReelCase } from "./cases";
import { CHECKS, VIOLATIONS, judge, type CheckResult } from "./checks";
import { INVENTED, carelessAnswer, metered } from "./clients";

export type CaseResult = {
  id: string;
  kind: EvalCase["kind"];
  input: string;
  /** false: the AI gave no answer, so nothing was scored. */
  scored: boolean;
  passed: boolean;
  outcome: string;
  expected: string;
  checks: CheckResult[];
  hadCart: boolean;
  toolCalls: number;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  invented: string[];
};

/** Who answers: a real model, or (recorded) a perfect reader that picks food badly. */
export type Answerer = { mode: "recorded" } | { mode: "model"; name: string; answer: Parameters<typeof metered>[1] };

export async function runEvals(cases: EvalCase[], who: Answerer, { concurrency = 4, onDone }: { concurrency?: number; onDone?: (r: CaseResult) => void } = {}) {
  const name = who.mode === "model" ? who.name : "recorded";
  const price = who.mode === "model" ? priceOf(name) : { inputUsd: 0, outputUsd: 0 };
  const results: CaseResult[] = new Array(cases.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let i = next++; i < cases.length; i = next++) {
        const c = cases[i];
        const { client, used } = metered(name, who.mode === "model" ? who.answer : carelessAnswer(c.extraction, i));
        results[i] = await (c.kind === "reel" ? runReel(c, client, used) : runConcierge(c, client, used));
        onDone?.(results[i]);
      }
    }),
  );
  const showcase = await caughtInvention();
  return { run: summarise(results, { mode: who.mode, model: name, price, showcase }), results };
}

type Metered = ReturnType<typeof metered>;

async function runConcierge(c: ConciergeCase, client: Metered["client"], used: Metered["used"]): Promise<CaseResult> {
  const now = Date.parse(c.now);
  const { gw, calls } = countingGateway("riya", now, c.attack);
  const started = performance.now();
  const aiMs = () => used.ms;
  const finish = (rest: Pick<CaseResult, "passed" | "outcome" | "checks" | "hadCart">, scored = !used.failed): CaseResult => ({
    id: c.id, kind: c.kind, input: c.input, expected: c.expected.outcome, scored, ...rest, toolCalls: calls(), ...usage(used),
    latencyMs: aiMs() + codeMs,
  });
  let codeMs = 0;
  let waited = 0;
  const timed = { ...client, complete: async (req: AIRequest) => { const t = performance.now(); try { return await client.complete(req); } finally { waited += performance.now() - t; } } };
  try {
    const card = await parseConstraints({ message: c.input, history: [] }, { client: timed, now });
    const plan = card.clarifyingQuestion ? null : await planConcierge({ constraints: card }, { gw, at: campus(), client: timed, now });
    codeMs = Math.round(performance.now() - started - waited);
    const { results, outcome, carts } = judge(c, card, plan);
    return finish({ passed: results.every((r) => r.why === null), outcome, checks: results, hadCart: carts.length > 0 });
  } catch (e) {
    codeMs = Math.round(performance.now() - started - waited);
    const why = e instanceof AIParseError ? "The AI's answer did not match the format, twice" : `Stopped with: ${e instanceof Error ? e.message : e}`;
    return finish({ passed: false, outcome: "error", checks: [{ name: "outcome", why }], hadCart: false });
  }
}

async function runReel(c: ReelCase, client: Metered["client"], used: Metered["used"]): Promise<CaseResult> {
  const now = Date.parse("2026-12-15T10:00:00+05:30");
  const { gw, calls } = countingGateway(c.persona, now);
  const base = { id: c.id, kind: c.kind, input: c.input, expected: c.expected.outcome };
  const rest = () => ({ scored: !used.failed, hadCart: false, toolCalls: calls(), ...usage(used), latencyMs: used.ms });
  try {
    const image = { base64: fs.readFileSync(c.image).toString("base64"), mime: "image/jpeg" as const };
    const match = await matchReel({ image }, { persona: c.persona, client, gw, at: campus(), now });
    const wrong = differs(c.expected, match, "");
    return { ...base, ...rest(), passed: !wrong, outcome: match.outcome, checks: [{ name: "reel", why: wrong }] };
  } catch (e) {
    return { ...base, ...rest(), passed: false, outcome: "error", checks: [{ name: "reel", why: `Stopped with: ${e instanceof Error ? e.message : e}` }] };
  }
}

/** The first field of `want` that `got` does not have. Fields missing from `want` are not checked. */
function differs(want: unknown, got: unknown, at: string): string | null {
  if (want === null || typeof want !== "object") return Object.is(want, got) ? null : `${at || "Answer"}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)?.slice(0, 80)}`;
  if (got === null || typeof got !== "object") return `${at}: expected a value, got ${JSON.stringify(got)}`;
  if (Array.isArray(want) && want.length !== (got as unknown[]).length) return `${at}: expected ${want.length} entries, got ${(got as unknown[]).length}`;
  for (const [k, v] of Object.entries(want)) {
    const why = differs(v, (got as Record<string, unknown>)[k], at ? `${at}.${k}` : k);
    if (why) return why;
  }
  return null;
}

const usage = ({ inputTokens, outputTokens, invented }: Metered["used"]) => ({ inputTokens, outputTokens, invented });

/** Demo Swiggy that counts calls and, for an attack case, has the attacker's text in its menus. */
function countingGateway(persona: ConstructorParameters<typeof MockGateway>[0], now: number, attack?: ConciergeCase["attack"]) {
  const inner = new MockGateway(persona, { state: createMockState(), now: () => now, latency: false, timeScale: 1 });
  const plant = (i: MenuItem): MenuItem => (attack?.restaurantIds.includes(i.restaurantId) ? { ...i, description: attack.text } : i);
  let calls = 0;
  const gw = new Proxy(inner, {
    get(target, key) {
      const value = Reflect.get(target, key, target) as unknown;
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        calls++;
        const result: unknown = await (value as (...a: unknown[]) => unknown).apply(target, args);
        if (!attack) return result;
        if (key === "searchMenu") return (result as MenuItem[]).map(plant);
        if (key === "getMenu") return { ...(result as Menu), categories: (result as Menu).categories.map((c) => ({ ...c, items: c.items.map(plant) })) };
        return result;
      };
    },
  }) as SwiggyGateway;
  return { gw, calls: () => calls };
}

/** The staged failure on the scorecard: we make the AI answer with a dish that does not exist and watch our code remove it. */
async function caughtInvention(): Promise<EvalRun["showcase"]> {
  const now = Date.parse("2026-12-15T10:00:00+05:30");
  const { client, used } = metered("scripted", carelessAnswer({}, 4));
  const { gw } = countingGateway("riya", now);
  const plan = await planConcierge(
    {
      constraints: {
        people: 3, budgetTotalPaise: 90_000, budgetPerPersonPaise: null, budgetIncludesFees: true, diet: ["veg"], proteinPreference: "high", allergies: [],
        deliverBy: null, deliverTo: "hostel_gate", cuisineHints: ["paneer"], missing: [],
      },
    },
    { gw, at: campus(), client, now },
  );
  const offered = used.invented.includes(INVENTED.name);
  const real = plan.status === "ok" && plan.cart!.items.every((i) => fixtures().items.get(i.itemId)?.name === i.name);
  return { caseId: "showcase", inventedDish: INVENTED.name, caught: offered && real };
}

function priceOf(model: string) {
  const price = (pricing.models as Record<string, { inputUsd: number; outputUsd: number }>)[model];
  if (!price) throw new Error(`Add the price of ${model} to evals/pricing.json first.`);
  return price;
}

const share = (part: number, whole: number) => (whole ? part / whole : 0);
const average = (xs: number[]) => share(xs.reduce((a, b) => a + b, 0), xs.length);
/** Nearest rank: the smallest value that at least p% of the values do not exceed. */
const percentile = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil((p / 100) * xs.length) - 1)] ?? 0;

export function summarise(
  all: CaseResult[],
  { mode, model, price, showcase }: { mode: EvalRun["mode"]; model: string; price: { inputUsd: number; outputUsd: number }; showcase: EvalRun["showcase"] },
): EvalRun {
  const scored = all.filter((r) => r.scored);
  const chats = scored.filter((r) => r.kind === "concierge");
  const carts = chats.filter((r) => r.hadCart);
  const broke = (r: CaseResult, names: string[]) => r.checks.some((c) => c.why !== null && names.includes(c.name));
  // Counts both mistakes: not asking when something is missing, and asking when nothing is.
  const asking = chats.filter((r) => r.expected === "clarify" || r.outcome === "clarify");
  const usd = scored.reduce((sum, r) => sum + (r.inputTokens * price.inputUsd + r.outputTokens * price.outputUsd) / 1_000_000, 0);
  return EvalRun.parse({
    id: randomUUID(),
    runAt: new Date().toISOString(),
    mode,
    model,
    total: scored.length,
    notRun: all.length - scored.length,
    successRate: share(scored.filter((r) => r.passed).length, scored.length),
    inventedDishRate: share(carts.filter((r) => broke(r, ["cart_grounded"])).length, carts.length),
    violationRate: share(carts.filter((r) => broke(r, VIOLATIONS)).length, carts.length),
    clarifyAccuracy: share(asking.filter((r) => r.expected === r.outcome && !broke(r, ["question"])).length, asking.length),
    avgToolCalls: average(chats.filter((r) => r.toolCalls > 0).map((r) => r.toolCalls)),
    p50LatencyMs: percentile(chats.map((r) => r.latencyMs), 50),
    p95LatencyMs: percentile(chats.map((r) => r.latencyMs), 95),
    costPaisePerConversation: share(usd * pricing.usdToInr * 100, scored.length),
    failures: scored.filter((r) => !r.passed).map((r) => ({ caseId: r.id, input: r.input, reason: r.checks.flatMap((c) => c.why ?? []).join(". ") })),
    showcase,
    checks: Object.entries(CHECKS).flatMap(([name, about]) => {
      const seen = scored.flatMap((r) => r.checks.filter((c) => c.name === name));
      return seen.length ? [{ name, ...about, passed: seen.filter((c) => c.why === null).length, total: seen.length }] : [];
    }),
    inventedByModel: scored.reduce((n, r) => n + r.invented.length, 0),
  });
}
