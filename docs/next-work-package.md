# Volleyball Tournament Manager — WP-05 handoff

Last updated: 12 December 2026

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03, WP-04: complete. WP-04 was declared complete by the product owner on 12 December 2026.
  - WP-04 commits: 4427cba, b1ff6a2, ec0f6bb (Step A UI design), 4b92d23 (court renames allowed after group stage starts), 4866be5 (authenticated organizer E2E and fail-closed development database guard).
  - Verification record: `docs/10-sprint-plan.md`, WP-04 completion record.
- WP-05 — Group pairings and stable round-robin order: next package. Planning only; implementation requires explicit approval of the plan and the first prompt.
- WP-06 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding.

## WP-04 carry-forward items

- **Tournament name:** the implementation creates the current tournament with the generic name "Current Tournament". No separate decision was recorded; the implemented behavior stands.
- **Team-name ambiguity (P2-07):** the code normalizes nonempty names, enforces case-insensitive uniqueness, and locks team names and group assignments after the group stage starts. Court names stay editable after start unless a court has an active assignment. Any further ambiguity validation is not part of WP-05 unless explicitly approved.
- **Start group stage versus WP-05:** WP-04 validates readiness and changes the stage only. Pairings are generated in WP-05.
- Step B review: the product owner closed WP-04 without a separately recorded diff review. Teardown safety (deletes only the exact fixture ID of the run) and the fail-closed development target check remain worth a quick look during WP-05 review.

## Known limitations

- GitHub OAuth is not exercised by automated tests; E2E uses a signed test session that still passes the normal organizer authorization check.
- The development database currently has no current tournament unless created through the UI for manual work.
- No WCAG conformance claim is made.

## WP-05 scope reference

- Goal: generate and display group pairings in a stable round-robin order, interleaving Groups A and B.
- Dependencies: WP-04. Uses UI patterns from `docs/12-ui-design-spec.md` (Screen: Group matches and court assignment).
- Open design item P2-06: deterministic round-robin/interleave algorithm, handling unequal round sizes (5+5, 5+6, 6+6), and presentation; preserve the approved stable guidance order.
- Carry-forward checks: match identity independent of court, display order, or future start time; results and standings must not require schedule information.

## Boundaries

- Do not implement court assignment, public upcoming games, scoring, standings, later stage transitions, knockout progression, resets, public updating, or deployment unless a separate approval covers a specific work package.
- Any schema or migration change must be explained first and approved. Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch.
- Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the WP-05 plan. Do not edit files or begin implementation until I explicitly approve the plan.
