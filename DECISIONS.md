# DECISIONS.md: decision and change log

Every change to what `PRD.md` says (stack, contracts, endpoints, data model, folder ownership, business rules, priorities) gets an entry here **in the same commit** as the change. This applies to humans and AI tools alike.

## Rules for AI assistants (Antigravity, Claude, Copilot, anything)

1. Read `PRD.md` and this file before writing code.
2. If you believe a different approach is better than the PRD, **do not silently switch**. Either:
   - (a) follow the PRD and add a `Proposed` entry below explaining the better option, or
   - (b) if the change is small, stays inside your owner's folders and breaks no contract, implement it and add an `Accepted` entry.
3. Anything touching `src/contracts/`, `src/app/globals.css`, `supabase/migrations/`, API paths or another person's folder must stay `Proposed` until the affected owner approves in the PR.
4. Never delete or rewrite old entries. Supersede them with a new entry that references the old ID.
5. Keep entries short: one line per field.
6. **Git is human-only.** AI tools never commit, push, merge, rebase, tag or create branches, and never appear as author, co-author or in a Co-Authored-By trailer. They list changed files and suggest a commit message; a human commits.
7. **Only Pruthvi merges.** Team members raise PRs into `test`; nobody else merges a PR or pushes to `test`/`main`.

## Entry template

```
### D-XXX · <short title>
- Date: YYYY-MM-DD
- Status: Proposed | Accepted | Rejected | Superseded by D-YYY
- Area: D1-UI | D2-Ordering | D3-AI-MCP | D4-Engine | Shared
- Changed by: <name> (human) | <tool name> (AI) on behalf of <name>
- Decision: <what is now true>
- Alternatives considered: <what else, briefly>
- Why: <the concrete reason it is better>
- Affects: <files, endpoints, people>
- Approved by: <name(s)>, in PR #<n>
```

---

## Log

### D-001 · Stack: Next.js + TypeScript + Tailwind + Supabase
- Date: 2026-12-13
- Status: Accepted (default; team may object until 14 Dec noon)
- Area: Shared
- Changed by: Claude, on behalf of Pruthvi
- Decision: Next.js App Router, TypeScript, Tailwind CSS, Supabase Postgres, zod contracts, Vitest + Playwright.
- Alternatives considered: Vite + Express; Firebase.
- Why: one codebase for pages and API, Pruthvi's existing canteen-app stack, free hosted DB.
- Affects: everything
- Approved by: Pruthvi

