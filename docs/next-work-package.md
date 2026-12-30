# Volleyball Tournament Manager — WP-06 handoff

Last updated: 30 December 2026 (checkpoint)

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

Note: D-30 (14 December 2026) changed qualification to the top two per group with direct semifinals. FR-02, FR-05, and FR-07 in `docs/03-functional-requirements.md` and the WP-08/WP-09 text in `docs/10-sprint-plan.md` still describe quarterfinals until WP-08 planning updates them. WP-06 touches group matches only.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03, WP-04, WP-05: complete.
  - WP-05 was merged on 12 December 2026 through pull request #1 (merge commit 47b1824). Details: `docs/10-sprint-plan.md`, WP-05 completion record.
- WP-06 — Court assignment and public upcoming games: in progress. The plan was approved on 15 December 2026 (D-29, D-31 in `docs/05-open-questions.md`). Step A (assignment rules, server actions, loader, tests; commit f569376, 30 December 2026) is complete. Step B (organizer UI on `/organizer/group-matches` and the public `/upcoming` page) is next; its Codex prompt has not been written or approved yet. Implementation of Step B requires explicit approval of that prompt.
- WP-07 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding.

## Approved WP-06 decisions (D-29, 12 December 2026)

1. Build a dedicated minimal public upcoming-games page in WP-06: assigned uncompleted matches only, showing teams, group and round, and court. No login, no times, no queue. WP-11 later expands the public experience and adds automatic updating.
2. Build and unit-test the court and team release function in WP-06 so every assignment rule lives in one place. WP-07 (results) and WP-10 (forfeits) call it when a result or forfeit is saved.
3. Removing an assignment uses an inline confirmation per the UI spec. Moving a match to a free court needs no confirmation.

## Approved WP-06 decisions (D-31, 15 December 2026)

1. Organizer court controls extend `/organizer/group-matches`: a court select per match row and a courts side panel.
2. Choosing a free court in the select saves immediately (assign or move) with no confirmation. Remove is a separate button with an inline confirmation. Only free courts are selectable; a failed save reverts the select and the message names the team, court, and match.
3. The public upcoming-games page lives at `/upcoming`.
4. Delivery in two steps: Step A (rules, server actions, loader, tests; complete) and Step B (organizer UI and public page).
5. Documentation drift from D-30 is handled by the note above now and a full update during WP-08 planning.

## What WP-05 delivered (context for WP-06)

- `src/tournament/pairings.ts`: pure circle-method generator and the A/B interleave.
- `startGroupStage` in `src/tournament/setup.ts`: generates and persists all group matches in the same row-locked transaction as the stage change; rejects existing group matches; conditional stage update; throws if Group A or Group B is missing.
- `src/tournament/group-matches.ts`: loader for persisted group matches; byes derived at display time.
- `/organizer/group-matches`: organizer-only read-only view (rounds, match counts, visible A/B badges, bye lines, empty and not-started states).
- Matches have `sequence`, `roundNumber`, `groupId`, `homeTeamId`, `awayTeamId`. The `court_assignments` table already exists (one row per match; unique active assignment per court; deferred `ON DELETE NO ACTION` court foreign key).
- Navigation links are styled with a reusable link-button.
- CI runs `npm run test:e2e:ci` (database-free tests only). The authenticated E2E suite stays local-only.

## What WP-06 Step A delivered (commit f569376)

- `src/tournament/court-assignments.ts`: the assignment rules and conflict messages, plus assign, move (free court only), remove (active rows only), and `releaseMatchAssignment(tx, matchId)` (idempotent, caller-owned transaction). All writes run in the row-locked tournament transaction and require stage `groups`.
- Organizer-authorized, UUID-validated server actions in `app/organizer/actions.ts`.
- `loadGroupMatches` returns each match's assignment and the court list with occupancy.
- `src/tournament/setup.ts` changed only to export the transaction type and locking helper and to add a stage-aware guard.
- A database-gated test on the confirmed development Neon branch passed (assign, move, remove, conflicts, release idempotence, parallel assignment to the same court and the same team). No schema, migration, or dependency change.
- Known follow-ups for Step B: drop the "involving <team>" clause from court-conflict messages. No result or forfeit code calls the release function yet (WP-07 and WP-10).

## WP-06 scope reference

Sources: `docs/03-functional-requirements.md` (FR-03), `docs/10-sprint-plan.md` (Sprint 2), `docs/12-ui-design-spec.md` (Screen: Group matches and court assignment).

- Organizer can manually assign an uncompleted match to a court, move it to a free court, and remove the assignment.
- Server-side rules: one uncompleted assigned match per court, per team, and one court per match. Conflict messages name the team, court, and match.
- One active assignment per team is application-level validation (not a database constraint).
- Courts side panel shows free or occupied courts and the assigned match. Required UI states are listed in the UI spec.
- Public upcoming games show assigned uncompleted matches only: teams, group/round, court. No queue, times, or live-start action.
- Saving a result or forfeit releases the court and teams. WP-06 builds and tests the release function (decision 2 above); calling it on result or forfeit save belongs to WP-07 and WP-10.
- Round order is guidance only; nothing may depend on earlier rounds being completed.

## Remaining planning items

- Write the Step B plan and planning-first Codex prompt (organizer UI on `/organizer/group-matches` and the public `/upcoming` page), using the same format as Step A and the decisions above.
- Step B review points: select-on-change saving with revert on failure, Remove with inline confirmation, public page exposes no IDs and renders dynamically without caching, and layout at 320px and 200% zoom.
- The earlier concurrency question is resolved by Step A: all assignment writes take the tournament row lock, and the unique active-court index is a backstop. Any future writer to `court_assignments` (WP-07, WP-10) must use the same lock.

## WP-04 carry-forward items

- **Tournament name:** the implementation creates the current tournament with the generic name "Current Tournament". No separate decision was recorded; the implemented behavior stands.
- **Team-name ambiguity (P2-07):** the code normalizes nonempty names, enforces case-insensitive uniqueness, and locks team names and group assignments after the group stage starts. Court names stay editable after start unless a court has an active assignment.

## Known limitations

- GitHub OAuth is not exercised by automated tests; E2E uses a signed test session that still passes the normal organizer authorization check.
- Authenticated E2E runs only locally against the confirmed development Neon branch and refuses to run while a current tournament exists.
- Database-gated tests run only locally against the confirmed development target; CI has no database credentials.
- No reset exists until WP-12; development test data must be removed manually and only with explicit approval.
- The WP-05 record does not itemize manual test coverage or final test counts after the CI split.
- No WCAG conformance claim is made.

## Boundaries

- Do not implement scoring, standings, later stage transitions, knockout progression, resets, public auto-updating, or deployment unless a separate approval covers a specific work package.
- Any schema or migration change must be explained first and approved. Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch. Do not weaken the development-target guard or give CI database credentials.
- Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the WP-06 Step B plan with options, using the approved decisions D-29 and D-31. Do not edit files or begin implementation until I explicitly approve the plan.
