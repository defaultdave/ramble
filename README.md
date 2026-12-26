```
                                  |>
          *             .        /\           \  |  /       .
                                /  \        -- (   ) --
     .           /\            / .. \          /  |  \
                /  \     /\   /  :   \                    *
       *       /    \   /  \ /   :    \    /\
              /  ..  \ /    \   .:     \  /  \       /\
     /\      / .:  :. \      \ :        \/    \     /  \
    /  \    /.:      :.\      .:         \     \   /    \
 __/    \__/:          :\____.:___________\_____\_/      \___
       . . :            : . .:  . . . . . . . . . . . .
     you are here --> *

  ____      _     __  __  ____   _      _____
 |  _ \    / \   |  \/  || __ ) | |    | ____|
 | |_) |  / _ \  | |\/| ||  _ \ | |    |  _|
 |  _ <  / ___ \ | |  | || |_) || |___ | |___
 |_| \_\/_/   \_\|_|  |_||____/ |_____||_____|
```

# Ramble

**A marketplace for things worth doing: classes, tours, tastings, and outdoor trips.**

Ramble is a demo marketplace for bookable experiences. Guests browse, pick a date, and book a spot; hosts manage their sessions and guest lists. No real money moves: checkout runs on a fake payment gateway.

The site is also an experiment. It is built to prove two things with one project:

1. **A planning method.** Plan a real project end to end, freeze a dated estimate before any code is written, build it, and then publish where the plan was wrong.
2. **A one-person team with AI agents.** One owner makes the decisions; agents research, write code, review, and test. Every unit of work is routed to an agent, to the owner, or to both, and the actual time is logged against the estimate.

## Where the trail is today

| Phase | What happened | When |
|---|---|---|
| P0 Setup | Repo, project manager agent, build plan | Sep 28 |
| P1 Discovery and PRD | 78 requirements, signed off | Oct 18 |
| P2 Research and ADRs | 10 architecture decisions accepted | Oct 18 |
| P3 Design | Mobile-first flow and error states in Figma, signed off | Oct 18 |
| P4 Plan | Seven planning artifacts, frozen at tag `plan-frozen-2026-10-20` | Oct 20 |
| **P5 Build** | **In progress** | **From Oct 20** |
| P6 Write-up | Where the plan was wrong, and why | After the build |

On November 10 the goal changed: Ramble is now the owner's testing site, an MVP-complete prototype on the fake payment gateway, with no production launch. The frozen forecast stays as it was written, as ranges rather than single dates:

| Milestone | Likely (P50) | Cautious (P90) |
|---|---|---|
| Prototype: a clickable guest flow on seed data | 2026-12-01 | 2026-12-07 |
| Launch scope from the PRD | 2027-03-08 | 2027-03-29 |

Built and on `main`:

- **Guests:** home, browse with filters, category and neighborhood pages, experience pages, Picks, guide and host pages, help, legal, and contact; spot holds, checkout on the fake gateway, and order confirmation; sign-in by email link and an account page; managing (moving or cancelling) a booking; reviews; private session requests.
- **Hosts:** dashboard, experiences, sessions (including cancelling one), guest lists, settings, and staff.
- **Ops:** experiences and availability, hosts, the review queue, sessions, bookings, content editing, support and private requests, review moderation, settings, staff, audit log, and a test console.

