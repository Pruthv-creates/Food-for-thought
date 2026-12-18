# PROMPTS.md: copy-paste prompts for Antigravity or Claude

How to use: open your branch, paste **one step at a time** into your AI tool with the repo open, review the diff, run tests, then **you** commit, push to your own branch and raise a PR into `test`. Pruthvi reviews and merges it.

**Strict rule: only humans commit and push.** No AI tool (Claude, Codex, Gemini, Antigravity, Copilot) may commit, push, merge, create branches or appear as author or co-author.

**Merge rule: only Pruthvi merges.** Everyone else pushes to their own branch and raises a PR into `test`. Nobody else merges a PR, merges into `test` or `main`, or pushes directly to them. Every prompt below repeats both rules. Each prompt is self-contained and already includes the shared rules. Do the steps in order. "On hold until" tells you what you are waiting for and how to mock it meanwhile.

Branches: Aayush `feat/aayush-ui` · Shreyas `feat/shreyas-ordering` · Pruthvi `feat/pruthvi-ai-mcp` · Arpita `feat/arpita-engine`.

---

## Pruthvi · Domain 3 · AI + Swiggy MCP (also repo bootstrap and integration lead)

### P3.0 · Bootstrap the repository
- Branch: `main` (initial commit), then create all branches
- Depends on: nothing
- On hold until: nothing
- Unblocks: everyone

