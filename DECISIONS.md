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

### D-014 · Connect window checkout to the rider demo
- Date: 2026-12-14
- Status: Accepted
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: The existing demoBatch flag fills an open window to 12 while retaining student orders. Operations can still close below eight without adding fixtures. Tracking reflects rider progress and the selected order appears first at pickup.
- Alternatives considered: A separate empty-window simulation.
- Why: A student can demonstrate the entire lifecycle using one checkout and its original order ID. If every restaurant order splits, the empty run ends as cancelled.
- Affects: D2 window, tracking, pickup and rider flows. No shared contract changes.

### D-015 · Squad Table receipts and deposit accounting
- Date: 2026-12-14
- Status: Accepted
- Area: D2-Ordering
- Changed by: Codex on behalf of Shreyas
- Decision: Apply each attendee's ₹100 deposit to their own share, record unused amounts as mock refunds, and show no-show and late cancellation amounts separately. Allocate equal-split remainder paise in booking order among attendees.
- Alternatives considered: Combining all deposits into one group balance.
- Why: Each student can reconcile their own payment. An absent guest's deposit cannot reduce another member's bill.
- Affects: D2 squad service, receipt UI, local refund events and tests. Only members can reopen a booked squad with the demo persona selector. Shared contracts are unchanged.
