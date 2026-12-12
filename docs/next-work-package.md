# Volleyball Tournament Manager — WP-05 handoff

Last updated: 12 December 2026

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03, WP-04: complete. WP-04 was declared complete by the product owner on 12 December 2026.
  - WP-04 commits: 4427cba, b1ff6a2, ec0f6bb (Step A UI design), 4b92d23 (court renames allowed after group stage starts), 4866be5 (authenticated organizer E2E and fail-closed development database guard).
  - Verification record: `docs/10-sprint-plan.md`, WP-04 completion record.
- WP-05 — Group pairings and stable round-robin order: next package. Design decisions approved on 12 December 2026 (D-28 in `docs/05-open-questions.md`). Implementation still requires reviewing and approving the agent's plan first.
- WP-06 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding.

## Approved WP-05 decisions (D-28, 12 December 2026)

1. Generate group pairings inside the Start group stage transaction. A repeated start creates no duplicates; any failure rolls back the stage change as well.
2. Within each round, alternate Group A and Group B matches (for 5+6: A, B, A, B, B).
3. Feed teams to the generator in setup-list order (createdAt, then id).
4. Pairings are shown on an organizer-only page in WP-05. Public views follow in WP-06 and WP-11.

Defaults: circle method; home/away by generator position with no UI meaning; a bye is a note under the round, not a stored row; one global `sequence` per tournament in interleaved display order; no unique pair constraint in the database (application logic and tests enforce it); no schema or migration change.

Round numbers and sequence are display guidance only and must never block court assignment or result entry. Any group of 5 or 6 teams produces 5 rounds: 5 teams give 2 matches and a bye per round, 6 teams give 3 matches per round.

## Late or absent teams

No new logic. Enter every registered team before Start group stage (team names and groups lock after start). Matches may be played in any order, so a late team's matches can be played later. A team that never arrives is handled with individual forfeits (WP-10). Group results must be complete before quarterfinals can start.

## WP-04 carry-forward items

- **Tournament name:** the implementation creates the current tournament with the generic name "Current Tournament". No separate decision was recorded; the implemented behavior stands.
- **Team-name ambiguity (P2-07):** the code normalizes nonempty names, enforces case-insensitive uniqueness, and locks team names and group assignments after the group stage starts. Court names stay editable after start unless a court has an active assignment. Any further ambiguity validation is not part of WP-05 unless explicitly approved.
- **Start group stage versus WP-05:** WP-04 validates readiness and changes the stage only. WP-05 adds pairing generation to that action without changing its readiness validation or authorization.
- Step B review: the product owner closed WP-04 without a separately recorded diff review. Teardown safety (deletes only the exact fixture ID of the run) and the fail-closed development target check remain worth a quick look during WP-05 review.

## Known limitations

- GitHub OAuth is not exercised by automated tests; E2E uses a signed test session that still passes the normal organizer authorization check.
- The development database currently has no current tournament unless created through the UI for manual work.
- No WCAG conformance claim is made.

## WP-05 scope reference

- Goal: generate and persist group pairings in a stable round-robin order, interleaving Groups A and B, and show them read-only to the organizer.
- In scope: pure generator with unit tests; generation inside the Start action; idempotency guard; read-only organizer view with rounds, bye note, and empty/not-started/loading states.
- Out of scope: court assignment and court select (WP-06), scores and standings (WP-07), public pages (WP-06/WP-11), reset regeneration (WP-12), schema changes.
- Dependencies: WP-04. Uses UI patterns from `docs/12-ui-design-spec.md` (Screen: Group matches and court assignment), limited to rounds, teams, group badges, and the bye note.
- Tests: generator unit tests for 5 and 6 teams (every pair once, no team twice per round, 5 rounds, one bye per team in 5-team groups, determinism, 5+5/5+6/6+6 ordering); database-gated Start test on the development Neon branch; E2E at 390px.
- Carry-forward checks: match identity independent of court, display order, or future start time; results and standings must not require schedule information.

## Boundaries

- Do not implement court assignment, public upcoming games, scoring, standings, later stage transitions, knockout progression, resets, public updating, or deployment unless a separate approval covers a specific work package.
- Any schema or migration change must be explained first and approved. Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch.
- Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the WP-05 plan. Do not edit files or begin implementation until I explicitly approve the plan.