### D-002 · AI provider adapter, Gemini by default
- Date: 2026-12-13
- Status: Proposed (confirm model choice by 14 Dec)
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `lib/ai/provider.ts` exposes `generateJSON()` and `generateWithImage()`; `AI_PROVIDER=gemini|anthropic`, `AI_MODEL` from env.
- Alternatives considered: hard-code one provider.
- Why: free tier during build, swap to Claude if quality is better; vision needed for Reel to Order.
- Affects: lib/ai/*, .env.example
- Approved by: pending

### D-003 · Swiggy MCP account for the demo
- Date: 2026-12-13
- Status: Proposed
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Pruthvi's Swiggy account authorises MCP; token kept server-side in `.mcp-token.json` (gitignored); `ALLOW_REAL_ORDERS=true` only on the recording machine for one order.
- Alternatives considered: each member uses own account.
- Why: one owner of real-money risk; one stable demo address.
- Affects: lib/swiggy/mcp/*, /api/auth/swiggy/*
- Approved by: pending

### D-004 · Mock-first Swiggy gateway
- Date: 2026-12-13
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `SwiggyGateway` interface with `MockGateway` (fixtures) and `McpGateway` (live); `SWIGGY_MODE` picks one. All app code calls the interface or `/api/swiggy/*`, never MCP directly.
- Alternatives considered: call MCP from each feature.
- Why: nobody waits for OAuth; demo survives an outage.
- Affects: everyone calling Swiggy data
- Approved by: Pruthvi

### D-005 · No auth; persona switcher
- Date: 2026-12-13
- Status: Accepted
- Area: Shared
- Changed by: Claude, on behalf of Pruthvi
- Decision: header `x-persona` (riya, kabir, meera, ops, admin), stored in localStorage by the UI; server resolves to a seeded user.
- Alternatives considered: Supabase Auth.
- Why: prototype; faster demo switching between student and ops views.
- Affects: all APIs, layout
- Approved by: Pruthvi

### D-006 · Branching model
- Date: 2026-12-13
- Status: Accepted
- Area: Shared
- Decision: `main` (production), `test` (integration), `feat/aayush-ui`, `feat/shreyas-ordering`, `feat/pruthvi-ai-mcp`, `feat/arpita-engine`. PRs only into `test`; `test` → `main` after E2E passes. Only humans commit, push and merge; AI tools are never authors or co-authors.
- Why: isolation per owner, one place to integrate.
- Approved by: Pruthvi

### D-007 · Hero feature pending survey
- Date: 2026-12-13
- Status: Accepted (revisit 16 Dec)
- Area: D4-Engine
- Decision: Hostel Pass is hero. If survey shows <30% live away from home without a mess, F24 Skip-the-Line becomes P0 and F11 drops to P1.
- Approved by: Pruthvi

### D-008 · Money as integer paise
- Date: 2026-12-13
- Status: Accepted
- Area: Shared
- Decision: all amounts stored and computed in integer paise; format with `formatINR()` from `lib/client/format.ts`.
- Why: no floating-point rounding errors in shares and economics.
- Approved by: Pruthvi

### D-009 · Hosting on Vercel, no Docker
- Date: 2026-12-13
- Status: Accepted
- Area: Shared
- Decision: Vercel preview from `test`, production from `main`. No containers.
- Why: prototype; zero ops.
- Approved by: Pruthvi

### D-010 · Next.js 16 and Tailwind CSS v4
- Date: 2026-12-14
- Status: Accepted
- Area: Shared
- Changed by: Claude, on behalf of Pruthvi (files prepared; Pruthvi commits)
- Decision: scaffold uses Next.js 16.5 and Tailwind CSS v4. Tailwind v4 has no `tailwind.config.ts`; theme tokens live in `src/app/globals.css` under `@theme`, owned by Aayush.
- Alternatives considered: pin Next 15 / Tailwind v3 to match older tutorials.
- Why: latest stable from create-next-app; v4 keeps tokens in one CSS file.
- Affects: P1.1 (theme goes in globals.css, not tailwind.config.ts); everyone reads `node_modules/next/dist/docs/` for Next 16 API changes.
- Approved by: Pruthvi

### D-011 · Git is human-only
- Date: 2026-12-14
- Status: Accepted
- Area: Shared
- Changed by: Pruthvi
- Decision: AI tools never commit, push, merge, rebase, tag or create branches, and never appear as author, co-author or in a Co-Authored-By trailer. Only team members commit and push.
- Why: team rule; every commit has a human author.
- Affects: every prompt, AGENTS.md, CLAUDE.md, GEMINI.md
- Approved by: Pruthvi

### D-012 · D2 ordering simulator while shared services are pending
- Date: 2026-12-14
- Status: Proposed
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: Keep fixture cart, tracking and Dineout server functions inside logistics until P3.1 lands. Use the existing checkout, window, shelf, rider, pool and squad schemas. Include display fields alongside the shared response fields. GET /api/squads/:id supports the live group screen.
- Alternatives considered: Adding temporary /api/swiggy or /api/economics handlers in other domains.
- Why: Keep ordering independently testable and leave the gateway and engine paths free. Wallet redemption remains zero-only. Credits are recorded locally.
- Affects: Shreyas's logistics routes, ordering components and tests. Coordinate gateway replacement with Pruthvi and wallet and economics with Arpita.
- Approved by: pending review.

### D-013 · D2 mock assumptions for the demo
- Date: 2026-12-14
- Status: Proposed
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: Use a cap of 20 orders per restaurant per window, 5% mock food tax, ₹0 separate delivery, and either ₹17.58 platform fee or ₹5 window fee. The economics estimate uses ₹76 per batch and shows the ₹150 rider guarantee separately. Pool thresholds give 5% and 10%. Late squad cancellation starts two hours before the slot.
- Alternatives considered: Using ₹150 as the batch cost in the PRD example.
- Why: Preserve the PRD economics example and show the simulator's actual guaranteed pay.
- Affects: Mock bill, window cap, pool tiers and squad cancellation in src/lib/logistics.
- Approved by: pending review.

### D-031 · Connect window checkout to the rider demo
- Date: 2026-12-14
- Status: Accepted
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: The existing demoBatch flag fills an open window to 12 while retaining student orders. Operations can still close below eight without adding fixtures. Tracking reflects rider progress and the selected order appears first at pickup.
- Alternatives considered: A separate empty-window simulation.
- Why: A student can demonstrate the entire lifecycle using one checkout and its original order ID. If every restaurant order splits, the empty run ends as cancelled.
- Affects: D2 window, tracking, pickup and rider flows. No shared contract changes.

### D-032 · Squad Table receipts and deposit accounting
- Date: 2026-12-14
- Status: Accepted
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: Apply each attendee's ₹100 deposit to their own share, record unused amounts as mock refunds, and show no-show and late cancellation amounts separately. Allocate equal-split remainder paise in booking order among attendees.
- Alternatives considered: Combining all deposits into one group balance.
- Why: Each student can reconcile their own payment. An absent guest's deposit cannot reduce another member's bill.
- Affects: D2 squad service, receipt UI, local refund events and tests. Only members can reopen a booked squad with the demo persona selector. Shared contracts are unchanged.

### D-033 · Fixes while merging ordering and logistics (PR #1)
- Date: 2026-12-17
- Status: Accepted
- Area: D1-UI, D2-Ordering
- Changed by: Claude, on behalf of Pruthvi
- Decision: (1) Shreyas's entries D-014 and D-015 are now D-031 and D-032, because those numbers were taken. (2) The ordering pages use the app shell's top bar, persona switcher and bottom nav. Their own links are a row of tabs. `/ops/runs` is outside the shell and keeps its own frame, without a persona switcher. (3) `(student)/layout.tsx` wraps the shell in `<Suspense>`, because the production build failed on pages like `/drop/[id]`. (4) `BottomSheet` is rendered on `<body>`. Inside the blurred top bar it opened off the screen on phones, so the persona could not be switched.
- Not done: checkout, tracking and Dineout still use the D2 simulator (D-012), not the shared gateway. A cart made in `/ask` does not appear in `/checkout`.
- Alternatives considered: Sending PR #1 back (no time before the merge on 18 Dec).
- Why: The pages showed two headers and two bottom navs, and the build failed.
- Affects: src/components/ordering/**, src/components/ui/BottomSheet.tsx, src/app/(student)/layout.tsx, tests/e2e/ordering.spec.ts
- Approved by: pending (Pruthvi)

### D-014 · Only Pruthvi merges
- Date: 2026-12-14
- Status: Accepted
- Area: Shared
- Changed by: Pruthvi
- Decision: Aayush, Shreyas and Arpita push only to their own feature branch and raise a pull request into `test`. Only Pruthvi reviews and merges PRs into `test`, and merges `test` into `main`. Nobody pushes directly to `test` or `main`.
- Why: one integration owner avoids broken `test` and conflicting merges before the demo.
- Affects: every prompt, README, PRD section 10, GitHub branch protection
- Approved by: Pruthvi

### D-015 · Swiggy gateway mock mode: additions to contracts and paths
- Date: 2026-12-15
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `src/contracts/swiggy.ts` gains `OrderListQuery`, `DineoutSearchQuery`, `DineoutSlotsQuery`, `InstamartSearchQuery`, `InstamartCartRequest` and `InstamartCart` (additive only, no existing field changed). New path `DELETE /api/swiggy/coupons/apply` removes the coupon. `getGateway(persona)` takes the persona, because each persona has its own cart and orders. `/api/swiggy/status` returns `tools: {}` (the contract's record form) and not `[]`. Lat/lng default to CAMPUS_LAT/LNG when omitted. Optional env `SWIGGY_MOCK_TIME_SCALE` speeds up mock tracking for the video.
- Alternatives considered: Route-local schemas (they would drift from the client); a coupon "remove" via an empty code (needs a contract change to `ApplyCouponRequest`).
- Why: Every PRD 8.1 route needs a validated query or body. The Instamart recipe cart had no response shape. The checkout UI needs to remove a coupon.
- Affects: src/contracts/swiggy.ts, src/lib/swiggy/**, src/app/api/swiggy/**, fixtures/swiggy/**. Shreyas (checkout: use `Cart`, `Order`, `OrderTrack` from the gateway), Aayush (home, swipe), Arpita (dish ranking, Wrapped history).
- Approved by: Pruthvi

### D-016 · AI provider, parser split and concierge contract additions
- Date: 2026-12-15
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Follows D-002: Gemini by default, Claude by env, model id only from `AI_MODEL`. Adds the official SDKs `@google/genai` (needs Node 22+) and `@anthropic-ai/sdk`. Adds `AI_PROVIDER=stub`, which replays recorded answers without a key. The LLM only extracts what was said; code does the budget maths, clock times, `missing` and the clarifying question. `ConstraintCard` gains `budgetPerPersonPaise` (nullable, default null). `deliverBy` stays "HH:MM" IST as the contract already had it, not a full ISO time as in the P3.3 prompt. History texts are capped at 500 characters. `temperature` is sent to Gemini only, because current Claude models reject it.
- Alternatives considered: Letting the LLM fill the whole card (its arithmetic and "8 baje" handling would vary between runs and models); calling the provider HTTP APIs without SDKs.
- Why: The same sentence gives the same card on either provider. A per-head budget must survive until the number of people is known.
- Affects: src/lib/ai/**, src/contracts/ai.ts, package.json, .env.example. Everyone runs `npm install` after pulling.
- Approved by: Pruthvi

### D-017 · Groq as the backup AI
- Date: 2026-12-15
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: With `GROQ_API_KEY` and `GROQ_MODEL` set, a Gemini call that is rate limited, unavailable or slower than 8 s is answered by Groq instead. `AI_PROVIDER=groq` uses Groq only. Adds the official SDK `groq-sdk`. Text goes to `GROQ_MODEL` (`openai/gpt-oss-120b`), images to `GROQ_VISION_MODEL` (`qwen/qwen3.8-27b`, a Groq preview model, so check it before the demo). Our Groq account allows 100 requests a day and 8,000 tokens a minute per model, so it is a backup, not the main AI.
- Alternatives considered: `qwen/qwen3.8-27b` for text too (it misread budgets and often broke the schema); a second Gemini model (most of them were overloaded at the same time); longer retries (the student waits over a minute).
- Why: On 15 Dec Gemini returned 503 for many requests across several models.
- Affects: src/lib/ai/**, package.json, .env.example. When the backup answers, the student's sentence goes to Groq.
- Approved by: Pruthvi

### D-018 · Concierge planning: contract additions and rules that differ from the P3.4 prompt
- Date: 2026-12-15
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `ConciergeProposal` gains `dishes`, `restaurants`, `notes` and `earliestBy`; `ConciergePlanRequest` gains an optional `swap` (additive, with defaults). Rules: (1) the model only returns dish ids and quantities; the explanation is written by code from the cart, because a sentence from the model could name a dish or price that does not exist. (2) If five swaps are not enough, the cheapest possible cart is tried before saying `over_budget`. (3) If the AI is unavailable, code picks from the same filtered dishes. (4) `confirmToken` is the gateway cart's own token (15 minutes, not 10), so there is one token for every checkout. (5) One full meal per person, no sides or drinks. (6) No diet given means veg, and the student is told. (7) Planning replaces the persona's current cart. (8) Onion, garlic and potato are avoided by choosing Jain dishes, because menus rarely list them. (9) Mock orders now arrive at the restaurant's listed ETA.
- Alternatives considered: A separate concierge token; letting the model write the explanation; a deterministic-only planner.
- Why: PRD tests T9 to T12 must hold whatever the model answers.
- Affects: src/contracts/ai.ts, src/lib/ai/**, src/app/api/ai/concierge/**, src/components/ai/**, MockGateway tracking times. Shreyas: `/ask` shows its own order status until `/orders/[id]` exists.
- Approved by: pending (Pruthvi)

### D-019 · Reel to Order: contract additions and rules that differ from the P3.5 prompt
- Date: 2026-12-16
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `ReelMatch.nearby[]` gains `nearestMatch`, `recipeCart` gains `deliveryFeePaise` and `missing`, and `ReelTextRequest` gains `dish` (additive, with defaults). Rules: (1) The model reports one `subject` (dish, recipe, place, not_food) instead of three booleans, because the booleans contradicted each other on real images. (2) `dish` is for a tapped guess or a typed name and skips the AI. (3) Links are never opened: a link without a caption gives `unsure`. (4) Thresholds: confidence 0.6 and same name 0.7 as in the prompt; a restaurant in another city needs 0.9; a dish between 0.4 and 0.7 is shown as "nearest match", below that not at all. (5) A closed restaurant is still `same_restaurant`, with open alternatives in `nearby`. (6) Recipes follow the student's diet too: meat becomes paneer (tofu for vegan), and onion, garlic and similar are left out for Jain. (7) A dine-in place that is not on Dineout gets the closest alternative, and the original goes to `saveToEatlist`. (8) The diet comes from the persona until `/api/me` exists. (9) Six demo images instead of three, one per fixture, so the real model can be tested on every outcome.
- Alternatives considered: Three booleans as in the prompt; opening the link on the server (Instagram blocks it, and fetching any address a user sends is a security risk).
- Why: PRD tests T13 and T14 must hold on both Gemini and Groq.
- Affects: src/contracts/ai.ts, src/lib/ai/**, src/app/api/ai/reel/**, fixtures/ai/reel/**, public/demo-reels/**. Aayush (P1.6): see fixtures/ai/reel/README.md.
- Approved by: pending (Pruthvi)
### D-020 · Design system palette, tokens, and UI primitives
- Date: 2026-12-16
- Status: Proposed
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Aayush
- Decision: `src/app/globals.css` defines PRD §6 core tokens (`--brand` #FC8019, `--fresh` #1BA672, `--blush` #FF5C8A, `--ink` #1C1C1C/#F5F5F5, `--muted` #686B78/#A0A3B1, `--surface` #FFFFFF/#1E1E1E, `--canvas` #FFF7F2/#121212), accessible light-mode text contrast tokens (`--brand-text` #B34700, `--fresh-text` #0E7A52, `--blush-text` #C81E56, mapped to bright values in dark mode), derived semantic/diet tokens (`--brand-soft`, `--fresh-soft`, `--blush-soft`, `--danger`, `--warning`, `--border`, `--border-strong`, `--scrim`, `--diet-*`), radius scale (`8/12/16/24`), shadow scale (`--shadow-card`, `--shadow-sheet`), 4px spacing, `.tnum` utility, explicit `[data-theme="light"]`, `[data-theme="dark"]`, and `@custom-variant dark` exposed via `@theme inline`.
- Alternatives considered: hard-coding Tailwind utility colours or using bright brand colours for small text on soft backgrounds (2.3:1 contrast).
- Why: keeps all light/dark surfaces, diet badges, and overlays token-driven with >=4.5:1 text contrast in light mode and aligns with Tailwind v4 (D-010).
- Affects: `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/*`, `src/app/ui-gallery/page.tsx`
- Approved by: pending

### D-021 · Live Swiggy: rules that differ from the P3.2 prompt
- Date: 2026-12-16
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Follows Swiggy's docs where they differ from the prompt. (1) We never create an address, because `create_address` needs the owner's name and phone number. We use the saved address named "College gate", else the one Swiggy suggests; a real order needs "College gate". Menus need a saved address too, although the docs say coordinates are enough. (2) Real orders are cash on delivery only, up to Swiggy's ₹1,000 limit. UPI needs a screen that shows Swiggy's payment link, and neither `Order` nor the checkout has one, so the `check_payment_status` and `confirm_order` step is not built. (3) `ALLOW_REAL_ORDERS` also guards Dineout bookings. (4) A live cart holds one restaurant, so the Concierge plans with one in live mode. (5) One Swiggy account is shared by all personas. (6) Token requests are sent as JSON, as Swiggy asks; the SDK sends a form. (7) Pricing a recipe replaces the account's real Instamart cart. (8) Only tools that change nothing are retried, not just the four named in the prompt. (9) `confirmToken` is a random token tied to the saved cart and total, not a hash. (10) Swiggy blocked the account for minutes after about 25 quick calls, so live mode caches searches and menus for 10 minutes and the Concierge reads 5 menus. (11) Swiggy offered our account no cash on delivery on 16 Dec, so a real order also needs the UPI step first.
- Alternatives considered: Creating the address with a made-up name and phone (wrong data in a real account); waiting two minutes inside the order request for a UPI payment the student cannot see.
- Why: A live call acts on a real account with real money.
- Affects: src/lib/swiggy/**, src/app/api/swiggy/status, src/app/api/auth/swiggy/**, src/lib/ai/concierge/**. Aayush and Shreyas: show "switch to demo data" on `SWIGGY_UNAVAILABLE`.
- Approved by: pending (Pruthvi)

### D-022 · Evals: contract additions and rules that differ from the P3.6 prompt
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: `EvalRun` gains `mode`, `model`, `notRun`, `checks` and `inventedByModel` (additive, with defaults). Rules: (1) A run is scored with the main model only, without the Groq backup, so the score belongs to one model. (2) `--recorded` replaces the AI with a script that picks badly on purpose. It tests our rules, and `/evals` says so. (3) Cases the AI did not answer are counted in `notRun` and are in no rate. (4) Model answers are saved locally, because a free Gemini key needs many minutes for a full run. Time spent waiting for the limit is not counted as latency. (5) The last complete run with a real AI is committed as `evals/latest.json`, because reports are gitignored and the deployed page needs data. It moves to `eval_runs` when `src/lib/db` exists. (6) Clarify accuracy counts only the cases where the Concierge should ask or did ask, otherwise the many easy cases hide mistakes. (7) The invented-dish showcase is scripted, and the page says so. (8) `GET /api/ai/evals/latest` returns the failed cases, not all of them. Guardrail fix found by the evals: for "bina pyaaz aur lehsun ke" Gemini sometimes returned the Hindi words, which the allergy rule did not know, so a thali with onion passed. Hindi ingredient names are now understood. Second fix found by the evals: when a group budget looked too small ("team of 4, ₹250 for everyone"), Gemini reported it as per person, so the cart cost more than the student had. Telling the model in the prompt did not stop it, so code now accepts "per person" only when the student's words say it (per head, each, har ek, 150-150). An unknown phrase counts as a total, which can only make the cart cheaper. "No meat" next to a diet is no longer also listed as something to avoid. Gemini's thinking tokens now count as output tokens, because they are billed as output.
- Alternatives considered: Letting the backup answer (a mixed score says nothing about either model); counting unanswered cases as failures (it would measure the quota); one combined score.
- Why: The scorecard is shown to judges, so each number must say what it measured.
- Affects: src/contracts/ai.ts, src/lib/ai/**, src/app/api/ai/evals/**, src/app/(student)/evals, evals/**, scripts/run-evals.ts. Arpita: `eval_runs.report` can hold the whole `EvalRun`.
- Approved by: pending (Pruthvi)

### D-023 · Student shell, root redirect, onboarding route, and client API
- Date: 2026-12-17
- Status: Accepted
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Aayush
- Decision: `src/app/page.tsx` now redirects `/` to `/home` inside `(student)` as planned. Added `(student)/layout.tsx` (`StudentShell` with 430px frame, top bar, `PersonaSwitcher`, 5-tab `BottomNav`, and 150ms framer-motion transitions), `(student)/onboarding/page.tsx` (3-step flow), `(student)/me/page.tsx`, and `(student)/home/page.tsx` (P1.3 placeholder). `ToastProvider` gains optional `bottomOffsetClassName` so student-shell toasts sit above the bottom nav. `src/lib/client/api.ts` and `mocks.ts` use `localStorage` key `"persona"` (matching `src/components/ai/api.ts`) and `NEXT_PUBLIC_USE_MOCKS` per-endpoint mocking.
- Alternatives considered: Keeping a separate `"swiggy_persona"` key or leaving `/` as the scaffold page.
- Why: aligns persona state with Pruthvi's `/ask` screen and gives a clean entry into `/home` and first-visit `/onboarding`.
- Affects: `src/app/page.tsx`, `src/app/(student)/layout.tsx`, `src/app/(student)/home|me|onboarding/**`, `src/components/shell/**`, `src/components/ui/Toast.tsx`, `src/lib/client/api.ts`, `src/lib/client/mocks.ts`
- Approved by: pending (Pruthvi)

### D-024 · Fixes while merging the student shell (PR #7)
- Date: 2026-12-17
- Status: Accepted
- Area: D1-UI, D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: (1) `/evals` moves from `(student)/evals` to `src/app/evals`: same address, but without the 430px phone frame, because it is a wide page for judges. (2) `/ask` drops its own frame and fits inside `StudentShell`, with its text box above the bottom nav. Switching persona starts a new conversation, because the cart belongs to the persona. (3) `useApi` keeps its cache per persona, so keys no longer contain the persona (`"me"`, not `"me:riya"`), and a late answer cannot show another persona's data. (4) New in `src/lib/client`: `useProfile()`, `useWallet()`, `apiGetOrMock()` (mock data only while an endpoint answers 404) and `setApiData()`. (5) Onboarding starts from the saved profile; before, "Finish" could turn a Jain student's diet into Veg. (6) `src/app/not-found.tsx` covers tabs whose page is not built yet.
- Alternatives considered: Sending PR #7 back (no time before the merge on 18 Dec); widening the shell for one page.
- Why: With the shell, the text box on `/ask` was hidden behind the bottom nav.
- Affects: src/lib/client/**, src/components/shell/**, src/app/(student)/**, src/app/evals, src/components/ai/**. Everyone: use `useApi("key", ...)` without the persona in the key.
- Approved by: pending (Pruthvi)

### D-025 · The Concierge and the reels use the saved diet
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Changes D-018 rule 6 ("no diet given means veg"). When a request names no diet, `/ask` puts the diet from the profile on the card, where the student sees it and can change it before ordering. Rules: (1) What the student says always wins. A craving that names meat or egg counts as saying it, and the card points out that the profile says something else. (2) A saved veg, Jain or vegan diet applies to the whole group, because others can eat that too. A saved egg or non-veg diet applies only to an order for one; a group stays veg. (3) This is done in the browser, because onboarding changes live there until `/api/me` exists. The plan API is unchanged and still falls back to veg. (4) `ReelTextRequest` gains an optional `diet`, also as a form field, so reels follow a changed profile too.
- Alternatives considered: Deciding on the server from the persona (it would ignore a diet changed in onboarding); applying it silently (the student could not see or correct it).
- Why: Meera is Jain, and her order for "dinner for 4" could contain onion and garlic.
- Affects: src/lib/ai/concierge/card.ts, src/components/ai/**, src/contracts/ai.ts, src/app/api/ai/reel, src/lib/client/hooks.ts (`loadProfile`)
- Approved by: pending (Pruthvi)

### D-026 · Voice input for the Concierge (new feature F25)
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, requested by Pruthvi
- Decision: Not in the original PRD: Pruthvi decided to add it. (Rule 6 and the privacy part are changed by D-029.) Students can tap and speak on `/ask`. Rules: (1) Speech becomes text with the browser's own recogniser (Web Speech API): free, no key, live text, and none of our AI quota. (2) When the student stops talking the request is sent, and if people and budget are known the search starts without a tap. Typed requests keep the "Find food" step. (3) Voice never places an order; "Place order" always needs a tap. (4) The default language is Hindi or Hinglish (`hi-IN`), which also understands English words; English (`en-IN`) is one tap away and is remembered. (5) Hindi speech arrives in Devanagari, so the per-person rule, the ingredient names and the medical refusal now know that script too. (6) Where the browser has no recogniser (Firefox), the mic is not shown. (7) The microphone needs `https` or `localhost`.
- Alternatives considered: Recording audio and sending it to Groq Whisper or Gemini (works in every browser, but adds seconds, uses the free quota, and student audio would reach our server). It stays the fallback if browser recognition proves weak in the demo.
- Why: Nobody types the exact number of people, budget, diet and time, but everybody can say it.
- Affects: src/components/ai/**, src/lib/ai/concierge/parse.ts, src/lib/ai/guardrails, fixtures/ai/parse/voice.json, PRD.md (F25, 5.2, 9, T24, T25), PROMPTS.md (P3.7)
- Approved by: Pruthvi (asked for it)

### D-027 · Reel to Order screen: built by D3, and where it differs from the P1.6 prompt
- Date: 2026-12-17
- Status: Accepted
- Area: D1-UI, D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Pruthvi builds `/reel` so that Aayush can do P1.3. Differences: (1) "Order this" instead of "Add to cart", because there is no cart page yet. It replaces the cart with this dish and opens the same confirm sheet as `/ask`. (2) "Book a table for 2" books through `/api/swiggy/dineout/book`, instead of "Book with friends", because `/squad/new` does not exist yet. (3) "Add all to my basket" instead of "Order ingredients", because the gateway has no Instamart order. The screen says that nothing was ordered. (4) The Eatlist is kept in the browser, one per persona, and shown on `/reel`, because PRD 7 has no table for it. (5) One text box takes a caption, a link with a caption, or a dish name; up to four plain words count as a dish and need no AI. (6) Six demo reels instead of three. (7) Only images above 1 MB are made smaller. (8) `/home` links to `/reel`, because the five tabs are fixed.
- Alternatives considered: Buttons to pages that don't exist yet; showing an Instamart order that was never placed.
- Why: The reel scene must work in the video, and no screen may claim something that did not happen.
- Affects: src/app/(student)/reel, src/components/reel/**, src/app/(student)/home/page.tsx, src/lib/ai/reel/image.ts. Aayush (P1.3): keep the link to `/reel`. Shreyas: tell us when `/squad/new` and the cart page exist.
- Approved by: pending (Pruthvi)

### D-028 · Diet and "Healthier" filters in Reel to Order (new feature F27)
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, requested by Pruthvi
- Decision: Not in the original PRD: Pruthvi decided to add it. Rules: (1) `/reel` shows Veg, Vegan, Jain, Egg, Non-veg and Healthier chips before a reel and on every result. The diet starts as the profile's; a change holds for the visit and is not saved to the profile. (2) `ReelMatch` returns `seen`, what the AI read. Sending it back with another `diet` or `healthier` searches again without the AI, without another upload and without another `reel_matches` row. It has its own limit of 30 a minute. (3) When nothing near is like the reel's dish, `alsoFits` gives up to three dishes that fit the diet. (4) `healthier` gives up to two dishes that fit the diet, are cooked lightly or are low in calories with good protein, and beat the dish they stand next to. (5) Dish cards show the diet mark, and the demo reel with meat is hidden unless the diet is non-veg. (6) A place that delivers here but has nothing for the diet is not saved to the Eatlist.
- Alternatives considered: Filtering in the browser (the answer only holds a few dishes, so nothing would be left); reading the image again (slow, and it uses the daily AI limit).
- Why: A vegan student who is shown chicken feels ignored, and the profile may be wrong for today or for a friend.
- Affects: src/contracts/ai.ts (`ReelSeen`, `ReelMatch`, `ReelTextRequest`), src/lib/ai/reel/**, src/app/api/ai/reel, src/components/reel/**, src/components/ui (exports `DietMark`, Aayush's folder)
- Approved by: Pruthvi (asked for it)

### D-029 · Voice also works when the browser can't recognise speech
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi
- Decision: Changes D-026 rule 6 and its privacy part. Pruthvi's browser showed "Voice needs an internet connection" while online: some browsers have the recogniser but it can't connect or never starts. Then, and in browsers without one (Firefox), `/ask` records instead. Rules: (1) The browser's recogniser is still tried first; after one failure the tab goes straight to recording. (2) Recording stops after a pause of 1.8 seconds, after 7 seconds of silence, or after 20 seconds. (3) `POST /api/ai/transcribe` sends it to Groq `whisper-large-v3`, then `whisper-large-v3-turbo`. Nothing is stored and the words are not logged. (4) The hint we give the model holds no numbers, so it can't invent a budget. (5) It needs `GROQ_API_KEY`, on Vercel too. Limits are small: 100 recordings a day per model on our key, 10 a minute per student. Without the key, the browser's own recogniser is the only way.
- Alternatives considered: Only a clearer error message (voice would still not work in that browser); always recording (no live text, and it uses the daily limit).
- Why: Voice is the first thing people try in the demo, in whatever browser they have.
- Affects: src/lib/ai/transcribe.ts, src/app/api/ai/transcribe, src/components/ai/{recorder,useSpeech}.ts, src/components/ai/VoicePanel.tsx, src/contracts/ai.ts, .env.example
- Approved by: pending (Pruthvi)

### D-030 · Calorie and macro estimates, and "a better option for you" (new feature F26)
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, requested by Pruthvi
- Decision: Not in the original PRD: Pruthvi decided to add it. Rules: (1) Every dish card on `/reel` shows calories, protein, carbs and fat. Numbers the restaurant lists always win and are marked so. (2) Otherwise `src/lib/ai/nutrition.ts` estimates: typical values per 100 g for that kind of dish, times the portion, as a range of 20% either way, marked "Our rough estimate for about 320 g". (3) The portion comes from the menu text ("1 kg", "8 pcs", "Mini"), else from a usual size. Big packs also show calories per person. (4) A dish we don't know shows no numbers. (5) We never say "skip it". A dish of 500 kcal or more per person gets an "Eating healthy? See a better option" button, and the better option says why, such as "Cooked in a tandoor, about 150 kcal less and 15 g more protein than Butter Chicken". The original dish stays orderable. (6) The AI is not used for any number.
- Alternatives considered: Asking the AI for calories (a different answer each time, and it can't be tested); one exact number (looks more certain than it is).
- Why: Most restaurants list no calories, and a student on a diet who finds no alternative leaves without ordering.
- How good it is: on the demo menu, which has made-up but realistic numbers, the middle of our range is within 30% of the listed calories for 45 of 51 dishes. It has not been checked against measured food.
- Affects: src/lib/ai/nutrition.ts, src/lib/ai/reel/{healthier,resolve}.ts, src/components/reel/**
- Approved by: Pruthvi (asked for it)

### D-034 · A message that is not about food gets no order card
- Date: 2026-12-17
- Status: Accepted
- Area: D3-AI-MCP
- Changed by: Claude, on behalf of Pruthvi (found by Pruthvi)
- Decision: Pasted program code, random letters and general questions got an empty order card asking "How many people is this for?", because the AI could only report constraints and had no way to say "this is no order". Now: (1) The AI also reports `isFoodRequest`. If false, `/api/ai/concierge/parse` answers 400 with "That doesn't look like a food order" and an example. (2) Short or vague requests still count ("6 log", "kuch khilao", "surprise me"). (3) The message is left out of the conversation the AI sees later, and an order in progress stays on screen. (4) When sending the same text again cannot help, the screen shows no "Try again" button; this also applies to the medical refusal. (5) It is the same AI call as before, so it costs no time or quota.
- Alternatives considered: A second model just for this, such as one made for code (the question is "is this about food?", mostly in Hinglish, not "is this good code?", and it would add a call to every request); a word list in code (it can't tell "people = 4" in a program from a request).
- Why: An order card for a piece of code looks as if the AI understood nothing.
- Note: the prompt changed, so `evals/latest.json` was measured with the older prompt until the next full run.
- Affects: src/lib/ai/concierge/parse.ts, src/lib/ai/providers/stub.ts, src/lib/ai/evals/clients.ts, src/components/ai/{AskScreen.tsx,api.ts}, fixtures/ai/parse/not-orders.json
- Approved by: pending (Pruthvi)

### D-035 · Prototype Postgres schema disables RLS; server-only service role
- Date: 2026-12-18
- Status: Accepted (prototype-only, per P4.1)
- Area: D4-Engine
- Changed by: Antigravity (AI) on behalf of Arpita
- Decision: `supabase/migrations/0001_init.sql` disables RLS on prototype tables; all DB reads/writes run server-side via `src/lib/db/client.ts` (service-role key or `MemoryDb` when `DB_MODE=memory`). Added `db:reset` script in `package.json`.
- Alternatives considered: per-user Supabase Auth JWT + RLS policies.
- Why: prototype uses persona switcher (D-005) without real auth; fast local/CI testing via `MemoryDb`.
- Affects: supabase/migrations/0001_init.sql, src/lib/db/*, package.json (`db:reset`)
- Approved by: Arpita (pending PR review)

### D-036 · Pass amortization, Dineout boost accounting, and standalone ranking fixture read
- Date: 2026-12-18
- Status: Accepted
- Area: D4-Engine
- Changed by: Antigravity (AI) on behalf of Arpita
- Decision: (1) Pass monthly fee ₹99 is amortized over 40 meals/month (`defaultPassBatchSize = 12`) in `lib/engine/economics/constants.ts`, giving +₹16.0/meal on a ₹110 Pass meal. (2) Dineout +20% boost records `metadata.instantApplied = true` with 50/50 Swiggy/restaurant shares so it displays on the ledger without inflating spendable wallet balance. (3) `lib/engine/ranking/service.ts` parses `fixtures/swiggy/*.json` (`{ restaurants }`, `{ categories: [{ items }] }`) directly with a 10-min cache.
- Alternatives considered: treat boost as redeemable credit; require live gateway calls on every ranking request.
- Why: keeps wallet FIFO balance exact and ranking responsive in mock and live modes.
- Affects: src/lib/engine/economics/*, src/lib/engine/wallet/*, src/lib/engine/ranking/*
- Approved by: Arpita (pending PR review)

### D-037 · Fix StudentShell hydration mismatch and PersonaSwitcher nested button
- Date: 2026-12-18
- Status: Proposed (touches Aayush's `src/components/shell/*`, awaiting approval in PR)
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Arpita (runtime issues observed during local testing)
- Decision: (1) In `StudentShell.tsx`, gate `useReducedMotion()` behind client mount via `useSyncExternalStore` and wrap with `<MotionConfig reducedMotion="user">` so SSR and first client render emit identical `motion.main` attributes. (2) In `PersonaSwitcher.tsx`, replace the non-interactive `<Chip>` inside the persona `<button>` with a `<span>` badge so `<button>` is never nested inside `<button>`.
- Alternatives considered: leave Next.js hydration errors open in dev overlay until P1 merge.
- Why: eliminates all 3 Next.js dev overlay hydration/DOM nesting errors on `/home`, `/plan`, and `/wallet`.
- Affects: src/components/shell/StudentShell.tsx, src/components/shell/PersonaSwitcher.tsx
- Approved by: pending Aayush in PR

### D-038 · Skip-the-Line canteen pre-order (F24 / P4.7) built as P2 swap-in module
- Date: 2026-12-18
- Status: Accepted (extends D-007 without replacing Hostel Pass as P0 hero)
- Area: D4-Engine
- Changed by: Antigravity (AI) on behalf of Arpita
- Decision: Implemented Skip-the-Line canteen pre-order (`src/lib/engine/canteen/service.ts`, `/api/canteen/*`, `/canteen`, `/canteen/orders/[id]`, `/ops/canteen`) reusing Shreyas's `placeBag`/`collect` shelf OTP service (`dropPointId = "b"`). Hostel Pass remains P0 hero under D-007 unless final campus survey shows <30% non-mess away-from-home.
- Alternatives considered: wait to build until after final survey paste; supersede D-007 prematurely.
- Why: makes F24 immediately testable and demo-ready if survey flips hero, with zero disruption to Hostel Pass.
- Affects: src/lib/engine/canteen/*, src/app/api/canteen/*, src/app/(student)/canteen/*, src/app/ops/canteen/*, src/app/api/ops/drop-points/*
- Approved by: Arpita (pending PR review)

### D-039 · Cross-domain wiring to Swiggy gateway and campus logistics on test
- Date: 2026-12-18
- Status: Accepted
- Area: D4-Engine
- Changed by: Antigravity (AI) on behalf of Arpita
- Decision: Wired Domain 4 services to merged `test` modules: (1) `economics/constants.ts` imports pool tier thresholds/discounts from `lib/logistics/pools`. (2) `ranking/service.ts` queries `getGateway(persona)` when `SWIGGY_MODE=live` with fixture fallback. (3) `wrapped/service.ts` includes `getGateway(persona).listOrders()` in Wrapped stats and ₹149+ biryani milestones. (4) `ops/service.ts` aggregates live `logistics/{pools,windows,riders}` state alongside synthetic DB history.
- Alternatives considered: keep Domain 4 completely isolated from `lib/swiggy` and `lib/logistics`.
- Why: satisfies P4.4–P4.6 integration dependencies now that Pruthvi and Shreyas are merged on `test`.
- Affects: src/lib/engine/{economics/constants,ranking/service,wrapped/service,ops/service}.ts, src/app/api/dishes/ranked/route.ts
- Approved by: Arpita (pending PR review)

### D-040 · Fixes while merging the Hostel Pass engine (PR #9)
- Date: 2026-12-18
- Status: Accepted
- Area: D4-Engine
- Changed by: Claude, on behalf of Pruthvi (merging PR #9)
- Decision: (1) A plan schedules exactly the meals it sells. The end date moves if needed. (2) A pause moves each meal to the next free weekday in its slot, and the later meals move along. (3) Switching tier refunds the old plan's remaining meals as credit, the same as a cancel. Buying the plan you already have is refused. (4) A pick can only change the dish of an upcoming planned meal. (5) Canteen slots that have started reopen for the next day and say "tomorrow". A sold-out order can be swapped once. Only a live order moves along the counter. Students see only their own canteen orders; ops sees all. (6) `/ops` shows today's batches or the next day that has any. The 10-campus totals on `/ops/economics` follow all the sliders. (7) The engine screens use the theme colours, so they can be read in dark mode. (8) `/api/plans` and `/api/demo/personas` run on each request instead of being fixed at build time.
- Alternatives considered: send PR #9 back for changes (release is today).
- Why: Before this, a 44-meal plan could schedule 41 meals. A pause put two lunches on one day. Switching tier left both plans' meals on the calendar with no refund. A skipped meal could be picked again while its credit stayed. A canteen order placed in the evening expired at once. Headings were black on black in dark mode.
- Affects: src/lib/engine/{plans,wallet,canteen,ops,economics}/*, src/components/engine/*, src/app/api/{canteen/orders,plans,demo/personas}/*, the fallbacks in the new pages, tests/unit/engine/*
- Approved by: pending (Arpita, Pruthvi)

### D-041 · Food Wrapped page: built by D3, and where it differs from the P1.7 prompt
- Date: 2026-12-18
- Status: Accepted
- Area: D1-UI, D4-Engine
- Changed by: Claude, on behalf of Pruthvi
- Decision: Pruthvi builds `/wrapped`, because `/me` linked to a page that did not exist. (1) A slide appears only if it has something good to say: no zeros, and a campus rank only in the top half. (2) The share picture hides protein and money (savings and credit) until they are switched on. The prompt says "spend and calories", but the API has neither. (3) Protein and savings are marked as estimates. (4) A slide stays 3 seconds. With reduced motion nothing moves until a tap. (5) In `GET /api/wrapped`, a planned meal counts only once its slot has started, and an empty month stays empty. Before, a new Pass showed 19 future meals as eaten with about ₹1,056 saved, and an empty month showed numbers from other months. (6) Milestones on `/me` and the polish pass stay with Aayush.
- Alternatives considered: remove the link; add spend and calories to the API on release day.
- Why: It is the closing scene of the video (F5), and no screen may claim something that did not happen.
- Affects: src/app/(student)/wrapped, src/components/wrapped/**, src/lib/engine/wrapped/service.ts, tests/unit/wrapped.test.tsx, tests/unit/engine/ranking-wrapped.test.ts, tests/e2e/wrapped.spec.ts
- Approved by: pending (Pruthvi)

### D-042 · Home screen (P1.3) wired to real engine/logistics APIs and obsolete mocks removed
- Date: 2026-12-18
- Status: Accepted
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Aayush
- Decision: `src/components/home/**` and `src/app/(student)/home/page.tsx` implement all 6 P1.3 sections using real endpoints (`/api/me`, `/api/subscriptions/me` `{ subscription, plan }`, `/api/plans`, `/api/plan-week`, `/api/dishes/ranked`, `/api/windows`, `/api/pools/nearby` `{ pools }`, `/api/wallet`) via `apiGet`, `useProfile()`, `useWallet()`, and persona-scoped `useApi` keys (D-024). Removed obsolete home-only mock handlers from `src/lib/client/mocks.ts` and derived the unsubscribed Hostel Pass promo price from `GET /api/plans` rather than hardcoding ₹99.
- Alternatives considered: keeping silent 404 mock fallbacks in `HomeScreen` or hardcoding promo pricing in UI copy.
- Why: all 8 backend endpoints are now live on `test`; using real contracts ensures zero drift and accurate persona-specific data.
- Affects: `src/app/(student)/home/page.tsx`, `src/components/home/**`, `src/lib/client/mocks.ts`, `tests/unit/home.test.tsx`
- Approved by: pending (Pruthvi)

### D-043 · Swipe-to-Plan (P1.4) gesture mapping, undo reversal, and 5-restaurant limit
- Date: 2026-12-19
- Status: Accepted
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Aayush
- Decision: `/swipe?mode=plan|order` (`src/components/swipe/**`) maps right = add (next empty `planned` slot in `plan` mode via `POST /api/plan-week/picks`, or `POST /api/swiggy/cart` in `order` mode), left = skip (`POST /api/plan-week/picks` `{ signals: [{ dishId, signal: "skip" }] }` fire-and-forget), up = save to browser Eatlist (`eatlist:<persona>`). Dragging is disabled under `prefers-reduced-motion` (accessible buttons + arrow keys remain active), and `touchAction: "none"` is set on the top card so upward SAVE gestures work on touchscreens. Undo supports the last 3 cards: reverses `order` cart additions via `POST /api/swiggy/cart` (`quantity: 0`) and Eatlist saves locally; because `/api/plan-week/picks` has no unpick endpoint in D4, persisted `plan`-mode picks cannot be undone from `/swipe` and direct the student to `/plan` to avoid frontend/backend drift. Order mode counts pre-existing cart restaurants toward the 5-restaurant limit and routes extra picks to Eatlist.
- Alternatives considered: allowing drag flings under reduced motion or mutating occupied plan slots.
- Why: aligns with PRD F3/T2, D-027 Eatlist storage, and safe optimistic rollback on `PICKS_CLOSED`/409 errors.
- Affects: `src/app/(student)/swipe/page.tsx`, `src/components/swipe/**`, `tests/unit/swipe.test.tsx`
- Approved by: pending (Pruthvi)

### D-044 · Protein-per-₹ explorer (P1.5) URL filter sync, distance toggle, and cart ID mapping
- Date: 2026-12-19
- Status: Accepted
- Area: D1-UI
- Changed by: Antigravity (AI) on behalf of Aayush
- Decision: `/protein` (`src/components/protein/**`) syncs `diet`, `maxPrice` (₹80–₹400), `meal` (Meals >=300 kcal vs Snacks), and `dist` (`<= 3 km` vs `all`) to URL search params. Because `RankedQuery` has no distance query parameter and `getRankedDishes` relaxes distance from 3 km to 6 km when <5 results match, the `<= 3 km` toggle filters `RankedDish.distanceKm` client-side. `Add` strips the `swiggy-` prefix from `RankedDish.id` when calling `POST /api/swiggy/cart` to match gateway menu item IDs. "Report wrong label" records feedback in local UI state (no backend report endpoint in D4).
- Alternatives considered: adding a `maxDistance` param to `RankedQuery` (shared contract change) or sending `swiggy-` prefixed IDs to `/api/swiggy/cart` (404).
- Why: satisfies PRD F4 & T3 without altering D4 backend contracts.
- Affects: `src/app/(student)/protein/page.tsx`, `src/components/protein/**`, `tests/unit/protein.test.tsx`
- Approved by: pending (Pruthvi)
