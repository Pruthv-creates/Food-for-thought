# evals

Owner: Pruthvi (D3)

206 test cases that measure how reliable the Campus Concierge and Reel to Order are. The result is shown at `/evals`.

| Command | What it does |
| --- | --- |
| `npm run evals` | Every case with the AI from `.env.local`. On a free Gemini key a run takes about 20 minutes and up to 360 of the 500 requests a day, so don't start one before a demo. Answers are saved: if it stops, run it again and it continues. The quota resets at midnight in California (1:30 PM here, 12:30 PM in summer). |
| `npm run evals -- --recorded` | One second, no key. The AI is replaced by a script that reads perfectly and picks food badly on purpose, so it tests our rules, not the AI. |
| `npm run evals -- --limit=20` | A quick sample. It never becomes the scorecard. |
| `npm run evals -- --fresh` | Forgets the saved answers and asks again. |
| `npx tsx evals/generate-cases.ts` | Rewrites `cases/*.jsonl` from the templates. |

The command fails (exit code 1) if an invented dish reaches a cart, if 1% or more of the carts break a rule, or if some cases got no answer.

## How a case is scored

1. The sentence goes through the same code as the app: parse, then plan, on demo Swiggy with a fixed clock. Every case starts with an empty cart.
2. `src/lib/ai/evals/checks.ts` compares the result with what the student really said. It reads the menus itself and does not use our guardrails, so it can catch a mistake in them.
3. A case passes only if every check passes.

`evals/oracle.ts` works out whether a budget or deadline is possible by trying every bill at every restaurant. It does not use the Concierge's code either.

## Files

- `cases/concierge.jsonl`: 150 requests (a third Hinglish) and 50 "₹X for N people". `cases/reel.jsonl`: the 6 demo reels.
- `pricing.json`: price per million tokens. Add a model here before you score it.
- `latest.json`: the last complete run with a real AI. Commit it: the deployed `/evals` page shows it.
- `reports/`: every run, with each case. Local only.
