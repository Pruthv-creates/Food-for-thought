# src/lib/ai

Owner: Pruthvi (D3)

Everything that talks to an LLM. Server-only, except `concierge/card.ts`.

| File | What it does |
| --- | --- |
| `provider.ts` | `generateJSON()` and `generateWithImage()`: ask, validate with zod, retry once with the validation error, then throw `AIParseError` |
| `providers/` | One small adapter each for Gemini, Claude, Groq and the stub |
| `concierge/parse.ts` | One sentence → `ConstraintCard` |
| `concierge/card.ts` | Pure rules for editing a card, shared with the `/ask` screen |
| `rateLimit.ts` | In-memory limiter (10 requests a minute per persona) |

## Setup

Copy `.env.example` to `.env.local` and set:

- `AI_PROVIDER`: `gemini` (default), `anthropic`, `groq` or `stub`
- `AI_MODEL`: the model id. It must accept images, because Reel to Order uses the same model. For Claude, use a 4.6 or newer model.
- `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`. The Gemini SDK needs Node 22 or newer.
- `GROQ_API_KEY` and `GROQ_MODEL` (optional): Groq answers when Gemini is busy, out of quota or takes longer than 8 seconds. The server log then shows `ai_backup`. `GROQ_VISION_MODEL` is used for requests with an image. Groq's limits are small (100 requests a day per model on our account); don't run the live tests on it often.

If `/ask` still says the AI is not responding, the model is probably overloaded (`ai_error` with status 503 in the server log). Put another model in `AI_MODEL` and restart.

`AI_PROVIDER=stub` needs no key. It replays the sentences in `fixtures/ai/parse/*.json` and returns 501 for anything else.

## How parsing works

The model only reports what the student said: "150, per person, 6 people, 8 o'clock". Code does the rest: multiplying the budget, turning "8 baje" into 20:00, listing what is missing and choosing the question to ask. Edits and tapped answers on the card don't call the AI.

Logs contain the provider, time and token counts, never what the student typed.

## Tests

`npm test` uses recorded answers, so it checks our code, not the model. To check the model itself on the same 25 sentences (uses your key):

```bash
RUN_LIVE_AI=1 npx vitest run tests/unit/ai/parse.test.ts
```
