"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, ShieldCheck, ShieldX } from "lucide-react";
import { Button, Card, EmptyState, Skeleton, StatTile, cn } from "@/components/ui";
import { EvalRun, type EvalCheck } from "@/contracts/ai";
import { formatINR } from "@/lib/client/format";
import { callApi, messageOf } from "./api";

const percent = (x: number) => `${Number((x * 100).toFixed(1))}%`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const paise = (p: number) => (p >= 100 ? formatINR(Math.round(p)) : `${p.toFixed(1)} paise`);
const when = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

/** /evals: how often the AI gets it right, and what happens when it does not. */
export function EvalsScreen() {
  const [run, setRun] = useState<EvalRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    callApi("/api/ai/evals/latest", EvalRun)
      .then((r) => current && setRun(r))
      .catch((e: unknown) => current && setError(messageOf(e)));
    return () => {
      current = false;
    };
  }, [attempt]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8 md:py-10">
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight md:text-[32px]">How reliable is our AI?</h1>
      {run ? (
        <Scorecard run={run} />
      ) : error ? (
        <EmptyState
          className="mt-6"
          title="No scorecard to show"
          description={error}
          action={
            <Button
              onClick={() => {
                setError(null);
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <div role="status" className="mt-6">
          <span className="sr-only">Loading the scorecard</span>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} variant="card" />
            ))}
          </div>
        </div>
      )}
    </main>
  );
}

function Scorecard({ run }: { run: EvalRun }) {
  const real = run.mode === "model";
  return (
    <>
      <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-muted">
        {count(run.total, "test order")} in English and Hinglish{real ? `, answered by ${run.model.split(":").pop()}` : ""}. Last run {when(run.runAt)}.
      </p>
      {!real && <Notice>The AI&apos;s answers in this run were scripted, so it tests our own rules, not the AI.</Notice>}
      {run.notRun > 0 && <Notice>{count(run.notRun, "more case")} got no answer from the AI and {run.notRun === 1 ? "is" : "are"} not counted.</Notice>}

      <section aria-label="Scores" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatTile label="Success" value={percent(run.successRate)} caption={`${run.total - run.failures.length} of ${run.total} passed every check`} />
        <StatTile label="Invented dishes" value={percent(run.inventedDishRate)} caption="Carts with a dish that does not exist. Target 0%" icon={<Met ok={run.inventedDishRate === 0} />} />
        <StatTile label="Broken rules" value={percent(run.violationRate)} caption="Carts that break diet, allergy, budget or time. Target under 1%" icon={<Met ok={run.violationRate < 0.01} />} />
        <StatTile label="Asks when unsure" value={percent(run.clarifyAccuracy)} caption="Asks for a missing budget or group size, and only then" />
        <StatTile label="Speed" value={seconds(run.p95LatencyMs)} caption={real ? `95% of answers are faster, half under ${seconds(run.p50LatencyMs)}. With demo Swiggy data` : "Our code only, no AI"} />
        <StatTile label="AI cost" value={paise(run.costPaisePerConversation)} caption={real ? "Per conversation, at list price" : "No AI was used"} />
      </section>

      {run.showcase && <Showcase run={run} showcase={run.showcase} />}

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <Checks title="Did it understand the request?" checks={run.checks.filter((c) => c.group === "understanding")} />
        <Checks title="Did the cart follow the rules?" checks={run.checks.filter((c) => c.group === "cart")} />
      </div>

      <section className="mt-8">
        <h2 className="text-[20px] font-extrabold">What went wrong</h2>
        {run.failures.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted">Every case passed.</p>
        ) : (
          <Card padding="none" className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-[14px]">
              <thead className="border-b border-border text-[13px] text-muted">
                <tr>
                  <th scope="col" className="w-1/2 px-4 py-3 font-semibold">The student said</th>
                  <th scope="col" className="px-4 py-3 font-semibold">What went wrong</th>
                </tr>
              </thead>
              <tbody>
                {run.failures.map((f) => (
                  <tr key={f.caseId} className="border-b border-border align-top last:border-0">
                    <td className="px-4 py-3 leading-relaxed">{f.input}</td>
                    <td className="px-4 py-3 leading-relaxed text-muted">{f.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </>
  );
}

function Showcase({ run, showcase }: { run: EvalRun; showcase: NonNullable<EvalRun["showcase"]> }) {
  const Icon = showcase.caught ? ShieldCheck : ShieldX;
  return (
    <section className={cn("mt-6 flex gap-4 rounded-lg p-5", showcase.caught ? "bg-fresh-soft" : "bg-danger-soft")}>
      <Icon aria-hidden size={28} className={cn("mt-0.5 shrink-0", showcase.caught ? "text-fresh-text" : "text-danger")} />
      <div className="max-w-[65ch] text-[15px] leading-relaxed">
        <h2 className="text-[18px] font-extrabold">{showcase.caught ? "We made the AI invent a dish, and caught it" : "An invented dish got through"}</h2>
        <p className="mt-1">
          As a test, we scripted an AI answer with “{showcase.inventedDish}”, which no restaurant sells.{" "}
          {showcase.caught ? "Our code checks every dish against the menus it just read, so this one never reached the cart." : "It should have been removed before the cart. Don't ship this version."}
        </p>
        {run.mode === "model" && (
          <p className="mt-1">
            {run.inventedByModel === 0 ? "In this run the real AI did not invent any dish." : `In this run the real AI invented ${count(run.inventedByModel, "dish", "dishes")} on its own.`}
          </p>
        )}
      </div>
    </section>
  );
}

function Checks({ title, checks }: { title: string; checks: EvalCheck[] }) {
  return (
    <section>
      <h2 className="text-[20px] font-extrabold">{title}</h2>
      <ul className="mt-4 space-y-4">
        {checks.map((c) => (
          <li key={c.name}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="font-semibold">{c.label}</span>
              <span className={cn("tnum shrink-0", c.passed === c.total ? "text-muted" : "font-semibold text-danger")}>
                {c.passed} of {c.total}
              </span>
            </div>
            <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-sm bg-border">
              <div className="h-full rounded-r-sm bg-fresh" style={{ width: `${(c.passed / c.total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Met({ ok }: { ok: boolean }) {
  return ok ? <CircleCheck size={18} role="img" aria-label="Target met" className="text-fresh-text" /> : <CircleAlert size={18} role="img" aria-label="Target missed" className="text-danger" />;
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-[65ch] rounded-md bg-warning-soft px-4 py-3 text-[14px] leading-relaxed text-ink">{children}</p>;
}
