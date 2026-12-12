# Volleyball Tournament Manager — WP-06 handoff

Last updated: 12 December 2026 (checkpoint)

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff, not permission to implement. Inspect the latest repository state and report discrepancies before proceeding.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01, WP-02A, WP-02, WP-03, WP-04, WP-05: complete.
  - WP-05 was merged on 12 December 2026 through pull request #1 (merge commit 47b1824). Details: `docs/10-sprint-plan.md`, WP-05 completion record.
- WP-06 — Court assignment and public upcoming games: next package. The three planning decisions below were approved on 12 December 2026 (D-29 in `docs/05-open-questions.md`). The WP-06 plan and Codex prompt have not been written or approved yet; that is the next step. Implementation requires explicit approval of the plan and the first prompt.
- WP-07 and later: not started; separate approval required.

Verify the current branch, commit, working-tree state, and `origin/main` before proceeding.

## Approved WP-06 decisions (D-29, 12 December 2026)

1. Build a dedicated minimal public upcoming-games page in WP-06: assigned uncompleted matches only, showing teams, group and round, and court. No login, no times, no queue. WP-11 later expands the public experience and adds automatic updating.
2. Build and unit-test the court and team release function in WP-06 so every assignment rule lives in one place. WP-07 (results) and WP-10 (forfeits) call it when a result or forfeit is saved.
3. Removing an assignment uses an inline confirmation per the UI spec. Moving a match to a free court needs no confirmation.

## What WP-05 delivered (context for WP-06)

- `src/tournament/pairings.ts`: pure circle-method generator and the A/B interleave.
- `startGroupStage` in `src/tournament/setup.ts`: generates and persists all group matches in the same row-locked transaction as the stage change; rejects existing group matches; conditional stage update; throws if Group A or Group B is missing.
- `src/tournament/group-matches.ts`: loader for persisted group matches; byes derived at display time.
- `/organizer/group-matches`: organizer-only read-only view (rounds, match counts, visible A/B badges, bye lines, empty and not-started states).
- Matches have `sequence`, `roundNumber`, `groupId`, `homeTeamId`, `awayTeamId`. The `court_assignments` table already exists (one row per match; unique active assignment per court; deferred `ON DELETE NO ACTION` court foreign key).
- Navigation links are styled with a reusable link-button.
- CI runs `npm run test:e2e:ci` (database-free tests only). The authenticated E2E suite stays local-only.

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

- Write the WP-06 plan with options and tradeoffs, then the planning-first Codex prompt, using the same format as WP-05.
- Decide in the plan how the organizer court controls sit on the existing `/organizer/group-matches` page (court select per match row, courts side panel) and which public route path is used.
- Check, during planning, whether the existing database driver and transaction pattern support the assignment checks (row lock on the tournament, as used in `startGroupStage`) and whether any concurrency risk remains between two assignments.

## WP-04 carry-forward items

- **Tournament name:** the implementation creates the current tournament with the generic name "Current Tournament". No separate decision was recorded; the implemented behavior stands.
- **Team-name ambiguity (P2-07):** the code normalizes nonempty names, enforces case-insensitive uniqueness, and locks team names and group assignments after the group stage starts. Court names stay editable after start unless a court has an active assignment.

## Known limitations

- GitHub OAuth is not exercised by automated tests; E2E uses a signed test session that still passes the normal organizer authorization check.
- Authenticated E2E runs only locally against the confirmed development Neon branch and refuses to run while a current tournament exists.
- No reset exists until WP-12; development test data must be removed manually and only with explicit approval.
- The WP-05 record does not itemize manual test coverage or final test counts after the CI split.
- No WCAG conformance claim is made.

## Boundaries

- Do not implement scoring, standings, later stage transitions, knockout progression, resets, public auto-updating, or deployment unless a separate approval covers a specific work package.
- Any schema or migration change must be explained first and approved. Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch. Do not weaken the development-target guard or give CI database credentials.
- Do not stage, commit, push, create a PR, or perform production operations without explicit approval.

## Starter message for a new conversation

Use the GitHub connector to read `docs/next-work-package.md` from `main` in `KamuiK/volleyball-tournament-manager`. Follow its current handoff instructions, inspect the repository state and referenced documents, and present the WP-06 plan with options, using the approved decisions D-29. Do not edit files or begin implementation until I explicitly approve the plan.