Gift redemption and gift checkout are still placeholder pages. How each route tree is put together is mapped in [`src/app/README.md`](src/app/README.md). Live status, decisions, and the roadmap are in [ramble-pm](https://github.com/defaultdave/ramble-pm).

## The planning method

The plan is seven artifacts, each built on the one before it:

1. [Design doc](https://github.com/defaultdave/ramble-pm/blob/main/plan/01-design-doc.md)
2. [Work breakdown](https://github.com/defaultdave/ramble-pm/blob/main/plan/02-work-breakdown.md): 134 units
3. [Complexity and uncertainty scores](https://github.com/defaultdave/ramble-pm/blob/main/plan/03-scores.md): uncertainty is its own axis, and risky unknowns get a spike before an estimate
4. [Dependency graph and critical path](https://github.com/defaultdave/ramble-pm/blob/main/plan/04-dependency-graph.md)
5. [Execution model](https://github.com/defaultdave/ramble-pm/blob/main/plan/05-execution-model.md): who builds what, and at which review tier
6. [Estimate](https://github.com/defaultdave/ramble-pm/blob/main/plan/06-estimate.md): three-point ranges from a simulation, cross-checked against a reference class
7. [Resourcing](https://github.com/defaultdave/ramble-pm/blob/main/plan/07-resourcing.md): staffing options and the dates each implies

Three rules keep it honest:

- **Estimates are ranges.** Never a single date.
- **Freeze before build.** After the freeze tag, plan files are read-only. Reality goes in the [delta log](https://github.com/defaultdave/ramble-pm/blob/main/delta-log.md).
- **Log actuals as units close.** Anything off by more than 25% gets a one-line reason.

## How the work runs

- **`ramble-pm`**, a project manager agent, runs the plan phase by phase, keeps status and decisions current, and hands work to other agents. Its definition is in [`.claude/agents/ramble-pm.md`](.claude/agents/ramble-pm.md).
- **[`docs/plan/units.yaml`](docs/plan/units.yaml)** defines the units (dependencies, estimates, review tier), and each has a GitHub issue. Status and actuals live on [project board #19](https://github.com/users/defaultdave/projects/19).
- **Every build unit carries a scope manifest** (in scope, out of scope, reference code). Review checks the diff against it.
- **Tiered auto-merge** ([ADR 0010](docs/adr/0010-agent-workflow.md)): every unit merges to `main` once every required check passes. A critical-tier unit (anything that could oversell a session or double-charge a guest) also waits for the `human-read` check, which only the owner's approval passes.
- **Decisions stay human.** Requirement sign-off, architecture decisions, the plan freeze, deploys, and changes to the rules themselves are the owner's.

## What it is built with

Decided in the [architecture decision records](docs/adr/README.md):

| Area | Choice |
|---|---|
| Framework | Next.js App Router, Server Components by default, Cache Components on |
| Data | Neon Postgres with Drizzle; row-locked booking holds; an append-only money ledger |
| Payments | A fake gateway for the demo; no real money |
| Search | Server-side filtering with the URL as state; no map at launch |
| Styling | CSS Modules with design tokens from Figma; React Aria for the date picker and dialog |
| Quality | Per-PR Playwright and accessibility checks (axe, Storybook); a nightly smoke run on `main` |
| Hosting | Vercel and GitHub Actions; pushes to `main` and unit branches do not deploy on their own ([deploy runbook](docs/runbooks/vercel-deploys.md)) |
| Content | A small curated set of experiences, plus a generated 400-experience fixture for scale |

Mobile first throughout: designs start at 390 px wide, and CSS uses min-width breakpoints.

## Map of the repo

```
src/
  app/         routes, in four groups (guest, checkout, host, ops), and the API handlers
  components/  UI components and their stories
  lib/         pure logic shared by the app
  server/      server actions, reads, database, jobs, and ports to outside services
tests/         cross-cutting tests and the database harness
e2e/           Playwright specs
tokens/        design tokens exported from Figma
docs/
  product/     PRD, client brief, market scan
  adr/         architecture decisions and the research behind them
  design/      wireframe review, design system plan, tone checklist, Figma library ids
  plan/        units.yaml and the merge desk runbook (the build plan and artifacts are in ramble-pm)
  runbooks/    how to run and operate each part
  seed/        what the seed data has to cover
scripts/       database and seed commands, the merge desk, the nightly agents, and scripts/pm/,
               which publishes the ramble-pm repo (the plan scripts live there, in tools/plan/)
.claude/       the PM and client agents, skills, and code standards
```

## Setup

Needs Node 24 (`.nvmrc`), pnpm 10, and [Bun](https://bun.sh) for the seed and the local database shim. Node 25 no longer bundles Corepack, so install it once with `npm install -g corepack` and then run `corepack enable`; it reads the pinned version from `packageManager` in `package.json`.

```
pnpm install                 # also runs `next typegen`, so route and cache-profile types exist from the first open
docker compose up -d --wait  # local Postgres 17
cp .env.example .env.local   # APP_URL has a default; the two database URLs do not
pnpm db:migrate
SEED_TARGET=local pnpm db:seed   # optional: demo data for home and browse
pnpm db:http                     # second terminal: prints the NEON_HTTP_ENDPOINT line for .env.local
pnpm dev
```

Guest pages read through Neon's HTTP driver, which cannot reach the Docker Postgres, so without `NEON_HTTP_ENDPOINT` home and browse show their error state locally. `pnpm db:http` serves that protocol in front of `DATABASE_URL` (local databases only, port 4444 or `NEON_HTTP_PORT`); paste the address it prints into `.env.local` and restart the app. It works the same under `pnpm build && pnpm start`. See [`docs/runbooks/seed.md`](docs/runbooks/seed.md).

`pnpm build:profile` builds with React's profiler enabled, so DevTools' Profiler works against `pnpm start`; set `REACT_PROFILING=1` on a Vercel deployment to get the same build there (it is slower, so leave it off for production).

The gates CI runs on every PR (`.github/workflows/ci.yml`), each with scripts you can run locally: `pnpm format:check`, `lint`, `typecheck`, `test`, `build`, `knip`, and `e2e` (Playwright; run `pnpm exec playwright install chromium` once); a `db` job that applies the migrations and runs `test:db`; and a `storybook` job that runs `storybook:build` and `storybook:test` (the stories with the a11y gate). `pnpm storybook` starts the dev server. `pnpm smoke` runs the same Playwright suite as `e2e` against the built app; the routes its smoke pass visits are listed in `e2e/routes.ts`. Environment variables are read and validated in one place, `src/server/env.ts`. Import boundaries between `src/app`, `src/components`, `src/lib`, and `src/server` are enforced by `pnpm lint`; `tests/lint-boundaries.test.ts` fails if a rule is weakened. Secrets, and how to rotate them, are in [`docs/runbooks/secret-rotation.md`](docs/runbooks/secret-rotation.md). Logging, error tracking, and how to raise an alert are in [`docs/runbooks/alerting.md`](docs/runbooks/alerting.md). The two-tier Content Security Policy (enforced with a nonce on dynamic routes, report-only on cached ones), the security header set, and `security.txt` are in [`docs/runbooks/security-headers.md`](docs/runbooks/security-headers.md). The browse address grammar, its cache, and its failure state are in [`docs/runbooks/browse.md`](docs/runbooks/browse.md).

## Database

Postgres on Neon through Drizzle, all under `src/server/db/`. `db` (pooled host, `pg` Pool) is the only handle that opens a transaction; `dbRead` (Neon HTTP) is for single reads and never runs a capacity or balance check. Migrations are committed SQL in `src/server/db/migrations/`: change the schema in `src/server/db/schema/`, run `pnpm db:generate`, commit the result, and never `drizzle-kit push` a shared database. A PR never drops or renames a column the deployed code still reads (expand, then contract in a later PR). `pnpm db:migrate` uses the direct host, `pnpm db:check` checks the history, and `pnpm test:db` runs the `*.db.test.ts` files against the local Postgres, each in its own schema (`createFreshDatabase` in `tests/db/harness.ts`). Previews migrate before the build; production is migrated only by the `db-migrate-production` workflow, run by hand.

Preview branches come from the Neon integration for Vercel, which gives each preview deployment its own `preview/<git branch>` database branch and injects its two URLs; the alternative, a GitHub Actions job using Neon's branch actions, would need a Vercel token to hand the URLs to the deployment and would race it, so only the integration creates branches. A GitHub Actions workflow adds what the integration lacks: the 7-day expiry and deleting the branch when the PR merges or closes.

The integration makes a branch's database and URLs only when a deployment is redeployed, so the first build of a new branch has no `DATABASE_URL_UNPOOLED`. The preview build then skips `db:migrate` with a warning instead of failing; redeploy once and it migrates.

## Running the planning scripts

The scripts live in the [ramble-pm](https://github.com/defaultdave/ramble-pm) repo under `tools/plan/`, read `docs/plan/units.yaml` from this checkout, and need [Bun](https://bun.sh) and nothing else. Run them from a ramble-pm checkout that sits beside this one.

```bash
bun tools/plan/critical-path.ts
```

```bash
bun tools/plan/forecast.ts --report estimate
```

`critical-path.ts` prints the critical path through the dependency graph. `forecast.ts` simulates the build with review time as a limited resource; `--report resourcing` and `--report schedule` give the staffing options and the dated schedule.

## Design

Wireframes and the component library are in Figma: [Ramble Core Flow Wireframes](https://www.figma.com/design/tGNKJSWGHyx4UVmpnd5LUp).
