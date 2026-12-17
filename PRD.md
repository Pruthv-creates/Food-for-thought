# Swiggy Campus: Product Requirements Document (PRD)

**Version:** 1.0 · **Date:** 13 Dec 2026 · **Owner:** Pruthvi (tech lead) · **Status:** Approved for build
**Team:** Aayush · Shreyas · Pruthvi · Arpita
**Competition:** Swiggy Food for Thought 2.0 — prototype video (30% of score), submission due 22 Dec 2026

> **Rule zero.** This PRD is the source of truth. If anyone (human or AI) finds a better way to do something, they may change it **only** after adding an entry to `DECISIONS.md` in the same commit. No silent changes to contracts, endpoints, folder ownership or the data model.
>
> **Rule one. Git is human-only.** AI tools (Claude, Codex, Gemini, Antigravity, Copilot) never commit, push, merge, rebase, tag or create branches, and never appear as author, co-author or in a Co-Authored-By trailer. They list changed files and suggest a commit message; a team member commits and pushes.
>
> **Rule two. Only Pruthvi merges.** Everyone pushes to their own feature branch and raises a PR into `test`. Nobody else merges PRs or pushes to `test` or `main`.

---

## 1. What we are building, in one paragraph

**Swiggy Campus** is a mobile-first web app for students of one college (TSEC, Mumbai) that makes ordering food cheaper for students and profitable for Swiggy. Its hero is **Hostel Pass**: a monthly meal plan delivered in batches to a hostel or PG drop-point, with protein-per-₹ menus, swipe-to-plan, and skipped meals turned into Swiggy credit. Around it sit the campus features from our research doc: **Hostel Pool** (open group orders), **Drop Windows** (scheduled batch deliveries for everyday orders), **Squad Table** (Dineout group discounts with bill split), **Reel to Order** (screenshot a food reel, order the dish), **Campus Concierge** (AI agent that builds a group cart from one sentence, using Swiggy MCP), monthly **Food Wrapped**, and an **ops + unit-economics dashboard** that shows Swiggy's profit per order. Swiggy's goal is maximum profit; every feature must show how it raises contribution per order, frequency or retention.

## 2. Goals and non-goals

**Goals (what the video must prove)**
1. A student completes a real journey on real Swiggy data via Swiggy MCP (search → cart → one real order on camera).
2. Batching turns loss-making small orders into profitable ones — shown live in the unit-economics panel.
3. AI is useful *and* safe: the concierge never breaks budget/diet and the eval scorecard proves it.
4. The app feels like a Swiggy product: fast, playful, polished (toing-inspired).

**Non-goals (prototype)**
- No Docker, Kubernetes, microservices, queues or CI pipelines beyond Vercel previews.
- No real authentication. A **persona switcher** stands in for login.
- No real payments except the single real order placed through Swiggy MCP on camera.
- No native mobile app. Mobile-first web (PWA optional).

## 3. Users and personas (seeded in synthetic data)

| Persona | Who | Main features |
| --- | --- | --- |
| **Riya** (default) | 2nd year, PG without meals, veg, tracks protein, budget-minded | Hostel Pass, swipe, protein per ₹, skip credit, Hostel Pool, Wrapped |
| **Kabir** | 3rd year, lives with family, non-veg, commutes | Drop Windows, Reel to Order, Squad Table |
| **Meera** | 1st year, college hostel without mess, Jain | Concierge (Jain group cart), Pool |
| **Ops (Swiggy city lead)** | Internal | Ops dashboard, unit economics, kitchens |
| **Admin (college)** | Warden / admin officer | Campus report (counts only) |

## 4. Feature list and priority

P0 = must work in the video. P1 = should work, shown briefly. P2 = stretch / swap-in.