```text
You are a senior software engineer (L4, 10+ years) setting up the repository for a hackathon PROTOTYPE called "Swiggy Campus". Read PRD.md and DECISIONS.md in the repo root first (I have placed them there) and follow them exactly. This is a prototype: no Docker, no CI beyond Vercel, but production-quality code (strict TypeScript, clear structure, no secrets in client code).

TASK: scaffold the project so four people can start work in parallel tomorrow without conflicts.

1. (Already scaffolded on 14 Dec with Next.js 16 + Tailwind v4; verify rather than recreate.) Create a Next.js (App Router, latest stable) app with TypeScript (strict), ESLint, Tailwind CSS, `src/` directory, import alias `@/*`. Add dependencies: zod, @supabase/supabase-js, framer-motion, @modelcontextprotocol/sdk, clsx, date-fns. Dev: vitest, @vitejs/plugin-react, @testing-library/react, jsdom, @playwright/test, tsx.
2. Create the exact folder tree from PRD section 5.5, with a `README.md` inside each owned folder stating the owner and what lives there. Add `.gitkeep` where needed.
3. Create `src/contracts/` with zod schemas + inferred TS types for every request/response in PRD section 8, split by file: `common.ts` (ApiOk/ApiErr envelope, Paise branded number, Persona enum, Diet enum, ResidenceType enum, pagination), `swiggy.ts` (Restaurant, MenuItem, Cart, CartItem, Coupon, PaymentOption, Order, OrderStatus, DineoutRestaurant, Slot, Booking, InstamartProduct), `ai.ts` (ConstraintCard, ConciergeProposal, PersonShare, ReelMatch, ReelOutcome enum, EvalRun), `engine.ts` (Plan, Subscription, PlanWeek, PlanMeal, WalletEntry, WalletSummary, RankedDish, Wrapped, Milestone, EconomicsBreakdown, OpsDashboard, Kitchen), `logistics.ts` (Window, WindowOrder, RiderRun, ShelfBag, Pool, PoolMember, Squad, SquadMember, CheckoutRequest/Response). Use the column names and enums from PRD section 7. Every amount is integer paise.
4. Create `src/lib/api/respond.ts` with `ok(data)`, `fail(code, message, status)` and `withErrors(handler)` that converts thrown ZodError to 400 and unknown errors to 500 with a safe message. Create `src/lib/api/persona.ts`: `getPersona(req)` reads header `x-persona`, defaults to `riya`, validates against the enum.
5. Create `src/lib/client/format.ts` with `formatINR(paise)` (₹1,234 style, no decimals unless paise % 100 != 0) and `toPaise(rupees)`; unit tests in `tests/unit/format.test.ts`.
6. Add `.env.example` exactly as PRD section 13. Add `.gitignore` entries for `.env*`, `.mcp-token.json`, `/test-results`, `/playwright-report`.
7. Configure Vitest (`vitest.config.ts`, jsdom, alias `@`), Playwright (`playwright.config.ts`, baseURL http://localhost:3000, one project: Mobile Chrome / Pixel 7), and npm scripts: dev, build, start, lint, typecheck (`tsc --noEmit`), test, test:e2e, evals (`tsx scripts/run-evals.ts`), synth (`tsx scripts/generate-synthetic.ts`).
8. Put a placeholder home page that says "Swiggy Campus — scaffold ready" so `npm run build` passes.
9. Write README.md: setup steps, env vars, branch rules from PRD section 10, "how to use PROMPTS.md", and the daily rule "pull test into your branch every morning".
10. Do NOT commit or create branches yourself. Print the exact git commands for the human to run: the initial commit on `main`, then creating and pushing `test`, `feat/aayush-ui`, `feat/shreyas-ordering`, `feat/pruthvi-ai-mcp`, `feat/arpita-engine`.

ACCEPTANCE: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass on a clean clone. Contracts compile and export both schemas and types.

DECISIONS: if you deviate from PRD.md anywhere (for example a dependency version issue), add an entry to DECISIONS.md using the template in that file, in the same commit.

Finish with a short summary: files created, commands to run, anything the team must know.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.1 · Swiggy gateway in mock mode
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.0
- On hold until: nothing
- Unblocks: Shreyas (checkout, pools, squads), Arpita (swipe dishes, Wrapped history), Aayush (home, swipe)

```text
You are a senior software engineer (L4, 10+ years) working on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (sections 5, 8.1, 9) and DECISIONS.md first and follow them. You own: src/lib/swiggy/**, src/app/api/swiggy/**, fixtures/swiggy/**, tests for these. Do not edit other folders. Contracts live in src/contracts/swiggy.ts; if you must change them, add a DECISIONS.md entry in the same commit.

GOAL: every teammate can call real-looking Swiggy endpoints today, with no network and no login.

1. `src/lib/swiggy/gateway.ts`: define `interface SwiggyGateway` with methods: searchRestaurants({query, lat, lng}), getMenu(restaurantId), searchMenu({query, lat, lng}), getCart(), updateCart(items), flushCart(), listCoupons(), applyCoupon(code), getPaymentOptions(), placeOrder({confirmToken, paymentMethodId}), getOrder(id), trackOrder(id), listOrders({limit}), dineoutSearch({query, lat, lng}), dineoutSlots({restaurantId, date, guests}), dineoutBook({restaurantId, slotId, guests}), instamartSearch({query}), instamartCart(items). All inputs/outputs use types from src/contracts/swiggy.ts. Export `getGateway()` that returns MockGateway when SWIGGY_MODE !== 'live', else McpGateway (stub that throws NotImplemented for now).
2. `src/lib/swiggy/mock/MockGateway.ts`: implement every method from JSON fixtures, with an in-memory cart keyed by persona. Simulate latency (150–400 ms, disabled in tests), and realistic statuses: placeOrder returns `demo_<id>`; trackOrder walks through PLACED → PREPARING → PICKED_UP → ARRIVING → DELIVERED based on minutes since placement.
3. Fixtures in `fixtures/swiggy/`: `restaurants.json` (14 fictional restaurants within 3 km of CAMPUS_LAT/LNG: mix of thali, biryani, momos, South Indian, healthy bowls, Jain-friendly, café, a 99-store style outlet), `menus/<id>.json` (12–20 items each with price in paise, veg/nonveg flag, diet tags including jain where true, protein_g and kcal where the restaurant labels them, rating, prep time), `coupons.json`, `payment-options.json`, `dineout.json` (6 restaurants, slots for next 3 days incl. 3–6 PM weekday off-peak), `instamart.json` (40 grocery items for recipe carts). Mark the top of each file with "mock data". Include at least 25 dishes with protein ≥ 15 g so the protein list is interesting, and 15 Jain dishes.
4. Route handlers in `src/app/api/swiggy/**` exactly matching PRD 8.1 paths, using `withErrors`, `ok`, `fail`, zod-validating query/body, reading persona via `getPersona`. `POST /api/swiggy/orders` must require a `confirmToken` (opaque string from cart; validate it matches the current cart hash) and, in mock mode, always return a simulated order with `isDemo: true`.
5. `GET /api/swiggy/status` returns `{ mode, connected: mode==='mock' ? true : false, tools: [] }` for now.
6. Unit tests (`tests/unit/swiggy/*.test.ts`): cart add/update/remove totals in paise, confirmToken mismatch rejected, tracking status progression, every fixture parses with the contract schemas (this catches fixture typos).
7. Add `src/lib/swiggy/README.md` describing how teammates call it: prefer HTTP `/api/swiggy/*` from client code, and `getGateway()` from server code.

EDGE CASES to handle: unknown restaurant id → 404 with code NOT_FOUND; empty search → []; cart items from two restaurants → keep per-restaurant grouping (multi-restaurant ordering exists in the real app); negative/zero quantity → remove item.

ACCEPTANCE: `curl localhost:3000/api/swiggy/restaurants?query=biryani&lat=19.06&lng=72.83` returns fixtures; all tests pass; typecheck clean.

DECISIONS: log any change to contracts or paths in DECISIONS.md. Finish with a summary and the list of endpoints now live in mock mode, so I can post it in the team chat.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.2 · Live Swiggy MCP connection with safety guard
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.1
- On hold until: Swiggy OAuth works on localhost with Pruthvi's account
- Unblocks: the real-data video

```text
You are a senior software engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (5.1, 8.1, 13, 15) and DECISIONS.md (D-003, D-004) first. You own src/lib/swiggy/**, src/app/api/swiggy/**, src/app/api/auth/swiggy/**.

GOAL: implement `McpGateway` so SWIGGY_MODE=live uses Swiggy's real MCP servers with the same interface as MockGateway.

1. Read Swiggy Builders docs before coding: https://mcp.swiggy.com/builders/docs/start/developer/ and the tool references for Food, Dineout and Instamart. Auth is OAuth 2.1 with PKCE; building and testing on localhost works without production approval. Follow the docs for the exact authorization endpoints and client registration; do not invent them. If something in the docs differs from this prompt, the docs win; log it in DECISIONS.md.
2. `src/lib/swiggy/mcp/client.ts`: create one MCP client per server (Food, Dineout, Instamart URLs from env) using `@modelcontextprotocol/sdk` with the Streamable HTTP transport and its OAuth provider support. Persist tokens server-side in `.mcp-token.json` (gitignored). Expose `callTool(server, name, args)` with: 20 s timeout, one retry on network errors for read tools only, NEVER retry `place_food_order`, `checkout`, `book_table` or `confirm_order`. Log tool name, duration and success (not tokens, not personal data).
3. `/api/auth/swiggy/login` starts the OAuth flow; `/api/auth/swiggy/callback` completes it and redirects to `/ops?swiggy=connected`.
4. On first connect, call `tools/list` on each server and save the result to `fixtures/swiggy/mcp-tools.json` (commit it). Write typed wrappers in `src/lib/swiggy/mcp/tools.ts` from those real schemas, and map each wrapper's output into our contract types in `src/lib/swiggy/mcp/mappers.ts`. Keep mappers defensive: unknown fields ignored, missing protein → null.
5. `src/lib/swiggy/mcp/McpGateway.ts` implements every `SwiggyGateway` method. Address: on first use call `get_addresses`; if no campus address exists, create one with `create_address` using CAMPUS_LAT/LNG and label "College gate"; cache the id.
6. Real-money guard in `placeOrder`: if `process.env.ALLOW_REAL_ORDERS !== 'true'`, do not call MCP; return a simulated order with `isDemo: true`. When true, require confirmToken match, call `get_payment_options`, then `place_food_order`; for UPI, poll `check_payment_status` every 3 s up to 2 min, then `confirm_order`. Never call place twice for one confirmToken (keep an in-memory set of used tokens).
7. Fallback: if a live call fails with auth or network errors, return a 503 with code SWIGGY_UNAVAILABLE and `fallbackAvailable: true`; the UI will offer "switch to demo data". Add `GET /api/swiggy/status` returning mode, connected, last error, tool counts per server.
8. Tests: mappers against the saved `mcp-tools.json` sample shapes (write 2–3 small recorded responses into fixtures/swiggy/recorded/ after your first live run, with any personal data removed); guard test that place is never called when ALLOW_REAL_ORDERS is false; no-retry test for write tools.

ACCEPTANCE: with SWIGGY_MODE=live, `/api/swiggy/restaurants?query=thali` returns real restaurants near campus; with SWIGGY_MODE=mock everything still works; `/api/swiggy/status` shows tool counts.

SECURITY: never send tokens to the browser; never commit .mcp-token.json; scrub names/phones/addresses from recorded fixtures.

DECISIONS: log anything the real tool schemas forced you to change. Summarise what works live and what still falls back.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.3 · AI provider + Concierge step 1: sentence → constraint card
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.1
- On hold until: Aayush's components (use plain Tailwind until then)
- Unblocks: P3.4

```text
You are a senior software engineer (L4, 10+ years) and an applied-LLM engineer, working on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (4 F8, 5.2, 8.2, 9 Concierge rule) and DECISIONS.md (D-002) first. You own src/lib/ai/**, src/app/api/ai/**, src/app/(student)/ask/**, src/components/ai/**.

GOAL: the student types one sentence ("₹500 mein 4 logon ke liye high-protein Jain dinner, 8 PM tak hostel gate pe") and gets an editable constraint card.

1. `src/lib/ai/provider.ts`: `generateJSON<T>({ system, user, schema: ZodSchema<T>, temperature=0 })` and `generateWithImage<T>({ system, prompt, imageBase64, mime, schema })`. Implement Gemini and Anthropic behind `AI_PROVIDER`; model id from `AI_MODEL` (no hard-coded model names). Parse the model output, validate with zod, retry once with the validation error appended if parsing fails, then throw `AIParseError`. Record latency and token usage when the SDK provides it.
2. `src/contracts/ai.ts` ConstraintCard: people (1–40), budgetTotalPaise, budgetIncludesFees (always true), diet: Diet[] (any member), proteinPreference ('high'|'normal'), allergies: string[], deliverBy (ISO time today or null), deliverTo ('hostel_gate'|'drop_point'|'college_gate'|'other'), cuisineHints: string[], missing: string[] (fields we could not infer), clarifyingQuestion?: { text, options: string[3] }.
3. `src/lib/ai/concierge/parse.ts`: system prompt that handles English, Hindi and Hinglish, numbers in words ("paanch sau"), "per head" vs total budgets, and relative times ("8 baje", "in an hour"). Never invent constraints: unknown → put in `missing`. If budget or people is missing, return a clarifyingQuestion with exactly 3 tappable options.
4. `POST /api/ai/concierge/parse` → ConstraintCard. Validate input length (≤ 500 chars). Rate-limit per persona in memory (10/min).
5. UI `/ask`: chat-style screen. Message bubble → constraint card component (`components/ai/ConstraintCard.tsx`) showing chips for each constraint, each editable inline (people stepper, budget input in ₹, diet chips, time picker), a clear line "Budget includes delivery, platform fee and taxes", and a primary button "Find food". Clarifying question renders as 3 chips. Loading: skeleton card. Error: friendly retry.
6. Tests: 25 table-driven parse cases in `tests/unit/ai/parse.test.ts` run against a stub provider (deterministic fixtures in `fixtures/ai/parse/*.json`), covering Hinglish, per-head budgets, missing budget, allergies, "Jain" vs "veg", time parsing. One optional live test behind `RUN_LIVE_AI=1`.

ACCEPTANCE: the example sentence produces people=4, budget=50000 paise, diet=['jain'], protein=high, deliverBy=20:00, deliverTo=hostel_gate; editing a chip updates state; typecheck and tests pass.

DECISIONS: log model/provider choice and any schema change. Summarise and list the 5 hardest parse cases you saw.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.4 · Concierge step 2: grounded group cart with guardrails
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.3, P3.1 (P3.2 for live)
- On hold until: Shreyas's `/api/checkout` (until then call `/api/swiggy/orders` directly)
- Unblocks: the P0 demo scene

```text
You are a senior software engineer (L4, 10+ years) and applied-LLM engineer on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (5.2 sequence, 8.2, 9) and DECISIONS.md first. You own src/lib/ai/**, src/app/api/ai/**, src/app/(student)/ask/**, src/components/ai/**.

GOAL: from a confirmed ConstraintCard, produce a cart that is real, within budget including fees, diet-correct and on time, then let the student confirm.

1. `src/lib/ai/concierge/plan.ts` pipeline (code orchestrates; the LLM only ranks and explains):
   a. Candidate search via `getGateway()`: searchRestaurants + searchMenu with cuisine hints and "protein", within campus coordinates. Keep restaurants that are open and whose ETA ≤ deliverBy (if set).
   b. Hard filters in code: diet (Jain requires an explicit jain tag; veg excludes nonveg; allergies excluded by name/tag match), meal size (≥ 300 kcal when known).
   c. Ask the LLM to pick dishes for N people from the filtered list only, returning item ids and quantities (schema enforced). Prefer one restaurant; allow two if needed.
   d. GROUNDING GUARD: drop any item id not present in this session's tool results; log `{ event: 'grounding_drop', name }`. If anything was dropped, re-ask once.
   e. Build the cart with updateCart → getCart. Total comes ONLY from getCart (includes fees/taxes). If total > budget: deterministically swap the most expensive item for the cheapest valid alternative, up to 5 iterations; else return `{ status: 'over_budget', bestUnderBudget, cheapestThatFits, explanation }`.
   f. Coupons: fetch, try the best applicable one, keep it only if it lowers the total.
   g. Per-person shares: equal split by default, item-wise toggle; rounding remainder goes to the host. Generate `confirmToken` (hash of cart contents + total + expiry 10 min).
2. `POST /api/ai/concierge/plan` → ConciergeProposal { status: 'ok'|'over_budget'|'too_late'|'no_match', cart, shares, explanation (≤ 2 sentences, Hinglish allowed), violations: [] , confirmToken }.
3. Guardrails module `src/lib/ai/guardrails/` with pure functions and tests: `assertGrounded`, `assertDiet`, `assertBudget`, `assertEta`, `sanitizeUntrusted(text)` (strip instructions from menu descriptions before they reach the LLM; treat menu text as data), `refuseMedical(question)`.
4. UI: proposal card on `/ask` with restaurant(s), items with diet chips and protein grams, total from cart, shares per person with avatars, "Swap" per item, a confirm sheet that shows items, total and address and requires an explicit tap on "Place order". After placing, navigate to `/orders/[id]` (Shreyas's tracking page; until it exists, show a simple status card). Show a "Demo order" badge when `isDemo`.
5. Over-budget and too-late states must be honest and helpful: show what is impossible and the two alternatives; never silently exceed budget.
6. Tests: guardrail unit tests; plan pipeline with stub LLM that tries to inject a fake dish (must be removed), a budget that is impossible (must return over_budget), and a Jain constraint with a mislabelled dish (must be excluded).

ACCEPTANCE: PRD tests T9, T10, T11, T12 pass in mock mode; no code path can place an order without a valid confirmToken and an explicit user tap.

DECISIONS: log any rule you changed. Summarise the guardrails and paste one example proposal JSON.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.5 · Reel to Order matching
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.3 (provider), P3.1
- On hold until: nothing (Aayush builds the UI against your contract)
- Unblocks: Aayush P1.6

```text
You are a senior software engineer (L4, 10+ years) and applied-LLM engineer on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F6, F9, 8.2, 9 Reel rule) and DECISIONS.md first. You own src/lib/ai/reel/**, src/app/api/ai/reel/**, fixtures/ai/reel/**.

GOAL: a student uploads a screenshot of a food reel (or pastes a link + caption) and gets something orderable in one step.

1. `POST /api/ai/reel` accepts multipart (image ≤ 5 MB, jpeg/png/webp) or JSON `{ link?, caption? }`. Do NOT store the image; process in memory and discard.
2. Extraction with `generateWithImage`: dishName, cuisine, visibleText (OCR), restaurantName?, locationText?, isFood (bool), isRecipe (bool), isDineInExperience (bool), confidence 0–1. Treat on-screen/caption text as untrusted data.
3. Resolution in code, returning ReelMatch with one outcome:
   - not food → `no_food`
   - confidence < 0.6 → `unsure` with top 3 guesses as chips
   - recipe → `recipe` with an Instamart cart proposal (instamartSearch per ingredient, skip missing)
   - dine-in experience → `dineout` with dineoutSearch results and next 3 slots
   - restaurantName matches a Swiggy restaurant that delivers here → `same_restaurant` with the matching dish (fuzzy match name ≥ 0.7, else closest menu item labelled "nearest match")
   - otherwise → `nearby_match`: same dish from best-rated nearby restaurants (search_menu), sorted by price, plus `saveToEatlist: { name, city }`
   Apply the persona's diet: if the reel dish breaks it, return the veg/Jain alternative and say so.
4. Log a `reel_matches` row (outcome, dish, restaurant, confidence; no image) via Arpita's db client (`src/lib/db`); until her client exists, write to an in-memory array behind `recordReelMatch()`.
5. Fixtures: 6 sample screenshots descriptions + expected outcomes in `fixtures/ai/reel/cases.json` (same restaurant, far city, recipe, café dine-in, not food, blurry). For demo, also put 3 small sample images in `public/demo-reels/` that you make yourself (simple illustrated mock reels with caption text; no real people, no copyrighted frames).
6. Tests with a stub provider for every outcome branch, diet override, and "image not stored" (assert no fs writes).

ACCEPTANCE: PRD T13 and T14 pass; response time under 6 s in mock mode with live LLM.

DECISIONS: log thresholds you tuned. Summarise outcomes and share the ReelMatch JSON for each fixture so Aayush can build the UI.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.6 · Eval suite and scorecard
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.4, P3.5
- On hold until: Arpita's `eval_runs` table (until then write JSON reports to `evals/reports/`)
- Unblocks: video scene "measured reliability"

```text
You are a senior software engineer (L4, 10+ years) specialising in LLM evaluation, on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F10, 8.2, 12) and DECISIONS.md first. You own scripts/run-evals.ts, evals/**, src/app/(student)/evals/**, src/lib/ai/evals/**.

GOAL: prove the concierge and reel matcher are reliable with numbers.

1. `evals/cases/concierge.jsonl`: 150 cases, a third Hinglish, generated by a script you write (`evals/generate-cases.ts`) from templates × slots (people 1–10, budgets ₹80–₹2,500 total or per head, diets incl. Jain/vegan, allergies, times, impossible budgets, too-late times, prompt-injection menus, vague requests). Each case: input, expected constraints, expected outcome class ('ok'|'over_budget'|'too_late'|'clarify'), checks list. Plus 50 group-order cases for "₹X for N people". Plus `evals/cases/reel.jsonl` with the reel fixtures.
2. Runner `scripts/run-evals.ts`: runs every case through parse → plan in mock gateway mode (deterministic), temperature 0, concurrency 4, and computes: task success rate, invented-dish rate (target 0%), constraint violation rate (diet, budget incl. fees, ETA; target < 1%), clarify-correctness, average tool calls, p50/p95 latency, estimated cost in paise (from token usage × a configurable price table in `evals/pricing.json`). Saves a JSON report to `evals/reports/<timestamp>.json` and inserts into `eval_runs` when the DB is available.
3. Include a "caught failure" showcase: one case where the stub/real model invents "Paneer Protein Bowl" and the grounding guard removes it; mark it in the report.
4. `/evals` page: scorecard with 6 big stat tiles (success, invented-dish rate, violations, clarify accuracy, p95 latency, cost per conversation), a bar per check category, a table of failed cases with input and reason, and the showcase failure highlighted. Data from `GET /api/ai/evals/latest`.
5. `POST /api/ai/evals/run` only when `EVALS_ENABLED=true`.

ACCEPTANCE: `npm run evals` completes, writes a report, `/evals` renders it; invented-dish rate is 0% and violation rate < 1% in mock mode. If not, fix the guardrails (log in DECISIONS.md), not the tests.

Summarise the scores and the 3 most common failure reasons.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P3.7 · Voice ordering and saved diet in the Concierge
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.4
- On hold until: nothing
- Unblocks: video scene "just say it"

```text
You are a senior software engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (4 F25, 5.2, 9 Voice and Diet rules) and DECISIONS.md (D-025, D-026) first. You own src/lib/ai/**, src/components/ai/**, src/app/(student)/ask/**.

GOAL: nobody types exact details. A student taps once, speaks, and sees a cart.

1. `src/components/ai/useSpeech.ts`: a hook around the browser's SpeechRecognition (with the webkit prefix). Live text while speaking, stops on silence, Cancel, Done, language hi-IN (default) or en-IN remembered in localStorage, a plain message per error, and `supported: false` where the browser has none.
2. `/ask`: a large "Tap and speak" button on the empty screen, and a mic in the text box while it is empty. While listening, the text box is replaced by the live text.
3. When speech ends, send the text. If people and budget are known, search at once. If not, ask with the usual chips. Never place an order without a tap on "Place order".
4. Speech in Hindi arrives in Devanagari: the per-person rule, the ingredient names and the medical refusal must work in both scripts.
5. Saved diet: when the student names no diet, put the profile's diet on the card and say where it comes from. What the student says always wins.
6. Tests: unit tests with a fake recogniser (speech → cart, missing budget, cancel, errors, unsupported browser) and a Playwright test for T24.

ACCEPTANCE: T24 and T25 pass; typing works exactly as before.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges.
```

### P3.8 · Reel filters, calorie estimates and voice in every browser
- Branch: `feat/pruthvi-ai-mcp`
- Depends on: P3.5, P3.7
- On hold until: nothing
- Unblocks: video scene "reel to order"
- Not in the original PRD: Pruthvi decided to add voice, the calorie estimates and the filters

```text
You are a senior software engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (4 F25 to F27, 9 Voice, Reel to Order and Nutrition rules) and DECISIONS.md (D-028, D-029, D-030) first. You own src/lib/ai/**, src/components/ai/**, src/components/reel/**, src/app/api/ai/**.

GOAL: no student is shown food they don't eat, everybody sees roughly what is in a dish, and voice works in any browser.

1. `/reel`: diet chips (Veg, Vegan, Jain, Egg, Non-veg) and a Healthier chip, before a reel and on every result. Start with the profile's diet. A change sends `seen` back, so no second upload and no AI call.
2. Nothing near fits the diet: show dishes that do (`alsoFits`), never an empty page.
3. `src/lib/ai/nutrition.ts`: the restaurant's numbers, else a range per portion from typical values per 100 g. Read "1 kg", "8 pcs" and "Mini". Nothing for an unknown dish. Code only, no AI.
4. Healthier: up to two dishes that beat the one shown, each with its reason. Never write "skip" or "avoid". The original dish stays orderable.
5. Voice: if the browser's recogniser is missing, can't connect or never starts, record until the student stops talking and use POST /api/ai/transcribe (Groq Whisper). Store nothing, log no words.
6. Tests: every diet against every list of dishes, macros that add up to the calories, the portion sizes, the recorder's silence rule, the transcribe route, and Playwright tests for T26 and T27.

ACCEPTANCE: T24 to T28 pass; nothing on screen breaks the chosen diet.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges.
```

### P3.9 · Integration lead: merge, E2E and release
- Branch: `test`, then `main`
- Depends on: all P0 steps
- On hold until: Thursday 18 Dec morning
- Unblocks: video recording

```text
You are a senior software engineer (L4, 10+ years) acting as release lead for the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (10, 11, 12) and DECISIONS.md first.

1. Tell the human the merge order into `test`: feat/pruthvi-ai-mcp → feat/arpita-engine → feat/shreyas-ordering → feat/aayush-ui. Pruthvi runs every merge; after each one, you run lint, typecheck, unit tests and build and report results. When the human has a merge in progress, help resolve conflicts in the working tree by respecting folder ownership in PRD 5.5; for shared files (contracts, globals.css, layout) prefer the version with a DECISIONS.md entry, and ask the owner if both have one.
2. Write `tests/e2e/demo-flow.spec.ts` (Playwright, mobile viewport) for PRD 12.2 exactly, in mock mode, with data-testid selectors (ask owners to add any missing ones). Add a second spec `ops.spec.ts` for /ops/economics and /evals rendering.
3. Run the full acceptance table PRD 12.1 manually on the Vercel preview of `test`; record pass/fail in `RELEASE_CHECKLIST.md`.
4. Fix only integration bugs yourself; feature bugs go back to owners as GitHub issues with steps to reproduce.
5. When everything P0 passes: give the human the commands to merge `test` → `main` and tag `v1.0-demo`; after they push, confirm the production deploy and remind them to set SWIGGY_MODE=live only on the recording machine.

Summarise what passed, what's still P1/P2 open, and the exact demo script order that works.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

---

## Aayush · Domain 1 · Design system and student experience

### P1.1 · Design tokens and component library
- Branch: `feat/aayush-ui`
- Depends on: P3.0
- On hold until: nothing
- Unblocks: every screen

```text
You are a senior frontend engineer (L4, 10+ years) with strong product-design taste, working on the hackathon PROTOTYPE "Swiggy Campus" — a Swiggy sub-brand for college students. Read PRD.md (section 6 design system, 5.5 ownership) and DECISIONS.md first. You own src/app/globals.css (Tailwind v4 `@theme` tokens live here; there is no tailwind.config.ts, see D-010), src/components/ui/**, src/app/ui-gallery/**. Changes to globals.css or Tailwind theme need a DECISIONS.md entry once others start using them.

DESIGN DIRECTION: young, warm, snappy, inspired by Swiggy's student app "toing" (fresh green and pink, playful, honest pricing) while clearly Swiggy (orange CTAs). It must feel like a shipped consumer product, not a hackathon template. Do not copy any logo or image assets; use the wordmark text "Swiggy Campus".

1. Tokens in globals.css as CSS variables with light and dark values exactly from PRD 6 (brand #FC8019, fresh #1BA672, blush #FF5C8A, ink, muted, surface, canvas), plus radius scale (8/12/16/24), shadow scale (soft card, raised sheet), spacing rhythm 4px. Expose them to Tailwind v4 via `@theme` in globals.css (bg-brand, text-fresh, etc.).
2. Font: Plus Jakarta Sans via next/font (400/600/800), tabular numbers utility `.tnum` for prices.
3. Components in src/components/ui (typed props, forwardRef where useful, keyboard accessible, 44px targets, focus rings, reduced-motion aware): Button (primary/secondary/ghost/danger, sizes, loading state), Card, Chip (selectable, with icon slot; diet variants: veg green dot, nonveg red triangle, jain, egg, vegan), PriceTag (final + struck price, savings), SavingsBadge, BottomSheet (drag to dismiss with framer-motion), Modal, Toast (provider + useToast), Skeleton, EmptyState (illustration slot, title, action), Stepper (order status), OTPDisplay (big digits, copy), Timer (countdown mm:ss, turns pink under 2 min), ProgressRing, AvatarStack (initials, +N), StatTile (big number, delta, caption), Tabs, Segmented control, Input (₹ prefix variant), NumberStepper, ListItem.
4. Icons: use lucide-react (add dependency) with consistent 20px stroke 1.75.
5. `/ui-gallery` page rendering every component in all states, light and dark, so teammates can copy usage.
6. Tests: render tests for Button loading/disabled, Chip selection, Timer countdown with fake timers, BottomSheet open/close; axe check optional.

ACCEPTANCE: gallery looks polished on a 390px phone and in dark mode; no hard-coded colours outside tokens; typecheck and tests pass.

DECISIONS: log the final palette and any token additions. Summarise component names and a 5-line usage cheat-sheet for the team chat.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.2 · App shell, persona switcher and onboarding
- Branch: `feat/aayush-ui`
- Depends on: P1.1
- On hold until: Arpita's `/api/me` and `/api/demo/personas` (mock them in `lib/client/mocks.ts` until Monday)
- Unblocks: all student pages

```text
You are a senior frontend engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (3 personas, 6, 8.3 me/demo endpoints, D-005 in DECISIONS.md). You own src/app/(student)/layout.tsx, src/app/(student)/home|me|onboarding/**, src/components/shell/**, src/lib/client/**.

1. `src/lib/client/api.ts`: typed `apiGet/apiPost/apiPatch` that add header `x-persona` from localStorage (default riya), parse the `{ok,data}|{ok:false,error}` envelope with zod schemas from src/contracts, and throw typed `ApiError`. Add React hooks with simple caching (`useApi(key, fetcher)`, revalidate on focus) — no heavy libraries needed. Add `mocks.ts` that returns contract-valid data for endpoints not yet built, switched by a `NEXT_PUBLIC_USE_MOCKS` flag per endpoint.
2. Layout `(student)`: centred mobile frame (max 430px, soft shadow on desktop, full-bleed on phone), safe-area padding, top bar with "Swiggy Campus" wordmark + campus name + wallet balance pill (green), bottom nav with 5 tabs (Home, Plan, Ask, Pool, Me) with active animation. Page transitions with framer-motion (fade/slide 150 ms; off under reduced motion).
3. Persona switcher: a small pill in the top bar opening a BottomSheet with personas from `/api/demo/personas` (Riya, Kabir, Meera, Ops, Admin) showing residence + diet; switching stores the key and reloads data. Ops/Admin route to `/ops` and `/admin`.
4. Onboarding `/onboarding` (first visit only): 3 quick screens — residence type, diet chips, protein goal toggle + year — saved via PATCH `/api/me`. Skippable. Celebrate with a subtle confetti burst on finish (reduced-motion aware).
5. `/me` page: profile, diet, Student Rewards verified badge, wallet link, Wrapped link, persona switcher, "Data used in this demo is synthetic" note.
6. Tests: api helper envelope parsing and error mapping; persona header injection; onboarding saves the right payload.

ACCEPTANCE: PRD T1 passes; switching persona changes the top bar and data; works at 360px wide.

DECISIONS: log any route or nav change. Summarise and post the `apiGet` usage example for teammates.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.3 · Home screen
- Branch: `feat/aayush-ui`
- Depends on: P1.2
- On hold until: Pruthvi's mock gateway (P3.1, Sunday evening) and Arpita's subscription API (Monday) — use mocks meanwhile
- Unblocks: video opening shot

```text
You are a senior frontend engineer (L4, 10+ years) with product taste, on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F2, 6, 8) and DECISIONS.md. You own src/app/(student)/home/**, src/components/home/**.

Build `/home` as the hero first screen of the video. Sections, in order, each its own component with loading/empty/error states:
1. Greeting with name + "Next meal" card: if subscribed (GET /api/subscriptions/me + /api/plan-week), show today's next Pass meal, slot time, drop-point, and status; else a Hostel Pass promo card ("Meals at ₹X, skip anytime, credit back") → /plan.
2. Quick actions row (4 round buttons): Swipe to plan (/swipe), Ask Campus AI (/ask), Reel to order (/reel), Hostel Pool (/pool).
3. "Best protein for your money" horizontal scroller: top 8 from GET /api/dishes/ranked?diet=<persona diet>&meal=true showing g per ₹10, price, protein, diet chip.
4. "Next drop window" strip from GET /api/windows: countdown to cutoff, "Order into 1 PM window, ₹5 fee" CTA → /windows.
5. "Pools open near you" (GET /api/pools/nearby): avatar stacks, timer, savings.
6. Wallet strip: balance + "₹X expiring soon".
Use real dish names from Swiggy data (via the APIs), never invented in UI code. Add `data-testid` on each section root for E2E. Pull-to-refresh feel via a refresh button; skeletons on first load.

Tests: renders each section from mocked API data; empty states when lists are empty.

ACCEPTANCE: looks like a polished Swiggy-family app at 390px; total first paint feels instant (skeletons within 100 ms).

DECISIONS: log any section added/removed. Summarise and attach a screenshot description.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.4 · Swipe-to-plan deck
- Branch: `feat/aayush-ui`
- Depends on: P1.1, P3.1
- On hold until: Arpita's `POST /api/plan-week/picks` (Monday) — store picks locally until then
- Unblocks: Hostel Pass demo scene

```text
You are a senior frontend engineer (L4, 10+ years) specialising in gesture UIs, on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F3, 9 Hostel Pass rules) and DECISIONS.md. You own src/app/(student)/swipe/**, src/components/swipe/**.

Build `/swipe?mode=plan|order`:
1. Card stack of dishes from GET /api/dishes/ranked (persona diet, maxPrice from plan) falling back to /api/swiggy/menu-search. Card: large colour block with dish name, restaurant, price, protein g and kcal (when known; "not rated" otherwise), diet chip, rating, distance. Image: stylised gradient + cuisine icon (no external images).
2. Gestures with framer-motion drag: right = add (plan: assign to next empty slot of next week; order: add to cart), left = skip, up = save to Eatlist. Rotation + coloured overlay labels (ADD / SKIP / SAVE). Buttons for the same actions for accessibility; keyboard arrows on desktop.
3. Undo for the last 3 cards. After 10 cards show a summary sheet (meals picked per day/slot, total, protein total). After 20 cards without a right swipe, show "Top 5 picks" instead.
4. Plan mode: a 7-day × 2-slot mini calendar at the top filling as you swipe; deadline banner "Picks close Wed 8 PM". Save via POST /api/plan-week/picks; optimistic UI with rollback on error.
5. Order mode: warn when the cart reaches the 5th restaurant ("multi-restaurant limit"); extra picks go to saved list.
6. Record left swipes (dishId) to POST /api/plan-week/picks with `signal: 'skip'` (Arpita stores for recommendations) — fire-and-forget.
7. Tests: reducer for stack/undo/limits (pure function, unit-tested), plan slot assignment, 5-restaurant warning.

ACCEPTANCE: PRD T2 passes; 60 fps feel on a mid-range phone; respects reduced motion (buttons only, no fling).

DECISIONS: log gesture mapping changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.5 · Protein-per-₹ list with diet filters
- Branch: `feat/aayush-ui`
- Depends on: P1.1
- On hold until: Arpita's `/api/dishes/ranked` (Tuesday) — rank client-side from fixtures until then
- Unblocks: nothing

```text
You are a senior frontend engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F4, 9) and DECISIONS.md. You own src/app/(student)/protein/**, src/components/protein/**.

Build `/protein`:
1. Header explaining the score in one line: "Grams of protein per ₹10, on the final price after offers".
2. Filters: diet chips (veg, Jain, egg, non-veg, vegan; persona diet preselected), max price slider (₹80–₹400), Meals/Snacks segmented control (meals need ≥ 300 kcal), distance ≤ 3 km toggle. Filters sync to the URL query.
3. List rows: rank number, dish, restaurant, score (big, green), protein g, kcal, final price (struck original if discounted), diet chip, "Add" button (adds to cart via /api/swiggy/cart). Tap → bottom sheet with nutrition source ("restaurant label" or "estimate"), and "Report wrong label".
4. Footer: "X dishes hidden: no nutrition data / diet tag not confirmed" (from API `excluded` counts), never silently dropping.
5. Relaxation message from API when fewer than 5 results ("Relaxed budget to ₹180").
6. Tests: filter → query mapping; score formatting; excluded count rendering.

ACCEPTANCE: PRD T3 passes; Jain filter never shows a dish without a confirmed jain tag.

DECISIONS: log any filter changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.6 · Reel to Order screens
- Status: built by Pruthvi on 17 Dec on `feat/pruthvi-ai-mcp` (D-027). Aayush: skip this step
- Branch: `feat/aayush-ui`
- Depends on: P1.1
- On hold until: Pruthvi's `/api/ai/reel` (Tuesday) — use `fixtures/ai/reel/cases.json` responses until then
- Unblocks: Reel demo scene

```text
You are a senior frontend engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F6, F9, 8.2) and DECISIONS.md. You own src/app/(student)/reel/**, src/components/reel/**.

Build `/reel`:
1. Entry: big drop zone "Drop a reel screenshot" (file input, drag-drop, paste from clipboard), plus "or paste a reel link + caption". Three demo thumbnails from `public/demo-reels/` for one-tap demo.
2. Analysing state: the screenshot shrinks into a card with a shimmer and steps ("Reading caption… Finding the dish… Checking places near you").
3. Result by outcome (ReelMatch.outcome):
   - same_restaurant: dish card with restaurant, price, ETA, "Add to cart".
   - nearby_match: "Not deliverable here — here's the same dish nearby" + 3 options sorted by price, and a "Saved to your Eatlist for <city>" toast.
   - dineout: restaurant card with next 3 slots, "Book with friends" → /squad/new?restaurant=…
   - recipe: Instamart cart preview with ingredients and total, "Order ingredients".
   - unsure: "Which one is it?" with 3 chips → re-query with the chosen guess.
   - no_food: friendly message + normal search box.
   Diet override note when the API swapped to a veg/Jain version.
4. Privacy line under the drop zone: "We don't keep your screenshot."
5. Tests: renders each outcome from fixtures; file type/size validation (≤ 5 MB, jpg/png/webp).

ACCEPTANCE: PRD T13/T14 visually clear; whole flow ≤ 3 taps to an orderable result.

DECISIONS: log copy/flow changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P1.7 · Food Wrapped, milestones and polish pass
- Status: points 1, 3 and 4 (the `/wrapped` page) built by Pruthvi on 18 Dec (D-041). Still open for Aayush: milestones on `/me` and the polish pass
- Branch: `feat/aayush-ui`
- Depends on: P1.2
- On hold until: Arpita's `/api/wrapped` and `/api/milestones` (Wednesday) — mock until then
- Unblocks: closing scene of the video

```text
You are a senior frontend engineer (L4, 10+ years) with motion-design skills, on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F5) and DECISIONS.md. You own src/app/(student)/wrapped/**, src/components/wrapped/**, plus a final polish pass on your own pages.

1. `/wrapped?month=YYYY-MM`: story-style full-screen slides (tap/swipe to advance, progress bars on top like stories): top dish, meals via Pass, protein total, ₹ saved vs ordering solo, skip credit earned and used, campus rank, next milestone. Data from GET /api/wrapped. If the user has 0–1 orders, show "Campus Wrapped" (aggregate) instead.
2. Milestones on `/me`: ProgressRing cards ("15th biryani this year: 15% off", "7-day streak surprise").
3. Share card: last slide renders a 1080×1920 card via canvas (no external libs) with "Save image" (PNG download) and "Copy image" (Clipboard API, hidden where unsupported). Spend and calories hidden by default with toggles.
4. Tone: positive only; never shame late-night or junk orders.
5. POLISH PASS on all your pages: consistent spacing, skeletons, empty states with friendly copy, haptic-like micro-animations on primary actions, dark mode check, 360px check, focus order, alt text, data-testid coverage.
6. Tests: slide navigation, empty-month fallback, privacy toggles.

ACCEPTANCE: Wrapped feels like a delightful 15-second closing moment for the video.

DECISIONS: log anything changed. Summarise with a checklist of polished screens.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

---

## Shreyas · Domain 2 · Ordering and campus logistics

### P2.1 · Checkout orchestration and order tracking
- Branch: `feat/shreyas-ordering`
- Depends on: P3.0, P3.1
- On hold until: Pruthvi's mock gateway (Sunday evening) — import `fixtures/swiggy/*.json` directly until then; Aayush's components (plain Tailwind until Monday)
- Unblocks: Pruthvi P3.4 confirm, Arpita's Pass orders, the core funnel

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F17, 8.1, 8.4, 9) and DECISIONS.md first. You own src/lib/logistics/checkout/**, src/app/api/checkout/**, src/app/(student)/checkout/**, src/app/(student)/orders/**, src/components/ordering/**. Call Swiggy only through `/api/swiggy/*` (client) or `getGateway()` (server); never MCP directly.

1. `POST /api/checkout` (contract CheckoutRequest: { deliverTo: 'drop_point'|'address', dropPointId?, windowId?, poolId?, paymentMethodId, confirmToken, walletPaise? }): validate cart via gateway getCart, verify confirmToken, apply wallet credit by calling Arpita's `POST /api/wallet/redeem` (until it exists, accept walletPaise=0 only), place order via gateway, and if deliverTo is a drop-point create a `shelf_bags` row with a 4-digit OTP (via logistics/shelf service from P2.2; until then an in-memory store). Idempotency: same confirmToken twice → return the first result, never place twice.
2. `/checkout` page: cart items grouped by restaurant, quantity steppers, coupon row (list + apply), wallet toggle ("Use ₹X credit, max 50%"), delivery choice (drop-point shelf by default for hostel personas, with ETA and "saves rider time" note), bill breakdown (item total, delivery, platform fee, taxes, discounts, credit, final) all from gateway cart + wallet response, payment option list, and an explicit "Place order" button. Demo-order banner when isDemo.
3. `/orders/[id]`: tracking with Stepper (Placed → Preparing → Picked up → Arriving/On shelf → Delivered/Collected) polling `/api/swiggy/orders/:id/track` every 10 s (stop when terminal), ETA, rider name (if available), and for drop-point orders a big OTPDisplay and shelf location. Error state with retry; offline banner.
4. Tests: idempotent checkout, wallet cap respected, bill math in paise (sum of lines equals final), tracking poll stops at terminal state.

ACCEPTANCE: PRD T12 and the order part of 12.2 pass in mock mode.

DECISIONS: log contract changes (CheckoutRequest lives in src/contracts/logistics.ts). Summarise the endpoint contract for Pruthvi and Arpita.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P2.2 · Drop-point shelf with OTP collection
- Branch: `feat/shreyas-ordering`
- Depends on: P2.1
- On hold until: Arpita's schema (Sunday) — in-memory store behind the same functions until then
- Unblocks: Pass delivery scene, rider runs

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F18, 7 drop_points/shelf_bags, 8.4, 9) and DECISIONS.md. You own src/lib/logistics/shelf/**, src/app/api/drop-points/**, src/app/(student)/drop/**.

1. Service `shelf.ts`: placeBag(orderRef, userId, dropPointId) → bag with 4-digit OTP (crypto random, unique per drop-point per day); collect(dropPointId, otp, userId) → collected | wrong_otp (max 5 attempts then lock 2 min) | expired (> 45 min after placed; status expired, "contact ops") | not_yours; listShelf(dropPointId).
2. Endpoints from PRD 8.4: GET /api/drop-points/:id, GET /api/drop-points/:id/shelf, POST /api/drop-points/:id/collect.
3. `/drop/[id]` student view: map-like illustration of the drop-point (CSS, no map library) with shelf/locker grid showing the student's bag highlighted, OTP, "held until 1:45 PM" countdown, and a "Collected" confirmation animation. Staff view (persona ops): grid of all bags with status colours and an "Enter OTP" pad for handover.
4. Locker variant: if drop point kind = locker, show compartment number; the staff pad becomes "Open compartment".
5. Tests: OTP uniqueness, attempt lock, expiry at 45 min with fake timers, not_yours.

ACCEPTANCE: PRD T17 passes. DECISIONS: log rule changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P2.3 · Drop Windows and rider slot-run simulator
- Branch: `feat/shreyas-ordering`
- Depends on: P2.1, P2.2
- On hold until: Arpita's economics constants file (use PRD 9 numbers inline until Tuesday, then import)
- Unblocks: the "₹90 order becomes profitable" scene

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F19, F20, 8.4, 9 Drop Windows) and DECISIONS.md. You own src/lib/logistics/windows/**, src/lib/logistics/riders/**, src/app/api/windows/**, src/app/api/rider-runs/**, src/app/(student)/windows/**, src/app/ops/runs/**.

1. Windows service: generate today's windows per drop point (1 PM cutoff 12:15, 5 PM cutoff 4:15, 11 PM cutoff 10:15 only when `examMode` flag is on). joinWindow(windowId, cartSnapshot) rejects after cutoff with `{ code: 'CUTOFF_PASSED', nextWindowId }`; enforce per-restaurant cap per window. closeWindow(windowId): if orders < min (8) → status cancelled, each order converted to normal delivery with fee waived (flag on the order); else status closed, build one consolidated ticket per restaurant (list of items × qty, sorted), create one rider run.
2. Rider runs: offered → accepted → pickup (per restaurant, max 5 min wait each; a restaurant not ready → its orders split to a separate normal delivery) → enroute → dropped (all bags placed on shelf via P2.2 placeBag). Guaranteed pay ₹150 per run; compute ₹/hour from simulated durations. Late > 20 min → auto credit event for each order (call Arpita's wallet endpoint; stub until available). `POST /api/rider-runs/:id/advance` moves one state (demo button); also `?auto=1` simulates the whole run over 20 seconds.
3. `/windows` student page: today's windows as cards with countdown to cutoff, orders joined vs minimum (progress bar to 8), fee "₹5 instead of ₹17.58", and "Order into this window" → /checkout?windowId.
4. `/ops/runs`: live board of runs with state, bags count, rider pay, ₹/hour, and a "Close window now" button per open window (calls close) for the demo.
5. Show per-order economics on each closed window card by calling `GET /api/economics?scenario=window&orders=N` (Arpita) — stub with PRD numbers until available.
6. Tests: cutoff rejection, under-minimum cancel path, consolidated ticket grouping, run state machine (illegal transitions rejected), late credit trigger.

ACCEPTANCE: PRD T15, T16 pass; ops board shows a 12-bag run moving to "dropped" with ₹/hour.

DECISIONS: log timing/rule changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P2.4 · Hostel Pool (open group orders)
- Branch: `feat/shreyas-ordering`
- Depends on: P2.1
- On hold until: Arpita's seeded users/hostels (Sunday) — in-memory until then
- Unblocks: Pool scene

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F21, 8.4, 9 Hostel Pool rules) and DECISIONS.md. You own src/lib/logistics/pools/**, src/app/api/pools/**, src/app/(student)/pool/**.

1. Service: openPool(hostId, restaurantId) → 15-min timer, scope = host's hostel/drop-point; rate limit 3 pools/hour/user (429 with retryAfter). join(poolId, items, payment) → member must be in the same hostel/drop-point and Student-Rewards verified to count toward tiers; payment captured upfront (simulated; a configurable failure flag to demo failure → member's items dropped, pool continues). leave(poolId) → host leaves: host role passes to the earliest member; if none, cancel. close(poolId) on timer end: if only host → status `solo_offer` (host chooses solo at normal fee or free cancel); else lock, build one cart via gateway (items tagged per member alias for separate labelled bags), place one order, split delivery fee equally, apply tier discount (₹500 → 5%, ₹1,000 → 10%, funded per PRD; make values constants), create one shelf bag per member.
2. Privacy: members see aliases ("Riya R., Block B") only; never phone numbers or room numbers.
3. `/pool` page: "Pools near you" list (avatar stacks, restaurant, timer, current total, next tier progress), "Start a pool" flow (pick restaurant → items → start). `/pool/[id]`: live view polling every 3 s, member list, my items, tier progress bar, savings per person, timer turning pink under 2 min, leave/host controls. Mute alerts toggle.
4. Tests: solo path, payment failure path, host handover, tier calculation at boundaries (₹499/₹500/₹999/₹1,000), rate limit, cross-hostel join rejected.

ACCEPTANCE: PRD T18, T19 pass; savings per person displayed matches the economics API.

DECISIONS: log tier values and any rule change. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P2.5 · Squad Table (Dineout group booking + bill split)
- Branch: `feat/shreyas-ordering`
- Depends on: P2.1
- On hold until: Pruthvi's Dineout endpoints (mock Sunday, live Wednesday); Arpita's wallet redeem for credit-to-Dineout (Tuesday)
- Unblocks: Squad scene, credit→Dineout bridge

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F22, 8.1 dineout, 8.4 squads, 9 Squad Table rules) and DECISIONS.md. You own src/lib/logistics/squads/**, src/app/api/squads/**, src/app/(student)/squad/**.

1. Service: create(hostId, dineoutRestaurantId, slotAt, occasion) → forming; join(squadId, userId) → recompute tier (only verified students count); book(squadId) → requires a live slot from `/api/swiggy/dineout/restaurants/:id/slots`, collects ₹100 deposit per head (simulated), calls `/api/swiggy/dineout/book`; arrive(squadId, userIds[]) → headcount confirmed, tier recalculated on actual arrivals; bill(squadId, billPaise, lines[]) → discount applied to food and soft-drink lines only (flag `alcohol` lines excluded), deposits deducted; split equal or by item; payShare(squadId, userId, { walletPaise? }) → wallet credit allowed via Arpita's redeem with target 'dineout' (boost when guests ≥ 3); unpaid members listed, host can cover with a payment request record.
2. Tier table constants: 4–5: 10% (15% weekdays 3–6 PM), 6–9: 15% (20%), 10+: 20% (25%).
3. Pages: `/squad/new?restaurant=` (pick restaurant from Dineout search, date/slot, occasion chips: post-exam, birthday, society), share link copy; `/squad/[id]`: members joined, tier ladder showing "2 more friends → 20% off", deposit status, "We've arrived" check-in, bill screen with split mode toggle, per-person share cards with pay buttons, pending list.
4. Edge cases: restaurant cancels → credit + 3 alternatives; late cancel by squad → deposits kept; city without Dineout → offer group delivery with split.
5. Tests: tier recalculation on no-shows (PRD T20), alcohol exclusion, deposit math, wallet cap, off-peak detection.

ACCEPTANCE: PRD T20 passes; a 6-person squad flows from forming to settled in mock mode.

DECISIONS: log rule changes. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P2.6 · Club & Fest bulk orders (P2, only after P0/P1 are green)
- Branch: `feat/shreyas-ordering`
- Depends on: P2.1
- On hold until: P0 and P1 green on `test`
- Unblocks: slide 5 expansion screenshot

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F23) and DECISIONS.md. You own src/lib/logistics/clubs/**, src/app/api/clubs/**, src/app/(student)/clubs/**.

Build a lean version: club with budget and treasurer; a member raises a bulk order (headcount, diet counts veg/Jain/non-veg, event time, venue, items from gateway menu); treasurer approves or rejects with a note; over-budget orders are blocked until budget is raised; headcount editable until 24 h before; on approval, place via /api/checkout with a "scheduled XL" flag (simulated, delivery 30 min before event); invoice export as CSV per event with club or college name (GSTIN optional field). Pages: /clubs (my clubs, budget used), /clubs/[id]/new, /clubs/[id]/orders (approval queue for treasurer persona). Tests: budget block, approval state machine, CSV totals.

ACCEPTANCE: one approved fest order and its CSV export work in mock mode. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

---

## Arpita · Domain 4 · Hostel Pass engine, data and the profit story

### P4.1 · Database schema, seed and synthetic data
- Branch: `feat/arpita-engine`
- Depends on: P3.0
- On hold until: nothing
- Unblocks: everyone's persistence

```text
You are a senior backend/data engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (section 7 data model, 3 personas, 9 rules) and DECISIONS.md (D-005, D-008). You own supabase/**, src/lib/db/**, scripts/generate-synthetic.ts, tests for these.

1. `supabase/migrations/0001_init.sql`: every table in PRD 7 with primary keys (uuid default gen_random_uuid()), foreign keys, enums as Postgres enums or CHECK constraints, NOT NULLs, money as bigint paise, timestamptz, sensible indexes (user_id, status, drop_point_id, window_id, created_at). For the prototype, RLS disabled and all writes go through server routes with the service-role key (log this in DECISIONS.md as a prototype-only choice).
2. `src/lib/db/client.ts`: server-only Supabase client (service role, never imported in client components — add a runtime guard), plus typed helpers per table in `src/lib/db/repos/*.ts` returning contract types. Add `src/lib/db/memory.ts`: an in-memory implementation of the same repo interfaces, chosen when `DB_MODE=memory`, so teammates and tests work without Supabase.
3. `scripts/generate-synthetic.ts` (seeded RNG so output is identical every run): 500 students at TSEC with shares taken from `scripts/survey-shares.json` (create it with placeholder shares now; we will paste real survey results on 16 Dec), 6 hostels/PGs with drop points (one locker, five shelves), 5 personas from PRD 3 with stable ids, 15 kitchens in mixed onboarding states, 60 kitchen dishes with nutrition (mark nutrition_source), plans (Basic ₹99/meal, Protein ₹129/meal — placeholders, pass fee ₹99), 30 days of subscription history for ~150 subscribers with realistic skips (~12%), late skips, delivered/missed, wallet ledger entries, 40 historical windows and rider runs, 25 pools, 10 squads, milestones. Output `supabase/seed.sql` and `fixtures/synthetic/*.json`. Every generated row has `is_synthetic=true` where the table allows.
4. npm scripts: `db:reset` (apply migrations + seed to the Supabase project from env), `synth`.
5. Tests: generator determinism (same seed → same hash), shares match `survey-shares.json` within ±2%, referential integrity in memory mode.

ACCEPTANCE: fresh Supabase project → `npm run db:reset` works; `DB_MODE=memory` works for everyone else.

DECISIONS: log schema deviations. Post the repo interface list in team chat.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.2 · Personas, plans, subscriptions and weekly plan
- Branch: `feat/arpita-engine`
- Depends on: P4.1
- On hold until: Aayush's components for the /plan screen (plain Tailwind until Monday)
- Unblocks: Aayush home/swipe, Pruthvi concierge persona diet

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F11, 8.3, 9 Hostel Pass rules) and DECISIONS.md. You own src/lib/engine/plans/**, src/app/api/me/**, src/app/api/demo/**, src/app/api/plans/**, src/app/api/subscriptions/**, src/app/api/plan-week/**, src/app/(student)/plan/**.

1. APIs from PRD 8.3: /api/me (GET/PATCH), /api/demo/personas, /api/plans, /api/subscriptions (POST, GET me, PATCH pause/resume/cancel with pro-rata refund as credit), /api/plan-week (GET), /api/plan-week/picks (POST, also accepts `signal: 'skip'` events from the swipe deck and stores them).
2. Rules: subscription creates plan_meals for remaining weekdays (lunch+dinner or dinner-only); picks close Wednesday 8 PM IST for next week (after that 409 PICKS_CLOSED with next deadline); unpicked slots auto-filled with the kitchen's default rotation respecting diet; paused days carry forward; price locked for the paid month.
3. Batch preview: `GET /api/plan-week?week=…` also returns per drop-point per slot booked counts and `belowMinimum` flags (min 8) so the UI and ops can show merges.
4. `/plan` page: tier cards (Basic vs Protein) with price per meal, monthly total, "No platform fee on Pass meals" and "Skip anytime — credit back"; subscribe flow with BottomSheet confirm; when subscribed: week view (7 days × slots) with dish, kitchen, status chips, Skip buttons (calls P4.3 endpoint), "Swipe to pick" CTA → /swipe?mode=plan, pause/cancel controls.
5. Tests: picks deadline in IST, auto-fill respects Jain/veg, pause carry-forward, pro-rata cancel credit.

ACCEPTANCE: PRD T4 passes. DECISIONS: log rule changes. Summarise endpoints for the team.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.3 · Skip → credit, wallet ledger and redemption
- Branch: `feat/arpita-engine`
- Depends on: P4.2
- On hold until: nothing
- Unblocks: Shreyas checkout credit, Squad credit→Dineout

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F11, F12, 8.3, 9 Skip and Credit rules) and DECISIONS.md. You own src/lib/engine/wallet/**, src/app/api/meals/**, src/app/api/wallet/**, src/app/(student)/wallet/**.

1. `POST /api/meals/:id/skip`: ≥ 12 h before slot start → credit 100% of meal price (kind skip_credit); < 12 h → 50% (late_skip_credit); after slot start → 409. Decrement the kitchen's booked count (via plan-week aggregates). 5th skip in a calendar week → response includes `suggestSmallerPlan: true`. Credit expires 60 days after creation.
2. Wallet ledger as append-only rows; balance = sum of non-expired credits minus redemptions (FIFO consumption of oldest credits first). `GET /api/wallet` → { balancePaise, expiringSoon: { amountPaise, on } , nonCashable: true }, `GET /api/wallet/ledger`.
3. `POST /api/wallet/redeem` { target: 'food'|'dineout', orderAmountPaise, guests?, idempotencyKey } → max 50% of order; Dineout with guests ≥ 3 → +20% boost line (kind boost) funded split 50/50 Swiggy/restaurant (record both shares in metadata); idempotent by key; returns applied, boost, remaining balance.
4. Expiry job function `expireCredits(now)` (called lazily on wallet reads) writes expire rows.
5. `/wallet` page: big balance (green), "non-cashable, use on any order or Dineout with friends", expiring-soon banner, ledger list with icons per kind, "Use on Dineout with 3+ friends: worth ₹X" nudge when balance ≥ ₹300 (→ /squad/new).
6. Tests: PRD T5–T8, FIFO consumption, idempotency, expiry boundary, boost only with ≥ 3 guests.

ACCEPTANCE: T5–T8 pass. DECISIONS: log rule changes. Summarise the redeem contract for Shreyas.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.4 · Protein-per-₹ ranking, Wrapped and milestones APIs
- Branch: `feat/arpita-engine`
- Depends on: P4.1; P3.1 for Swiggy dishes
- On hold until: nothing
- Unblocks: Aayush P1.3, P1.4, P1.5, P1.7

```text
You are a senior backend engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F4, F5, 8.3) and DECISIONS.md. You own src/lib/engine/ranking/**, src/lib/engine/wrapped/**, src/app/api/dishes/**, src/app/api/wrapped/**, src/app/api/milestones/**.

1. `GET /api/dishes/ranked?diet&maxPrice&meal&limit`: merge kitchen dishes (DB) with Swiggy menu-search results near campus (gateway). Score = protein_g / (final_price_paise / 1000) → grams per ₹10, rounded to 1 decimal. Exclusions with reason counts: no nutrition data, diet tag not confirmed (Jain needs explicit tag; never infer from name), below 300 kcal when meal=true (moved to snacks), over maxPrice. If fewer than 5 results, relax maxPrice in ₹20 steps up to +₹60, then distance; return `relaxed: { field, from, to }`. Cache Swiggy-side results 10 min.
2. `GET /api/wrapped?month`: from orders (gateway listOrders for live/mock) + plan_meals + wallet: top dish, meals via Pass, protein total, ₹ saved vs solo (use economics constants: platform fee + delivery avoided), credit earned/used, campus rank (percentile among synthetic students), next milestone; `campusFallback: true` when user has < 2 orders, returning aggregate stats instead.
3. `GET /api/milestones`: counts only orders ≥ ₹149; milestones: "15th biryani this year → 15% off next biryani", "7-day streak → surprise", "10 Pass meals → free dessert"; progress, target, unlocked_at.
4. Tests: score formula, Jain exclusion, relaxation path, wrapped fallback, milestone ₹149 floor.

ACCEPTANCE: PRD T3 passes via API. DECISIONS: log scoring changes. Summarise response shapes for Aayush.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.5 · Unit economics engine and panel (the profit story)
- Branch: `feat/arpita-engine`
- Depends on: P4.1
- On hold until: nothing
- Unblocks: Shreyas window economics, video's business scene

```text
You are a senior engineer (L4, 10+ years) with strong product-finance sense, on the hackathon PROTOTYPE "Swiggy Campus". Swiggy's goal is maximum profit; this panel is our proof. Read PRD.md (F13, 9 unit economics constants, 14 metrics) and the research doc numbers it references, plus DECISIONS.md. You own src/lib/engine/economics/**, src/app/api/economics/**, src/app/ops/economics/**.

1. `constants.ts`: commission 20%, platform fee ex-GST 1490 paise (incl. GST 1758), single delivery cost 3800, batch run cost = 2 × single, payment 2%, Pass fee 9900, window fee 500, pool tier discount values (import from Shreyas's constants if present, else define and log), every value with a `source` string ("assumption" or a citation label). One place, imported everywhere.
2. `compute.ts` pure functions: `perOrder({ scenario: 'solo'|'pass'|'window'|'pool', foodPaise, batchSize?, membersInPool? })` returning line items (commission, platform/window/pass fee share, rider cost, payment cost, discounts) and contribution; `monthly({ subscribers, mealsPerSubscriber, windowsPerDay, ordersPerWindow, poolsPerDay })` for the pilot P&L.
3. `GET /api/economics?scenario&foodPaise&batchSize` and `GET /api/economics/pilot?...`.
4. `/ops/economics` page (desktop width): headline "A ₹110 meal loses ₹3.3 alone and earns ₹16 in a batch"; side-by-side waterfall bars per scenario (solo vs Pass batch vs Drop Window vs Pool) built with plain HTML/CSS bars (no chart lib needed); sliders for meal price, batch size, commission, rider cost that recompute live; pilot P&L table for 10 campuses; every number labelled "assumption" or sourced. Export current scenario as JSON for the deck.
5. Tests: PRD T21 exact values (₹110 solo −₹3.3, Pass +₹16.0, ₹90 window of 15 +₹16.1), rounding in paise, monotonicity (bigger batch never lowers contribution).

ACCEPTANCE: T21 passes; page readable in a screen recording at 1080p.

DECISIONS: log any constant change with its reason. Summarise the three headline numbers.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.6 · Ops dashboard, kitchens and admin campus report
- Branch: `feat/arpita-engine`
- Depends on: P4.2, P4.3; Shreyas P2.3 data for runs
- On hold until: Shreyas's runs/windows (Wednesday) — read synthetic history until then
- Unblocks: ops scene

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". Read PRD.md (F14, F15, F16, 8.3) and DECISIONS.md. You own src/lib/engine/ops/**, src/app/api/ops/**, src/app/api/kitchens/**, src/app/api/admin/**, src/app/ops/page.tsx, src/app/ops/kitchens/**, src/app/admin/**.

1. `GET /api/ops/dashboard`: today's batches by drop-point and slot (booked, below minimum, merged), on-time drop % (last 7 days), skip rate, active subscribers, credit redeemed within 30 days %, contribution per meal (from economics), pools today, windows today. `/ops` page: StatTiles row, batches table, alerts list (below-minimum slots, kitchens near cap, late runs), links to /ops/economics, /ops/runs, /ops/kitchens, /evals.
2. Kitchens (P2 but cheap): list with status pipeline applied → audit → trial → live → paused; detail with FSSAI number, licence tier, daily cap, trial rating; transitions with rules (no licence → cannot leave applied; trial rating < 4.0 → cannot go live; 3 safety complaints in 7 days → paused). PATCH endpoint enforces the state machine.
3. `/admin` campus report (persona admin): deliveries per day, peak hours, incidents, drop-point usage — counts only, never names; a line "Individual data requires student consent".
4. Tests: kitchen state machine, dashboard aggregates on synthetic data, admin report contains no personal fields.

ACCEPTANCE: /ops is a credible "city lead" screen for 10 seconds of the video.

DECISIONS: log anything changed. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```

### P4.7 · Skip-the-Line swap (only if the survey picks it on 16 Dec)
- Branch: `feat/arpita-engine` (with Shreyas for pickup screens)
- Depends on: P4.1
- On hold until: survey decision (D-007)
- Unblocks: alternative hero

```text
You are a senior full-stack engineer (L4, 10+ years) on the hackathon PROTOTYPE "Swiggy Campus". The survey shows most students commute, so Skip-the-Line (F24) becomes P0. Read PRD.md (F24, idea 1 in the research doc) and DECISIONS.md; add a DECISIONS.md entry superseding D-007.

Build canteen pre-order with pickup slots: canteen entity with menu (seed from synthetic data), 10-minute slots with capacity caps, order + pay (simulated), canteen ticket view ordered by slot, pickup shelf using Shreyas's shelf service with OTP, sold-out after payment → instant refund + swap offer, late pickup hold 15 minutes, canteen offline → WhatsApp-style fallback message preview. Pages: /canteen (menu, slot picker), /canteen/orders/[id], /ops/canteen (ticket board). Reuse Pass components wherever possible. Tests: slot capacity, sold-out refund, late hold.

ACCEPTANCE: a student pre-orders for the 1:10 PM slot and collects with OTP in mock mode. Summarise.

GIT RULE (strict, no exceptions): you are an assistant, not an author. Never run git commit, git push, git merge, git rebase, git tag or git checkout -b, never create or switch branches, and never add yourself (Claude, Codex, Gemini, Antigravity, Copilot or any AI) as author, co-author or a Co-Authored-By trailer. Do not stage files. When you finish, list the files you changed and suggest a commit message; the human reviews, commits and pushes to their own branch, then raises a pull request into `test`. MERGE RULE (strict): only Pruthvi merges. Team members push to their own feature branch and raise a pull request into `test`; they never merge any PR themselves, never merge into `test` or `main`, and never push directly to `test` or `main`. Pruthvi reviews and merges every PR, including `test` → `main`.
```
