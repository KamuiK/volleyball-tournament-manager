# Volleyball Tournament Manager — WP-04 handoff

Last updated: 11 December 2026

## Purpose

Read this file first when continuing WP-04 in a new work-package thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01 — Repository, tooling, and environment setup: complete.
- WP-02A — UI/UX design foundation: complete; 6 November 2026.
- WP-02 — Database schema and migrations: complete; 6 November 2026.
- WP-03 — Organizer authentication and authorization: complete; 10 November 2026.
- WP-04 — Tournament setup: teams, groups, and courts: in progress; not complete.
  - Checkpoint commit 4427cba (10 November 2026): "feat: checkpoint WP-04 tournament setup pending verification".
  - WP-04-UI-A checkpoint b1ff6a2 (11 November 2026): isolated organizer setup state and feedback.
- UI design specification: approved 11 December 2026 in `docs/12-ui-design-spec.md`.
- WP-05 and later: not started; separate approval required.

WP-03 completion and verification limitations are recorded in `docs/10-sprint-plan.md`, together with the WP-04 progress record. Verify the current branch, commit, working-tree state, and `origin/main` before proceeding; do not assume local changes have been committed or pushed.

## Outstanding WP-04 items

Per the b1ff6a2 checkpoint, WP-04 cannot be marked complete until these are done and reviewed:

- Preparation-state manual verification, which was deferred because the current development tournament has already started.
- Authenticated organizer E2E coverage.
- Three database-gated checks that must run against an approved development-only database. Never count skipped database checks as passing.
- Review of the exact quality-gate outcomes: lint, typecheck, tests, build, and E2E.

Further WP-04 sub-packages discussed in project threads, such as a compact-row UI package or an early reset package, are not recorded in the repository. Confirm their status and approval before starting any of them.

## Workflow and approval gates

1. Read `AGENTS.md`, this file, and the relevant product, functional, schema, and UI documents, including `docs/11-ui-ux-design-foundation.md` and `docs/12-ui-design-spec.md`.
2. Inspect the current repository state, including uncommitted changes. Verify WP-04 status against `docs/10-sprint-plan.md`. Report discrepancies before planning.
3. Present a focused plan for the remaining WP-04 work: exact files and tests, data/migration impact, and unresolved decisions.
4. Wait for explicit approval before editing application files or adding dependencies. This handoff is not implementation approval.
5. Keep WP-04 within tournament setup. Obtain separate approval for any scope expansion, dependency addition, or schema/migration change.
6. After implementation, report exact quality-gate outcomes and manual checks. Do not mark WP-04 complete or advance the handoff until implementation and verification have been reviewed.
7. Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## WP-04 scope

- Goal: organizer setup for the one current tournament: team names, assignment to two groups, named courts, setup validation, and the explicit Start group stage action.
- Complexity: M.
- Dependencies: WP-02 database schema and migrations, WP-02A UI/UX design foundation, and WP-03 organizer authentication and authorization.
- Existing stories: `US-01` — Prepare teams and groups; `US-02` — Manage courts. Primary requirement: `FR-01` — Current tournament and setup. Apply the mobile-first and practical accessibility requirements in `docs/04-non-functional-requirements.md` and the tournament setup specification in `docs/11-ui-ux-design-foundation.md`.

### Approved behavior

- Expose one current tournament only. Do not add tournament selection, multiple active tournaments, history, or archive behavior.
- Support 10, 11, or 12 team names, two consistently identified groups, and only group-size splits of 5+5, 5+6, or 6+6.
- Require every team to belong to exactly one group and enforce valid group sizes before starting the group stage.
- Team records contain team names only. Preserve the schema's case-insensitive uniqueness constraint for team names.
- Support named courts. Require nonempty, distinguishable court names and preserve the schema's case-insensitive court-name uniqueness constraint.
- Allow unused courts to be deleted. Block deleting a court with an active assignment, and preserve recorded court names on completed matches.
- Require at least one named court and valid team/group setup before the explicit Start group stage action.
- Protect every organizer server action or handler with the reusable server-side boundary in `src/auth/authorization.ts`; UI visibility or a page redirect alone is insufficient.
- Keep existing public pages anonymous and read-only.

### Boundaries

- Do not implement round-robin match generation or stable pairing order; those belong to WP-05.
- Do not implement court assignment, public upcoming games, scoring, standings, later stage transitions, knockout progression, resets, public updating, or deployment unless a separate approval covers a specific sub-package.
- Use the existing schema and migration chain. No schema or migration change is authorized or expected for WP-04. If implementation appears to require one, stop, explain the impact, and obtain approval first.
- Preserve the existing database constraints, particularly the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior. Do not target a production database.
- Use the existing English UI and responsive setup layout, labels, visible focus, and text error feedback. Do not claim WCAG conformance.
- Do not use real tournament data or expose secrets, credentials, or private configuration.

