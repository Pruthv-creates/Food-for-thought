# src/lib/ai

Owner: Pruthvi (D3)

Everything that talks to an LLM. Server-only, except `concierge/card.ts`, `concierge/shares.ts`, `nutrition.ts` and `reel/image.ts`.

| File | What it does |
| --- | --- |
| `provider.ts` | `generateJSON()` and `generateWithImage()`: ask, validate with zod, retry once with the validation error, then throw `AIParseError` |
| `providers/` | One small adapter each for Gemini, Claude, Groq and the stub |
| `concierge/parse.ts` | One sentence → `ConstraintCard` |
| `concierge/plan.ts` | Card → a priced cart within budget, or an honest reason why not. Also swaps one dish |
| `concierge/candidates.ts` | Finds dishes through the gateway and filters them by diet, allergies and meal size |
| `concierge/pick.ts` | The model chooses among filtered dishes by id; code checks every pick |
| `concierge/shares.ts` | Who pays what, shared with the `/ask` screen |
| `reel/extract.ts` | Screenshot or caption → what it shows. The only AI step of Reel to Order |
| `reel/resolve.ts` | What it shows → `ReelMatch`, in code, from gateway results only |
| `reel/healthier.ts` | Which dish is a better option than another, and why (D-028) |
| `nutrition.ts` | Calories and macros: the restaurant's numbers, else our range per portion (D-030). To add a kind of dish, add a row to `TABLE` |
| `transcribe.ts` | A recording → text with Groq Whisper (D-029) |
| `reel/image.ts` | Which images we accept, shared with the `/reel` screen |
| `reel/match.ts` | Fuzzy dish and restaurant names |
| `reel/record.ts` | `reel_matches` rows, in memory until `src/lib/db` exists |
| `guardrails/` | Pure checks: grounding, diet, budget, ETA, menu-text cleaning, medical questions |
| `concierge/card.ts` | Pure rules for editing a card, shared with the `/ask` screen |
| `rateLimit.ts` | In-memory limiter (10 requests a minute per persona, 30 for reel filters) |

## Setup

Copy `.env.example` to `.env.local` and set:

- `AI_PROVIDER`: `gemini` (default), `anthropic`, `groq` or `stub`
- `AI_MODEL`: the model id. It must accept images, because Reel to Order uses the same model. For Claude, use a 4.6 or newer model.
- `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`. The Gemini SDK needs Node 22 or newer.
- `GROQ_API_KEY` and `GROQ_MODEL` (optional): Groq answers when Gemini is busy, out of quota or takes longer than 8 seconds. The server log then shows `ai_backup`. `GROQ_VISION_MODEL` is used for requests with an image. Groq's limits are small (100 requests a day per model on our account); don't run the live tests on it often.

If `/ask` still says the AI is not responding, the model is probably overloaded (`ai_error` with status 503 in the server log). Put another model in `AI_MODEL` and restart.

`AI_PROVIDER=stub` needs no key. It replays the sentences in `fixtures/ai/parse/*.json` and the images in `public/demo-reels`, and returns 501 for anything else.

## How parsing works

The model only reports what the student said: "150, per person, 6 people, 8 o'clock". Code does the rest: multiplying the budget, turning "8 baje" into 20:00, listing what is missing and choosing the question to ask. Edits and tapped answers on the card don't call the AI.

Logs contain the provider, time and token counts, never what the student typed.

## How planning works

1. Search open restaurants near campus and read their menus through `getGateway()`.
2. Filter in code: diet tags (and names that contradict them), things to avoid, full meals only, arrives in time.
3. The model picks ids from that list. Invented ids are dropped, logged as `grounding_drop`, and it is asked once more. If the AI is down, code picks instead.
4. The gateway prices the cart with the best coupon. Over budget, the dearest dish is swapped for the cheapest, up to five times; then the cheapest possible cart is tried.
5. Every guardrail runs again on the final cart. Only then is there a `confirmToken`.

The API never places an order. `ConfirmSheet.tsx` does, when the student taps "Place order". Planning replaces whatever was in that persona's cart.

## How Reel to Order works

1. The model reports what the screenshot or caption shows: subject, dish, restaurant, place, ingredients, confidence. Every string is cleaned, because strangers wrote the text on it.
2. Code picks one outcome, in this order: not food, unsure (confidence below 0.6), recipe, place to visit, same restaurant, nearby match.
3. Every dish shown fits the student's diet. If the reel's dish doesn't, the closest allowed dish is shown and `dietNote` says so. If nothing is close, `alsoFits` holds other dishes that fit.

The image stays in the request's memory. It goes to the AI provider and is not stored or logged by us. The response shapes are in `fixtures/ai/reel/README.md`.

## Tests

`npm test` uses recorded answers, so it checks our code, not the model. To check the model itself on the same inputs (uses your key):

```bash
RUN_LIVE_AI=1 npx vitest run tests/unit/ai/parse.test.ts
RUN_LIVE_AI=1 npx vitest run tests/unit/ai/reel.test.ts    # the six demo images
```