| ID | Feature | Owner | Priority | Profit lever for Swiggy |
| --- | --- | --- | --- | --- |
| F1 | Design system, app shell, bottom nav, persona switcher, onboarding | Aayush | P0 | Conversion through a polished first run |
| F2 | Home (personalised sections, quick actions) | Aayush | P0 | Discovery → orders |
| F3 | Swipe-to-plan deck (real dishes from MCP) | Aayush | P0 | Indecision → order; left-swipe signal |
| F4 | Protein-per-₹ ranked list with diet filters | Aayush (UI) + Arpita (ranking API) | P0 | Healthy segment, 1 in 3 campus users |
| F5 | Monthly Food Wrapped + milestones + share card | Aayush (UI) + Arpita (stats API) | P1 | Retention, free reach |
| F6 | Reel to Order UI | Aayush (UI) + Pruthvi (AI API) | P0 | Captures intent from outside the app |
| F7 | Swiggy MCP gateway (Food, Dineout, Instamart) with mock mode | Pruthvi | P0 | Foundation |
| F8 | Campus Concierge agent + constraint card + guardrails | Pruthvi | P0 | Bigger group carts, fewer abandons |
| F25 | Voice ordering in the Concierge: tap, speak in Hindi, Hinglish or English, and the search starts by itself. Not in the original PRD: Pruthvi decided to add it (D-026, D-029) | Pruthvi | P0 | Less effort per order → more completed group carts |
| F26 | Calorie and macro estimates in Reel to Order, with a better option next to a heavy dish. Not in the original PRD: Pruthvi decided to add it (D-030) | Pruthvi | P0 | Students on a diet still order, instead of leaving |
| F27 | Diet and "Healthier" filters in Reel to Order. Not in the original PRD: Pruthvi decided to add it (D-028) | Pruthvi | P0 | Nobody is shown food they don't eat |
| F9 | Reel to Order matching (vision + MCP search) | Pruthvi | P0 | As F6 |
| F10 | Eval suite (150 prompts) + scorecard page | Pruthvi | P0 | Trust to transact |
| F11 | Hostel Pass plans, subscribe, weekly plan, skip → credit | Arpita | P0 | +₹16 per meal vs −₹3.3 solo |
| F12 | Wallet ledger + spend credit on Food or Dineout (boost) | Arpita | P1 | Credit → new orders, Dineout acquisition |
| F13 | Unit economics panel (solo vs Pass batch vs Drop Window) | Arpita | P0 | The profit argument |
| F14 | Ops dashboard (batches, on-time %, skip rate, kitchen counts) | Arpita | P1 | Operability |
| F15 | Kitchen onboarding (FSSAI fields, audit, trial, live) | Arpita | P2 | Supply at student prices |
| F16 | College admin campus report (counts only) | Arpita | P2 | Campus access |
| F17 | Checkout + order tracking screens | Shreyas | P0 | Core funnel |
| F18 | Drop-point shelf view with OTP collect | Shreyas | P0 | Rider time saved |
| F19 | Drop Windows (cutoff, min-8 check, consolidated ticket) | Shreyas | P1 | ₹90 order: −₹6.9 → +₹16.1 |
| F20 | Rider slot-run simulator | Shreyas | P1 | ₹38 → ~₹12.5 per order |
| F21 | Hostel Pool (open group order, timer, tiers, pay-per-member) | Shreyas | P1 | ~₹120 kept per pool of 6 |
| F22 | Squad Table (Dineout booking, tiers, deposit, bill split) | Shreyas | P1 | Fills off-peak tables; booking fee |
| F23 | Club & Fest bulk order (approval, invoice export) | Shreyas | P2 | Large tickets |
| F24 | Skip-the-Line canteen pre-order (swap-in if survey picks it) | Arpita + Shreyas | P2 | Daily habit |

**Hero decision:** survey closes 16 Dec. If ≥30% live away from home without a mess → Hostel Pass stays hero (default). Otherwise F24 becomes P0 and F11 drops to P1. Everything else is unchanged.

## 5. Architecture

### 5.1 System diagram

```mermaid
flowchart LR
  subgraph Client["Browser (mobile-first Next.js pages)"]
    UI["Student app<br/>/home /plan /swipe /ask /pool /squad /reel /wallet /wrapped"]
    OPS["Ops & admin<br/>/ops /ops/economics /ops/kitchens /admin"]
    EV["/evals scorecard"]
  end

  subgraph Server["Next.js route handlers (/api/*) on Vercel"]
    GW["Swiggy Gateway<br/>lib/swiggy (Pruthvi)"]
    AI["AI service<br/>lib/ai (Pruthvi)"]
    ENG["Pass engine + economics<br/>lib/engine (Arpita)"]
    LOG["Logistics: windows, pools,<br/>squads, shelf, riders<br/>lib/logistics (Shreyas)"]
  end

  subgraph External
    MCPF["Swiggy MCP: Food<br/>mcp.swiggy.com/food"]
    MCPD["Swiggy MCP: Dineout<br/>mcp.swiggy.com/dineout"]
    MCPI["Swiggy MCP: Instamart<br/>mcp.swiggy.com/im"]
    LLM["LLM provider<br/>Gemini (default) or Claude"]
  end

  DB[("Supabase Postgres<br/>tables + seed data")]
  MOCK["Mock fixtures<br/>fixtures/swiggy/*.json"]

  UI --> Server
  OPS --> Server
  EV --> Server
  GW -->|SWIGGY_MODE=live| MCPF & MCPD & MCPI
  GW -->|SWIGGY_MODE=mock| MOCK
  AI --> LLM
  AI --> GW
  LOG --> GW
  LOG --> DB
  ENG --> DB
  ENG --> GW
```

### 5.2 Key sequence: Concierge group order (P0 demo)

