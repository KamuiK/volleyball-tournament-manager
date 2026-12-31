# Project overview and status

Last updated: 12 December 2026

## Project

Volleyball Tournament Manager is a mobile-first web application for managing one current amateur mixed-volleyball tournament. It will support teams, groups, courts, match assignments, completed-match results, standings, knockout progression, and public read-only views.

The MVP supports 10–12 teams in two groups, with manual court assignment and result entry from paper score sheets. Public visitors can view upcoming assigned games, results, standings, and the bracket without an account.

## Approved architecture

- Next.js App Router
- TypeScript with strict mode
- Neon PostgreSQL
- Drizzle ORM
- Next.js Server Actions
- Auth.js
- Vitest
- Playwright
- Vercel hosting
- Public GitHub repository
- Existing Cloudflare-managed domain

The application is English-only at launch. Public pages are read-only. Organizer mutations, resets, settings, and stage transitions require server-side authorization.

## Current status

| Area | Status |
|---|---|
| Phase 1 requirements and MVP scope | Approved |
| Phase 2 architecture | Approved |
| Phase 3 work-package planning | Approved |
| WP-01 repository and local foundation | Complete |
| WP-02A UI/UX design foundation | Complete; 6 November 2026 |
| WP-02 database schema and migrations | Complete; 6 November 2026 |
| WP-03 organizer authentication and authorization | Complete; 10 November 2026 |
| WP-04 tournament setup | Complete; 12 December 2026 (commits 4427cba, b1ff6a2, ec0f6bb, 4b92d23, 4866be5) |
| WP-05 group pairings and stable round-robin order | Complete; 12 December 2026 (PR #1, merge commit 47b1824) |
| WP-06 court assignment and public upcoming games | Next; planning only, approval required before implementation |
| UI design specification | Approved 11 December 2026 (decisions D9–D17 added); see docs/12-ui-design-spec.md |
| Public deployment | Not started |

WP-03 added GitHub OAuth through Auth.js v5, restricted organizer access to the configured GitHub username allowlist, and used JWT sessions with a reusable server-side authorization helper. Public access remains anonymous. The implementation uses the exact dependency pin `next-auth@5.0.0-beta.32` and did not change the database schema or migrations. Verification details and limitations are recorded in `docs/10-sprint-plan.md`.

WP-04 was declared complete by the product owner on 12 December 2026. It delivered the organizer setup screen for teams, groups, and named courts with the approved UI design (Step A, ec0f6bb), a court-rename fix (4b92d23), and an authenticated organizer E2E suite with a fail-closed development database guard (4866be5). Details and limitations are in `docs/10-sprint-plan.md`.

WP-05 was merged on 12 December 2026. Starting the group stage now generates and stores all group matches in one transaction (circle-method round robin, Groups A and B interleaved), and an organizer-only page at `/organizer/group-matches` shows them by round, including byes for five-team groups. GitHub Actions now runs only the database-free E2E tests (`npm run test:e2e:ci`); the authenticated E2E suite remains local-only. See the WP-05 completion record in `docs/10-sprint-plan.md`.

The approved Figma Make designs for the setup and group-matches screens are recorded in `docs/12-ui-design-spec.md`. Where that document differs from earlier visual decisions, it governs. Business rules are unchanged.

## WP-01 results

WP-01 established the repository baseline and local development foundation.

### Completed

- Created the initial GitHub commit with the approved Phase 1 documentation, WIP README, and .gitignore.
- Created a minimal Next.js App Router application with TypeScript.
- Enabled TypeScript strict mode.
- Added ESLint and Prettier.
- Added Vitest and Playwright.
- Added an accessible home page identifying the Volleyball Tournament Manager.
- Added a Vitest smoke test for the home page.
- Added a Playwright smoke test that loads the home page and checks the application heading.
- Added AGENTS.md with repository and AI-coding-agent conventions.
- Added .env.example with placeholder environment-variable names only.
- Added a GitHub Actions workflow for pushes and pull requests targeting main.
- Configured the project for Vercel compatibility.

### Verification results

| Check | Result |
|---|---|
| ESLint | Passed |
| TypeScript typecheck | Passed |
| Vitest unit smoke test | Passed: 1 test |
| Playwright E2E smoke test | Passed: 1 test |
| Production build | Passed |
| Initial documentation commit | Pushed to main |
| Foundation commit | Pushed to main |

### Security follow-up

The initial dependency installation reported 11 npm audit findings: 8 moderate, 1 high, and 2 critical. The critical and high findings are in development and build tooling, not in the current production runtime:

- `tinypool` critical findings are associated with the Vitest test runner.
- `@vitest/mocker` moderate findings are associated with Vitest.
- `postcss` high findings are associated with Next.js build dependencies.
- `minimatch` moderate findings are associated with TypeScript ESLint tooling.

`npm audit fix --force` was intentionally not run during WP-01 because it would require breaking upgrades to Next.js 16 and Vitest 5.

Done in WP-12 on 31 December 2026 (D-37); see the record in `docs/10-sprint-plan.md`. The original plan was:

Before public deployment in WP-12, perform a dedicated dependency-security upgrade and verify:

```bash
npm install next@latest react@latest react-dom@latest eslint-config-next@latest
npm install -D vitest@latest @vitejs/plugin-react@latest
npm audit
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

The `esbuild` and `fsevents` install scripts were explicitly approved for this project.

## Next work package

WP-06 — Court assignment and public upcoming games — is in progress; Step B is next. A package starts when the product owner names it (D-32). See `docs/next-work-package.md`.

## Repository links

- Repository: https://github.com/KamuiK/volleyball-tournament-manager
- Product brief: docs/01-product-brief.md
- Personas and use cases: docs/02-personas-and-use-cases.md
- Functional requirements: docs/03-functional-requirements.md
- Non-functional requirements: docs/04-non-functional-requirements.md
- Open questions and decisions: docs/05-open-questions.md
- Sprint plan: docs/10-sprint-plan.md
- UI/UX design foundation: docs/11-ui-ux-design-foundation.md
- UI design specification: docs/12-ui-design-spec.md
- Deployment runbook: docs/13-deployment.md