## UI design reference

- The approved visual design for the setup screen and the group-matches screen is recorded in `docs/12-ui-design-spec.md`. It governs visual values (tokens, sizes, radii, components, layouts) wherever it differs from `docs/11-ui-ux-design-foundation.md` or the target sizes in NFR-02. It never changes business rules.
- The Figma Make output on branch `figma/jungle-boots-848c` is a visual reference only. Do not copy its mock data, mock behavior, or generated structure.
- The current WP-04 UI predates this design. Applying the design to it is a UI change that needs its own approved scope, plan, and tests. Do not combine it with the verification work above without approval.

## Relevant repository context

- `src/db/schema.ts` contains tournaments, teams, groups, team-group membership, courts, matches, and assignments. It includes the one-current-tournament partial unique index, case-insensitive team/court name indexes, and one-group-per-team primary key.
- `src/db/index.ts` is the existing database client. Migration files and the deferred court-assignment constraint are under `drizzle/`.
- Organizer authentication and the server-only authorization helper were introduced for WP-03; reuse them.
- Routes use `app/`; shared source code uses `src/`. Unit tests are under `tests/unit/`, E2E tests under `tests/e2e/`, and Playwright configuration is at the repository root.
- `docs/02-personas-and-use-cases.md`, `docs/03-functional-requirements.md`, `docs/04-non-functional-requirements.md`, `docs/05-open-questions.md`, `docs/10-sprint-plan.md`, `docs/11-ui-ux-design-foundation.md`, and `docs/12-ui-design-spec.md` are the detailed scope references.

## Decisions to confirm against the implementation

These were open when WP-04 was first handed off. The checkpoint implementation may already have settled some of them. Confirm each against the code, and record the outcome before closing WP-04.

- **Initial current tournament creation and name:** the schema requires a tournament `name`. Confirm how the implementation creates or initializes the current tournament and whether the name is acceptable.
- **Team-name ambiguity and safe editing boundaries:** `P2-07` remains open. Confirm the validation feedback and which edits are allowed once play has started.
- **Start group stage versus WP-05 pairings:** confirm that WP-04 only validates and changes the tournament stage, with pairings generated in WP-05.
- **Court edits after stage start:** confirm the setup editing boundary is consistent with `P2-07`, the active-assignment deletion rule, and preservation of completed-match court names.
- **Existing current-tournament row:** confirm behavior when no current tournament exists, without creating multiple current tournaments or seeding production.

## Expected verification areas

- Unit coverage for team-count/group-size validation, complete group membership, required courts, name validation, and setup readiness.
- Direct server-action/handler coverage for anonymous, authenticated-but-unauthorized, and authorized organizer access.
- Database checks against an approved development-only database for relevant uniqueness, deletion, and preservation constraints; never count skipped database checks as passing.
- E2E coverage for the setup flow, validation feedback, active-court deletion blocking, explicit start behavior, mobile layout, and continued public anonymous access, within the agreed WP-04/WP-05 boundary.
- Run the repository quality gates and report exact outcomes. Any manual checks not performed must be labeled not performed.

## Ready-to-use prompt

```text
# Volleyball Tournament Manager — Phase 4 — WP-04: Tournament setup (continuation)

Read AGENTS.md and inspect the current repository state, including uncommitted changes.
Read docs/next-work-package.md, docs/10-sprint-plan.md, docs/11-ui-ux-design-foundation.md, and docs/12-ui-design-spec.md. Confirm WP-04 is in progress with the 4427cba checkpoint and the WP-04-UI-A checkpoint b1ff6a2, and that WP-01, WP-02A, WP-02, and WP-03 are complete. If repository state or the handoff disagrees, stop and report the discrepancy.

Task: Complete the outstanding WP-04 verification (preparation-state manual verification, authenticated organizer E2E coverage, and the three database-gated checks).

First, do not modify files or install dependencies. Present a concise plan, exact files and tests, data/migration impact, and the status of the decisions listed under "Decisions to confirm against the implementation". Wait for explicit implementation approval.

After approval, change only what the outstanding items require. Do not apply the new visual design in this task. Reuse the WP-03 server-side authorization helper. Preserve the existing schema and migration behavior. Never use production data or expose secrets. Run the required quality gates and report exact outcomes, skipped checks, manual checks, and remaining limitations. Do not mark WP-04 complete, update the handoff, stage, commit, or push until completion is reviewed and separately approved.
```

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the requested plan. Do not edit files or begin implementation until I explicitly approve the plan.