```mermaid
sequenceDiagram
  participant S as Student (Riya)
  participant UI as /ask page
  participant AI as /api/ai/concierge
  participant G as Swiggy Gateway
  participant M as Swiggy Food MCP
  S->>UI: Speaks or types "₹500 for 4, Jain, high protein, gate by 8 PM"
  Note over S,UI: Speech → text in the browser. No audio reaches our server.
  UI->>AI: POST message
  AI-->>UI: constraint card (editable)
  S->>UI: Confirm constraints (skipped when spoken and nothing is missing)
  UI->>AI: POST constraints
  AI->>G: searchRestaurants / searchMenu
  G->>M: search_restaurants, search_menu
  M-->>G: live results
  AI->>AI: policy checks (grounding, diet, budget incl. fees, ETA)
  AI->>G: updateCart / getCart
  G->>M: update_food_cart, get_food_cart
  AI-->>UI: cart + per-person shares + confirmToken
  S->>UI: Tap "Place order"
  UI->>G: POST /api/swiggy/orders {confirmToken}
  G->>M: place_food_order (only if ALLOW_REAL_ORDERS=true)
  M-->>G: order id
  UI->>S: tracking screen
```

### 5.3 Key sequence: Hostel Pass day

```mermaid
sequenceDiagram
  participant R as Riya
  participant P as /plan
  participant E as Pass engine
  participant L as Logistics
  participant O as Ops dashboard
  R->>P: Thursday: swipe next week's meals
  P->>E: POST /api/plan-week/picks
  Note over E: Wed 8 PM cutoff → kitchen counts per slot
  E->>L: create batch for drop-point + slot
  L->>L: min-8 check → rider run (12 bags)
  L-->>R: push: bag on shelf, OTP 4821
  R->>L: POST /api/drop-points/:id/collect {otp}
  R->>E: skip Friday lunch (T-12h) → +₹110 credit
  E-->>O: skip rate, on-time %, contribution per meal
```

### 5.4 Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router) + TypeScript + React 19 | One codebase for pages and API; team already knows it |
| Styling | Tailwind CSS v4 (tokens via `@theme` in globals.css) + framer-motion | Fast, consistent, smooth swipe and transitions |
| Data | Supabase Postgres (SQL migrations + seed) | Free, hosted, simple client |
| Validation | zod schemas in `src/contracts` shared by client and server | One contract, no drift |
| Swiggy | `@modelcontextprotocol/sdk` (TypeScript) Streamable HTTP client, OAuth per Swiggy Builders docs | Official protocol |
| AI | Provider adapter: Gemini (default) or Anthropic, chosen by env | Vision needed for Reel to Order |
| Tests | Vitest (unit), Playwright (1 E2E smoke), custom eval runner | Light but real |
| Hosting | Vercel: `test` → preview, `main` → production | No Docker needed |

### 5.5 Folder structure and ownership

Only edit folders you own. Shared files change through a PR to `test` plus a `DECISIONS.md` entry.

```
swiggy-campus/
├─ PRD.md · DECISIONS.md · PROMPTS.md · README.md · .env.example
├─ src/
│  ├─ app/
│  │  ├─ (student)/home, plan, swipe, protein, wrapped, reel, me     ← Aayush
│  │  ├─ (student)/checkout, orders/[id], drop/[id], pool, squad, windows ← Shreyas
│  │  ├─ (student)/ask, evals                                      ← Pruthvi
│  │  ├─ (student)/wallet, ops/*, admin                            ← Arpita
│  │  ├─ api/swiggy/*, api/ai/*, api/auth/swiggy/*                 ← Pruthvi
│  │  ├─ api/plans, subscriptions, plan-week, meals, wallet,
│  │  │   dishes, wrapped, milestones, economics, ops, kitchens,
│  │  │   admin, me, demo                                          ← Arpita
│  │  └─ api/checkout, windows, drop-points, rider-runs, pools,
│  │      squads, clubs                                            ← Shreyas
│  ├─ components/ui/*  (design system)                             ← Aayush
│  ├─ components/<domain>/*                                        ← each owner
│  ├─ contracts/*.ts   (zod schemas + types)                       ← shared, Pruthvi seeds
│  └─ lib/
│     ├─ swiggy/ (gateway, mock, mcp)  · ai/ (provider, concierge, reel, guardrails, evals) ← Pruthvi
│     ├─ engine/ (plans, wallet, ranking, wrapped, economics) · db/ ← Arpita
│     ├─ logistics/ (windows, pools, squads, shelf, riders)        ← Shreyas
│     └─ client/ (fetch helpers, hooks)                            ← Aayush
├─ supabase/migrations/*.sql · supabase/seed.sql                   ← Arpita
├─ fixtures/swiggy/*.json                                          ← Pruthvi
├─ scripts/generate-synthetic.ts (Arpita) · scripts/run-evals.ts (Pruthvi)
└─ tests/unit/** · tests/e2e/**                                    ← each owner for their code
```

## 6. Design system (toing-inspired, Swiggy-native)

