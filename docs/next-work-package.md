# Volleyball Tournament Manager — WP-04 handoff (Step B)

Last updated: 11 December 2026

## Purpose

Read this file first when continuing WP-04 in a new work-package thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03: complete.
- WP-04 — Tournament setup: teams, groups, and courts: in progress; not complete.
  - Checkpoint 4427cba (10 November 2026) and WP-04-UI-A checkpoint b1ff6a2 (11 November 2026).
  - Step A (applying the approved UI design to the setup screen) was implemented on 11 December 2026 and reviewed visually by the product owner. Decisions D9-D17 in `docs/12-ui-design-spec.md` record where the result differs from the earlier spec text. Record the Step A commit SHA and final quality-gate outcomes in `docs/10-sprint-plan.md` once committed.
  - Step B (verification) has not started.
- WP-05 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding; do not assume local changes have been committed or pushed.

## Step A summary (for context)

Step A changed presentation and setup UI behavior only. It kept server actions, authorization, the schema, and migrations unchanged. It added a read-only per-court assigned flag to `loadSetup()` and a shared pure readiness-blocker function (D16). Team and court names now save on Enter or blur (D12), unsaved drafts block Start, and the readiness panel shows named blockers (D14).

## Step B scope — outstanding WP-04 verification

WP-04 cannot be marked complete until these are done and reviewed:

- Preparation-state manual verification against a fresh development setup state. The development tournament must be cleared first, using an approved development-only method. Do not use a production database.
- Authenticated organizer E2E coverage.
- Three database-gated checks that must run against an approved development-only database. Never count skipped database checks as passing.
- Review of the exact quality-gate outcomes: lint, typecheck, tests, build, and E2E.

Further WP-04 sub-packages discussed in project threads, such as a compact-row UI package or an early reset package, are not recorded in the repository. Confirm their status and approval before starting any of them.

## Workflow and approval gates

1. Read `AGENTS.md`, this file, and the relevant product, functional, schema, and UI documents, including `docs/11-ui-ux-design-foundation.md` and `docs/12-ui-design-spec.md`.
2. Inspect the current repository state, including uncommitted changes. Verify WP-04 status against `docs/10-sprint-plan.md`. Report discrepancies before planning.
3. Present a focused plan for the remaining WP-04 work: exact files and tests, data and migration impact, and unresolved decisions.
4. Wait for explicit approval before editing application files or adding dependencies. This handoff is not implementation approval.
5. Keep WP-04 within tournament setup. Obtain separate approval for any scope expansion, dependency addition, or schema or migration change.
6. After implementation, report exact quality-gate outcomes and manual checks. Do not mark WP-04 complete or advance the handoff until implementation and verification have been reviewed.
7. Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Boundaries

- Do not implement round-robin match generation, court assignment, public upcoming games, scoring, standings, later stage transitions, knockout progression, resets, public updating, or deployment unless a separate approval covers a specific sub-package.
- No schema or migration change is authorized or expected. If verification appears to require one, stop, explain the impact, and obtain approval first.
- Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Do not use real tournament data or expose secrets, credentials, or private configuration.
- Do not claim WCAG conformance.

## Decisions to confirm against the implementation

Confirm each against the code and record the outcome before closing WP-04.

- **Initial current tournament creation and name:** the schema requires a tournament `name`. Confirm how the implementation creates or initializes the current tournament and whether the name is acceptable.
- **Team-name ambiguity and safe editing boundaries:** `P2-07` remains open. Confirm the validation feedback and which edits are allowed once play has started.
- **Start group stage versus WP-05 pairings:** confirm that WP-04 only validates and changes the tournament stage, with pairings generated in WP-05.
- **Court edits after stage start:** confirm the setup editing boundary is consistent with `P2-07`, the active-assignment deletion rule, and preservation of completed-match court names.
- **Existing current-tournament row:** confirm behavior when no current tournament exists, without creating multiple current tournaments or seeding production.

## Expected verification areas

- Unit coverage for team-count and group-size validation, complete group membership, required courts, name validation, and setup readiness.
- Direct server-action or handler coverage for anonymous, authenticated-but-unauthorized, and authorized organizer access.
- Database checks against an approved development-only database for uniqueness, deletion, and preservation constraints; never count skipped database checks as passing.
- E2E coverage for the setup flow, validation feedback, active-court deletion blocking, explicit start behavior, mobile layout, and continued public anonymous access, within the agreed WP-04 and WP-05 boundary.
- Run the repository quality gates and report exact outcomes. Any manual checks not performed must be labeled not performed.

## Ready-to-use prompt

```text
# Volleyball Tournament Manager — Phase 4 — WP-04: Tournament setup, Step B verification

Read AGENTS.md and inspect the current repository state, including uncommitted changes.
Read docs/next-work-package.md, docs/10-sprint-plan.md, docs/11-ui-ux-design-foundation.md, and docs/12-ui-design-spec.md. Confirm WP-04 is in progress, Step A (UI design) is implemented, and WP-01, WP-02A, WP-02, and WP-03 are complete. If repository state or the handoff disagrees, stop and report the discrepancy.

Task: Complete the outstanding WP-04 verification: preparation-state manual verification, authenticated organizer E2E coverage, and the three database-gated checks.

First, do not modify files or install dependencies. Present a concise plan, exact files and tests, data and migration impact, how a fresh development setup state will be obtained, and the status of the decisions listed under "Decisions to confirm against the implementation". Wait for explicit implementation approval.

After approval, change only what the outstanding items require. Reuse the WP-03 server-side authorization helper. Preserve the existing schema and migration behavior. Never use production data or expose secrets. Run only database-gated checks against the approved development-only database. Run the required quality gates and report exact outcomes, skipped checks, manual checks, and remaining limitations. Do not mark WP-04 complete, update the handoff, stage, commit, or push until completion is reviewed and separately approved.
```

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the requested plan. Do not edit files or begin implementation until I explicitly approve the plan.
