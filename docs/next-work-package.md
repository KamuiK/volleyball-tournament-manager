# Volleyball Tournament Manager — WP-04 close-out handoff

Last updated: 11 December 2026

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03: complete.
- WP-04 — Tournament setup: teams, groups, and courts: in progress; close-out pending.
  - Checkpoints 4427cba (10 November 2026) and b1ff6a2 (11 November 2026).
  - Step A (approved UI design applied to the setup screen): committed as ec0f6bb (11 December 2026). Decisions D9–D17 are recorded in `docs/12-ui-design-spec.md`.
  - Step B (automated verification): passed on 11 December 2026 with the changes uncommitted at the time of writing: lint, typecheck, build, 101 unit tests including three database-gated checks on the development Neon branch, and the authenticated organizer E2E suite (1 missing-auth check, 5 main-suite tests). Details are in the WP-04 progress record in `docs/10-sprint-plan.md`.
- WP-05 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding. Do not assume the Step B changes have been committed or pushed.

## WP-04 close-out checklist

1. Review the Step B diff, in particular the global teardown (it must delete only the exact fixture ID recorded for the run), the fail-closed development-target check, the E2E server configuration (no server reuse, per-run secret held in memory, nothing printed), and that no credentials or local files are included.
2. Commit the court-rename fix and its regression test separately from the test infrastructure.
3. Record the commit SHAs and the exact gate outcomes in `docs/10-sprint-plan.md`, and mark WP-04 complete there, in `docs/00-project-overview.md`, and here.
4. Record the outcome of the open decisions below.
5. Optionally itemize the states and viewports covered by the product owner's manual verification.

## Decisions to confirm

- **Initial current tournament name:** the implementation creates the current tournament with the generic name "Current Tournament" and initializes Groups A and B. Confirm the name is acceptable.
- **Team-name ambiguity (P2-07):** still open in the documents. The code normalizes nonempty names, enforces case-insensitive uniqueness, and locks team names and group assignments after the group stage starts. Court names stay editable after start unless a court has an active assignment.
- **Start group stage versus WP-05:** WP-04 validates readiness and changes the stage only; pairings are generated in WP-05.

## Known limitations

- GitHub OAuth is not exercised by automated tests; E2E uses a signed test session that still passes the normal organizer authorization check.
- The development database currently has no current tournament. Create one through the UI for manual work.
- No WCAG conformance claim is made.

## Boundaries

- Do not implement round-robin match generation, court assignment, public upcoming games, scoring, standings, later stage transitions, knockout progression, resets, public updating, or deployment unless a separate approval covers a specific work package.
- No schema or migration change is authorized or expected.
- Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch.
- Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Starting WP-05

WP-05 — Group pairings and stable round-robin order — may begin only after WP-04 is closed and explicit approval is given. Use `docs/12-ui-design-spec.md` (Screen: Group matches and court assignment) for its UI patterns. Open a new thread with the starter message below.

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the requested plan. Do not edit files or begin implementation until I explicitly approve the plan.