- **Feel:** young, warm, snappy. Rounded cards, generous spacing, playful micro-animations, zero clutter. It should feel like a Swiggy sub-brand for students.
- **Colours (tokens in `src/app/globals.css`):** `--brand` Swiggy orange `#FC8019` for primary CTAs; `--fresh` green `#1BA672` for savings, credit, success; `--blush` pink `#FF5C8A` for social/pool/squad accents; `--ink` `#1C1C1C`; `--muted` `#686B78`; `--surface` `#FFFFFF`; `--canvas` `#FFF7F2`. Dark mode: canvas `#121212`, surface `#1E1E1E`, ink `#F5F5F5`.
- **Type:** Plus Jakarta Sans (via `next/font`), weights 400/600/800. Titles 24–32px, body 15–16px, labels 13px. Prices always `₹` with tabular figures.
- **Layout:** mobile frame max-width 430px centred on desktop with a soft shadow; bottom nav with 5 tabs: Home, Plan, Ask, Pool, Me. Ops/admin pages use full desktop width.
- **Components (owner Aayush):** Button (primary/secondary/ghost), Card, Chip (diet tags, filters), PriceTag (struck MRP + final), SavingsBadge (green "You save ₹X"), BottomSheet, Toast, Skeleton, EmptyState, Stepper (order status), OTPDisplay, Timer (pool/window countdown), ProgressRing (milestones), Avatar stack (pool/squad members), StatTile (ops), Tabs, Modal.
- **Rules:** every money figure is computed from integer paise; every screen has loading, empty and error states; tap targets ≥ 44px; motion respects `prefers-reduced-motion`; no Swiggy logo files — use the wordmark text "Swiggy Campus" in our type.

## 7. Data model (Supabase)

All money columns are **integer paise**. All times are `timestamptz` (IST shown in UI).

| Table | Key columns |
| --- | --- |
| `users` | id, name, year (1–4), residence_type (`family`, `hostel_mess`, `hostel_no_mess`, `pg_meals`, `pg_no_meals`, `flat`), diet (`veg`,`jain`,`egg`,`nonveg`,`vegan`,`other`), protein_goal bool, hostel_id, student_verified bool, persona_key |
| `hostels` | id, name, lat, lng, residents, drop_point_id |
| `drop_points` | id, name, kind (`shelf`,`locker`), lat, lng, capacity, staffed bool |
| `kitchens` | id, name, fssai_number, licence_tier (`basic`,`state`), status (`applied`,`audit`,`trial`,`live`,`paused`), daily_cap, rating |
| `dishes` | id, source (`swiggy`,`kitchen`), swiggy_restaurant_id, swiggy_item_id, kitchen_id, name, price_paise, protein_g, kcal, diet_tags text[], nutrition_source (`label`,`estimate`,`none`), image_hint |
| `plans` | id, name, tier (`basic`,`protein`), meals_per_month, price_per_meal_paise, pass_fee_paise |
| `subscriptions` | id, user_id, plan_id, status (`active`,`paused`,`cancelled`), starts_on, ends_on |
| `plan_meals` | id, subscription_id, date, slot (`lunch`,`dinner`), dish_id, status (`planned`,`skipped`,`late_skip`,`delivered`,`missed`), skipped_at |
| `wallet_ledger` | id, user_id, amount_paise (+/−), kind (`skip_credit`,`late_skip_credit`,`redeem_food`,`redeem_dineout`,`boost`,`expire`,`refund`), ref_id, expires_at, created_at |
| `windows` | id, drop_point_id, slot_at, cutoff_at, status (`open`,`closed`,`cancelled`,`dispatched`,`delivered`), min_orders (default 8) |
| `window_orders` | id, window_id, user_id, restaurant_id, cart_snapshot jsonb, amount_paise, status |
| `rider_runs` | id, window_id, batch_ref, rider_name, status (`offered`,`accepted`,`pickup`,`enroute`,`dropped`,`cancelled`), guaranteed_pay_paise, orders_count, started_at, dropped_at |
| `shelf_bags` | id, drop_point_id, order_ref, user_id, otp, status (`waiting`,`collected`,`expired`), placed_at, collected_at |
| `pools` | id, host_id, hostel_id, restaurant_id, expires_at, status (`open`,`locked`,`placed`,`cancelled`,`solo`), tier |
| `pool_members` | pool_id, user_id, alias, items jsonb, amount_paise, paid bool |
| `squads` | id, host_id, dineout_restaurant_id, slot_at, status (`forming`,`booked`,`seated`,`billed`,`settled`,`cancelled`), deposit_per_head_paise, bill_paise, discount_pct |
| `squad_members` | squad_id, user_id, is_student bool, share_paise, paid bool, arrived bool |
| `milestones` | id, user_id, kind, progress, target, reward_text, unlocked_at |
| `reel_matches` | id, user_id, input_kind (`screenshot`,`link`,`caption`), outcome (`same_restaurant`,`nearby_match`,`dineout`,`recipe`,`no_food`,`unsure`), dish_name, restaurant_name, confidence, created_at (no images stored) |
| `eval_runs` | id, run_at, total, invented_dish_rate, violation_rate, success_rate, avg_tool_calls, avg_latency_ms, cost_paise, report jsonb |
| `clubs` / `club_orders` (P2) | club budget, treasurer_id, order status, approval, invoice meta |

