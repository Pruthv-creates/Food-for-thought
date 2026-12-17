# Swiggy Campus

Prototype for Swiggy Food for Thought 2.0 by Aayush, Shreyas, Pruthvi and Arpita. Keep this repository **private** until Swiggy approves any public sharing (competition rule).

- `PRD.md`: what we build (source of truth)
- `DECISIONS.md`: every change to the plan, by people or AI tools
- `PROMPTS.md`: step-by-step prompts per person
- `AGENTS.md` / `CLAUDE.md` / `GEMINI.md`: rules AI tools read automatically

## Setup (each teammate)

```bash
git clone https://github.com/Pruthv-creates/Food-for-thought.git
cd Food-for-thought
git checkout feat/<your-name>-<domain>     # see branch table below
npm install
cp .env.example .env.local                  # mock mode works with no keys
npm run dev                                 # http://localhost:3000
```

Checks before every PR: `npm run lint && npm run typecheck && npm test`

## Branches

| Branch | Owner | Purpose |
| --- | --- | --- |
| `main` | Pruthvi only | Production |
| `test` | PRs from everyone, merged by Pruthvi | Integration |
| `feat/aayush-ui` | Aayush | Design system and student screens |
| `feat/shreyas-ordering` | Shreyas | Ordering and campus logistics |
| `feat/pruthvi-ai-mcp` | Pruthvi | AI and Swiggy MCP |
| `feat/arpita-engine` | Arpita | Hostel Pass engine, data, economics |

## Daily rules

1. Every morning: `git pull origin test` into your branch.
2. One prompt step = one PR from your branch into `test`, titled `[D1|D2|D3|D4] step: summary`.
3. **Only Pruthvi merges.** Raise the PR and stop there: never merge a PR yourself, never push to `test` or `main`.
4. **Only humans commit and push.** AI tools never commit, push, merge or appear as author or co-author.
5. Edit only your own folders. Contracts, `globals.css` and migrations change only with a `DECISIONS.md` entry.
6. Never commit `.env.local` or `.mcp-token.json`.

## Folder ownership

| Path | Owner |
| --- | --- |
| `src/components/ui`, `src/app/(student)/home·swipe·protein·wrapped·reel·me`, `src/lib/client` | Aayush |
| `src/lib/logistics`, `src/app/(student)/checkout·orders·drop·pool·squad·windows`, `src/app/api/checkout·windows·drop-points·rider-runs·pools·squads·clubs` | Shreyas |
| `src/lib/swiggy`, `src/lib/ai`, `src/app/api/swiggy·ai·auth`, `src/app/(student)/ask`, `src/app/evals`, `fixtures/swiggy`, `scripts/run-evals.ts` | Pruthvi |
| `src/lib/engine`, `src/lib/db`, `supabase/`, `src/app/api/me·plans·subscriptions·plan-week·meals·wallet·dishes·wrapped·milestones·economics·ops·kitchens·admin·demo`, `src/app/(student)/plan·wallet`, `src/app/ops`, `src/app/admin`, `scripts/generate-synthetic.ts` | Arpita |
| `src/contracts`, `src/lib/api`, `src/app/layout.tsx`, `src/app/globals.css` | Shared (change via DECISIONS.md) |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Playwright smoke test (run `npx playwright install` once) |
| `npm run evals` | AI eval suite (step P3.6) |
| `npm run synth` | Synthetic data (step P4.1) |