## 8. API endpoints (end to end)

All endpoints return `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. Request/response shapes live in `src/contracts/<domain>.ts` as zod schemas. Demo persona is sent as header `x-persona: riya|kabir|meera|ops|admin` (default `riya`).

### 8.1 Swiggy gateway — Pruthvi (`/api/swiggy/*`, `/api/auth/swiggy/*`)

| Method | Path | Purpose | MCP tool(s) behind it |
| --- | --- | --- | --- |
| GET | `/api/swiggy/status` | `{ mode: 'mock'|'live', connected, tools[] }` | `tools/list` |
| GET | `/api/auth/swiggy/login` · `/callback` | OAuth 2.1 + PKCE connect, token kept server-side | — |
| GET | `/api/swiggy/restaurants?query&lat&lng` | Restaurant search | `search_restaurants` |
| GET | `/api/swiggy/restaurants/:id/menu` | Menu by category | `get_restaurant_menu` |
| GET | `/api/swiggy/menu-search?query&lat&lng` | Dish search | `search_menu` |
| GET/POST/DELETE | `/api/swiggy/cart` | Read / update / flush cart | `get_food_cart`, `update_food_cart`, `flush_food_cart` |
| GET | `/api/swiggy/coupons` · POST `/api/swiggy/coupons/apply` | Coupons | `fetch_food_coupons`, `apply_food_coupon` |
| GET | `/api/swiggy/payment-options` | Payment methods | `get_payment_options` |
| POST | `/api/swiggy/orders` | Place order, needs `confirmToken`; real only if `ALLOW_REAL_ORDERS=true` | `place_food_order`, `check_payment_status`, `confirm_order` |
| GET | `/api/swiggy/orders/:id` · `/track` | Order details / live status | `get_food_order_details`, `track_food_order`, `get_food_delivery_status` |
| GET | `/api/swiggy/orders` | Order history (Wrapped) | `get_food_orders` |
| GET | `/api/swiggy/dineout/restaurants?query&lat&lng` | Dineout search | `search_restaurants_dineout` |
| GET | `/api/swiggy/dineout/restaurants/:id/slots?date&guests` | Slots | `get_available_slots` |
| POST | `/api/swiggy/dineout/book` | Book table | `book_table` (or `create_cart` for paid deals) |
| GET | `/api/swiggy/instamart/search?query` · POST `/api/swiggy/instamart/cart` | Recipe cart | Instamart tools discovered via `tools/list` |

### 8.2 AI — Pruthvi (`/api/ai/*`)

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/ai/concierge/parse` | Sentence → `ConstraintCard` (people, budget incl. fees, diet[], protein, deliverBy, location) + clarifying question if needed |
| POST | `/api/ai/concierge/plan` | Constraints → grounded cart proposal(s), per-person shares, `confirmToken`, explanation, violations=[] |
| POST | `/api/ai/reel` | multipart image or `{ link, caption }` or `{ dish }` or `{ seen }` (an earlier reading, to change a filter without the AI), optional `diet` and `healthier` → `ReelMatch` (outcome, dish, restaurant, nearby options, dineout option, recipe cart, dishes that fit the diet, healthier dishes) |
| POST | `/api/ai/transcribe` | multipart `audio` (≤2 MB) and `lang` → `{ text }`. Only for browsers without working speech recognition; the recording is not stored |
| GET | `/api/ai/evals/latest` | Latest `eval_runs` row + per-case results |
| POST | `/api/ai/evals/run` | Runs suite (dev only; guarded by `EVALS_ENABLED`) |

### 8.3 Pass engine, data, economics — Arpita

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/me` · PATCH `/api/me` | Current persona profile, preferences (diet, protein goal) |
| GET | `/api/demo/personas` | Persona list for the switcher |
| GET | `/api/plans` | Basic and Protein tiers with prices |
| POST | `/api/subscriptions` · GET `/api/subscriptions/me` · PATCH `/api/subscriptions/me` | Subscribe, read, pause/resume/cancel |
| GET | `/api/plan-week?week=YYYY-Www` | Next week's slots and picks |
| POST | `/api/plan-week/picks` | Save swipe picks `{ date, slot, dishId }[]` |
| POST | `/api/meals/:id/skip` | Skip: ≥12h → 100% credit, <12h → 50% |
| GET | `/api/wallet` · `/api/wallet/ledger` | Balance (non-cashable), ledger, expiring soon |
| POST | `/api/wallet/redeem` | `{ target: 'food'|'dineout', orderAmountPaise, guests }` → max 50% cover, +20% boost on Dineout with 3+ guests |
| GET | `/api/dishes/ranked?diet&maxPrice&meal=true` | Protein per ₹10 ranking, exclusions with reasons |
| GET | `/api/wrapped?month=YYYY-MM` · `/api/milestones` | Monthly stats, milestone progress |
| GET | `/api/economics?scenario=solo|pass|window|pool` | Unit economics breakdown (constants file) |
| GET | `/api/ops/dashboard` | Batches today, on-time %, skip rate, subscribers, contribution |
| GET/POST/PATCH | `/api/kitchens` | Kitchen list, onboarding states (P2) |
| GET | `/api/admin/campus-report?month` | Counts only, no names (P2) |

### 8.4 Ordering and logistics — Shreyas

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/checkout` | Orchestrates: validate cart via gateway → confirm token → place → create `shelf_bags` if delivery is to a drop-point |
| GET | `/api/windows?date` · GET `/api/windows/:id` | Today's Drop Windows (1 PM, 5 PM, 11 PM exam-only) |
| POST | `/api/windows/:id/orders` | Join window with cart; rejected after cutoff (offer next window) |
| POST | `/api/windows/:id/close` | Cutoff job (demo button): min-8 check → cancel or consolidate tickets → create rider run |
| GET | `/api/drop-points/:id` · `/shelf` | Shelf bags, statuses |
| POST | `/api/drop-points/:id/collect` | `{ otp }` → collected / wrong OTP / expired |
| GET | `/api/rider-runs` · POST `/api/rider-runs/:id/advance` | Simulated run states, guaranteed pay, ₹/hour |
| POST | `/api/pools` · GET `/api/pools/nearby` · GET `/api/pools/:id` | Open pool, list, detail |
| POST | `/api/pools/:id/join` · `/leave` · `/close` | Join with items + pay share, host handover, timer end |
| POST | `/api/squads` · `/api/squads/:id/join` · `/book` · `/arrive` · `/bill` · `/pay-share` | Squad Table lifecycle |
| POST/GET | `/api/clubs/orders` (P2) | Bulk order, treasurer approve, invoice export |

## 9. Business rules (single source; constants in code)

- **Unit economics constants** (`lib/engine/economics/constants.ts`): commission 20%, platform fee ₹14.90 ex-GST (₹17.58 incl.), rider single delivery ₹38, payment 2%, batch run cost = 2 × single delivery, Pass fee ₹99, window fee ₹5. Every number shown on the economics panel must come from this file.
- **Hostel Pass:** slots 1:00–1:30 PM and 8:00–8:30 PM; picks close Wednesday 8 PM; batch needs ≥8 meals per drop-point slot else merge/normal delivery; rider late >20 min → auto credit; shelf hold 45 min.
- **Skip:** ≥12h before slot → 100% credit; later → 50%; 5th skip in a week → suggest smaller plan.
- **Credit:** non-cashable, expires 60 days, covers ≤50% of any order; Dineout boost +20% only with 3+ guests; cash back only on plan cancellation (pro rata).
- **Drop Windows:** cutoffs 12:15 / 4:15 / 10:15 PM; min 8 orders; restaurant cap per window; window fee ₹5 replaces platform fee.
- **Hostel Pool:** 15-min timer; same building/drop-point only; everyone pays upfront; tiers at ₹500 and ₹1,000; max 3 pools/hour/user; alias + block only, never phone numbers.
- **Squad Table:** tiers 4–5: 10% (15% off-peak 3–6 PM weekdays), 6–9: 15% (20%), 10+: 20% (25%); ₹100 deposit/head; only Student-Rewards-verified count; discount on food and soft drinks only.
- **Concierge:** budget includes fees and taxes; dishes must come from tool results in this session; prices only from cart; real order only after explicit confirm and `ALLOW_REAL_ORDERS=true`. A message that is not about food gets a short explanation, never an order card.
- **Voice:** speech only fills in the request. A spoken request with people and budget searches at once; it never places an order. Normally the browser turns speech into text. If it can't, we record up to 20 seconds, send it to Groq through our server and keep nothing. Where neither works the mic is hidden and typing works as before.
- **Diet:** what the student says beats the saved profile diet, which beats the veg default. A saved egg or non-veg diet counts only for an order for one person. The card always shows where the diet came from.
- **Reel to Order:** never store images; store only matched dish/outcome. Every dish shown fits the chosen diet, which starts as the profile's. Changing it holds for the visit and doesn't change the profile.
- **Nutrition:** the restaurant's own numbers win. Otherwise we show a range per portion, marked "Our rough estimate", and nothing for a dish we don't know. Never tell a student to skip a dish: offer a better option next to it, and keep both orderable. This is not medical advice.

## 10. Branching and merge plan

| Branch | Purpose | Who pushes |
| --- | --- | --- |
| `main` | Production (Vercel prod). Only from `test` after the E2E checklist passes | Pruthvi only |
| `test` | Integration (Vercel preview). All PRs land here | PRs from feature branches; Pruthvi merges |
| `feat/aayush-ui` | Domain 1 | Aayush |
| `feat/shreyas-ordering` | Domain 2 | Shreyas |
| `feat/pruthvi-ai-mcp` | Domain 3 (+ day-0 bootstrap) | Pruthvi |
| `feat/arpita-engine` | Domain 4 | Arpita |

Rules: only humans commit and push (AI tools are never authors or co-authors); **only Pruthvi merges** — everyone else raises a PR into `test` and never merges it themselves or pushes to `test`/`main`; pull `test` into your branch every morning; small PRs (one step = one PR); PR title `[D1|D2|D3|D4] step: summary`; at least one teammate reviews; never push directly to `test` or `main`; `contracts/` and `globals.css` changes need a `DECISIONS.md` entry.

## 11. Timeline and dependencies

| Date | Aayush (D1) | Shreyas (D2) | Pruthvi (D3) | Arpita (D4) |
| --- | --- | --- | --- | --- |
| Sat 13 night | — | — | Step 0: bootstrap repo, contracts, branches | — |
| Sun 14 | Tokens, components, shell | Checkout + tracking on mocks | Gateway mock mode by evening; MCP OAuth + live search | Schema, seed, synthetic data |
| Mon 15 | Home, onboarding, swipe | Drop-point shelf, windows | Concierge parse + plan | Plans, subscribe, plan-week, skip |
| Tue 16 | Protein list, Reel UI | Pools, rider runs | Reel to Order, guardrails | Wallet, ranking, economics |
| Wed 17 | Wrapped, polish | Squads, clubs (P2) | Evals + scorecard; live MCP swap | Ops dashboard, kitchens, admin |
| Thu 18 | Integration on `test` (all), concept test with 10 students, bug fixes |
| Fri 19 | Freeze, merge `test` → `main`, production deploy |
| Sat 20 | Record video (2:30) |
| Sun 21–Mon 22 | Buffer, submit |

**What is on hold because of whom (and how to unblock):**

| Waiting on | Who waits | Unblock |
| --- | --- | --- |
| `src/contracts/*` (Step 0) | Everyone | Pruthvi ships Sunday morning; until then use PRD shapes |
| Gateway mock endpoints (`/api/swiggy/*`, mock mode) | Shreyas, Arpita, Aayush | Ready Sunday evening; until then import `fixtures/swiggy/*.json` directly |
| Design system components | Shreyas, Arpita, Pruthvi screens | Ready Sunday evening; until then build with plain Tailwind and swap to components Monday |
| Supabase schema + seed | Shreyas, Arpita APIs | Ready Sunday; until then use in-memory stores behind the same function signatures |
| `/api/dishes/ranked` | Aayush (protein list, swipe filter) | Tuesday; until then rank client-side from fixtures |
| `/api/ai/reel` | Aayush (Reel UI) | Tuesday; until then use `fixtures/ai/reel-*.json` |
| `/api/checkout` | Pruthvi (concierge confirm), Arpita (Pass) | Monday; until then call `/api/swiggy/orders` directly in mock mode |
| Real MCP live mode | Final video | Wednesday; mock mode must keep working as fallback |

## 12. Test plan

### 12.1 Feature acceptance tests (run on `test` before merging to `main`)

| ID | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| T1 | First run | Open `/`, pick persona Riya, set diet veg + protein goal | Lands on Home with Pass card and protein picks |
| T2 | Swipe plan | `/swipe`, swipe right 6, left 3, undo 1 | 6 picks saved; undo restores last card; summary shows 6 |
| T3 | Protein ranking | `/protein?diet=jain&maxPrice=150` | Only Jain-tagged, rated dishes ≤ ₹150, sorted by g per ₹10; excluded count shown |
| T4 | Subscribe | `/plan` → Protein tier → subscribe | Subscription active; plan-week created |
| T5 | Skip early | Skip a meal 20h ahead | +100% credit in wallet ledger |
| T6 | Skip late | Skip a meal 6h ahead | +50% credit, "late skip" label |
| T7 | Wallet redeem cap | Redeem on ₹200 order with ₹300 balance | Max ₹100 applied |
| T8 | Dineout boost | Redeem ₹400 on Dineout with 4 guests | ₹480 value shown; boost line itemised |
| T9 | Concierge happy path | "₹500 for 4, Jain, high protein, gate by 8 PM" | Constraint card → cart within ₹500 incl. fees, all dishes Jain, shares shown |
| T10 | Concierge impossible budget | "₹100 for 4, high protein" | Says it can't; shows best-under-budget + cheapest-that-fits |
| T24 | Voice order | `/ask` → Tap and speak → say "6 log, 150 per head, veg lunch" | Words appear while speaking; cart within ₹900 incl. fees without another tap; nothing is ordered until "Place order" |
| T25 | Saved diet | Persona Meera asks for food without naming a diet | Card shows Jain with "comes from your profile"; every dish is Jain |
| T29 | Not an order | Paste program code or random letters into `/ask` | "That doesn't look like a food order" with an example; no order card |
| T11 | Grounding | Force mock LLM to name a non-existent dish | Dish removed before display; logged |
| T12 | Real order guard | Place order with `ALLOW_REAL_ORDERS=false` | Simulated order id, banner "demo order" |
| T13 | Reel same place | Upload fixture screenshot of a restaurant on Swiggy | Outcome `same_restaurant`, dish opens |
| T14 | Reel far away | Upload Delhi reel fixture | `nearby_match`, original saved to Eatlist |
| T26 | Reel diet filter | Kabir: butter chicken reel → tap Veg, then Vegan | Paneer Butter Masala, then vegan dishes; no chicken left on screen, no second upload |
| T27 | Reel better option | Same reel → "Eating healthy? See a better option" | Up to two lighter dishes with the reason; calories and macros as ranges; Butter Chicken can still be ordered |
| T28 | Voice without browser support | Open `/ask` in Firefox or Brave, or block the browser's speech service → speak | "Say it now", then the same cart as T24. No "internet" error |
| T15 | Drop window cutoff | Join 1 PM window after cutoff | Rejected, next window offered |
| T16 | Window under minimum | Close window with 5 orders | Cancelled; orders → normal delivery, fee waived |
| T17 | Shelf collect | Enter correct OTP / wrong OTP / after 45 min | Collected / error / expired |
| T18 | Pool solo | Open pool, nobody joins, timer ends | Host offered solo or free cancel |
| T19 | Pool payment fail | Member payment fails | Member's items dropped; pool continues |
| T20 | Squad no-shows | 6 join, 4 arrive | Tier recalculated to 4–5 band |
| T21 | Economics panel | `/ops/economics` | Solo ₹110 meal −₹3.3; Pass batch +₹16; ₹90 window +₹16.1 |
| T22 | Evals | `npm run evals` | Report saved; scorecard shows invented-dish rate and violations |
| T23 | Mock fallback | Kill network / `SWIGGY_MODE=mock` | Every page still works with fixtures |

### 12.2 Final workflow (E2E smoke, Playwright, `tests/e2e/demo-flow.spec.ts`)
Persona Riya → onboarding → subscribe Protein tier → swipe 6 meals → skip one (credit appears) → Ask concierge group cart → confirm (mock order) → track → shelf collect with OTP → wallet shows balance → `/ops/economics` renders. Must pass on `test` before merging to `main`.

## 13. Environment variables (`.env.example`)

```
# Swiggy
SWIGGY_MODE=mock                 # mock | live
SWIGGY_MCP_FOOD_URL=https://mcp.swiggy.com/food
SWIGGY_MCP_DINEOUT_URL=https://mcp.swiggy.com/dineout
SWIGGY_MCP_INSTAMART_URL=https://mcp.swiggy.com/im
SWIGGY_OAUTH_REDIRECT_URL=http://localhost:3000/api/auth/swiggy/callback
ALLOW_REAL_ORDERS=false          # true only on the recording machine, for one order

# AI
AI_PROVIDER=gemini               # gemini | anthropic
AI_MODEL=                        # set to a current vision-capable model id
GEMINI_API_KEY=
ANTHROPIC_API_KEY=
EVALS_ENABLED=false

# Database
DB_MODE=memory                   # memory | supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=       # server only, never in client code

# Campus
CAMPUS_NAME=TSEC
CAMPUS_LAT=19.0646               # replace with exact gate coordinates
CAMPUS_LNG=72.8355
```

## 14. Success metrics shown in the prototype

Subscribers per hostel · meals per subscriber · skip rate · credit redeemed within 30 days · on-time drop % · contribution per meal / per order (solo vs batched) · pool join rate · concierge task success + invented-dish rate · reel share-to-order conversion.

## 15. Risks

| Risk | Mitigation |
| --- | --- |
| Swiggy MCP OAuth/rate limits block demo | Mock mode is the default; record a clean live run on Wed 17 as backup footage |
| Merge conflicts on shared files | Folder ownership; contracts change only with DECISIONS entry; daily pull from `test` |
| AI behaves differently on camera | Fixed demo script, eval suite run before recording, deterministic temperature 0 |
| Real order mistakes | `ALLOW_REAL_ORDERS=false` everywhere except one machine, one order |
| Over-scope | P0 first; P1/P2 only after P0 is green on `test` |
| Publishing rules | Repo private; no public posts of the prototype (competition rule) |
