# Volleyball Tournament Manager — WP-12 handoff

Last updated: 30 December 2026 (WP-11 implemented, PR open)

## Purpose

Read this file first when continuing the project in a new thread. It records the current handoff. Work starts when the product owner names a package (D-32). Inspect the latest repository state and report discrepancies before proceeding.

Note: D-30 (14 December 2026) changed qualification to the top two per group with direct semifinals. The requirements and sprint plan now match. The `match_stage` and `tournament_stage` database enums still contain an unused `quarterfinals` value; WP-08 left it in place, because removing it needs a migration.

## Current status

- Phase 1 MVP scope, Phase 2 architecture, and Phase 3 work-package breakdown: approved.
- WP-01 through WP-10: complete. WP-10 was merged on 30 December 2026 through pull request #8 (merge commit 5e88523). Details: `docs/10-sprint-plan.md`.
- WP-11 — Public pages and automatic updates: implemented on branch `wp-11-public-pages`, PR open. Complete once merged.
- WP-12 — Resets, quality checks, and deployment: next, not started. It depends on WP-11 being merged to `main`.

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
5. Documentation drift from D-30 was corrected on 30 December 2026.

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
- `saveGroupResult` (WP-07) calls the release function; forfeits (WP-10) must do the same.

## What WP-06 Step B delivered

- `app/organizer/group-matches/match-row.tsx`: client row with the court select, Remove with inline confirmation, and per-row saving, saved, and failed states. Completed and forfeit matches render a status chip, the score, and their court without court controls.
- `app/organizer/group-matches/view.tsx`: courts panel and assignment rules.
- `src/tournament/upcoming-games.ts` and `app/upcoming/`: public page. The loader returns no internal IDs and covers the matches of the open stage (extended in WP-09).
- `loadGroupMatches` also returns `resultType`.
- `tests/e2e/setup.spec.ts` covers assign, public listing, and remove (local only).

## What WP-07 delivered

- `src/tournament/group-scoring.ts`: group score validation, sets won, and score text; shared by client and server.
- `src/tournament/standings.ts`: pure FR-04 ranking. Rows still equal after head-to-head share a `rank` and have `tied: true`.
- `src/tournament/group-results.ts`: `saveGroupResult` (locked transaction, stage `groups` only, releases the court) and `loadPublicStandings` (no internal IDs).
- `loadGroupMatches` also returns `sets` per match and `standings` per group with a `provisional` flag.
- `app/organizer/group-matches/result-form.tsx`: entry and correction form. `app/standings/`: public page and the shared table.
- A saved result can be corrected but not cleared back to unplayed. `court_assignments` keeps one row per match, so clearing would also need a rule for the released row.

## What WP-08 delivered

- `src/tournament/qualification.ts`: pure rules for the tie that needs lots, the blockers, and the semifinal pairings.
- `src/tournament/group-tables.ts`: group standings including lot outcomes. It accepts a transaction, so writes can decide on locked data. `loadGroupMatches` uses it too.
- `src/tournament/semifinals.ts`: `saveLotOutcome`, `clearObsoleteLotOutcomes` (called by `saveGroupResult`), and `startSemifinals`.
- `app/organizer/group-matches/semifinals.tsx`: the Semifinals section. `src/tournament/stage-labels.ts`: stage names for the page badges.
- Standings rows have `byLot`; `loadGroupMatches` also returns `tie` per group and `semifinals` (blockers and pairings).
- The semifinals are stored as two `matches` rows with stage `semifinals`, no group or round, and sequence numbers after the group matches. Semifinal 1 has the lower sequence.

## What WP-09 delivered

- `src/tournament/knockout-scoring.ts` (FR-05 set rules) and `src/tournament/bracket.ts` (final readiness and the bracket): pure and shared.
- `src/tournament/knockout.ts`: `saveKnockoutResult`, `startFinalStage`, `loadKnockout`, and `loadPublicBracket`. `src/tournament/match-results.ts`: the write path shared with group results. `src/tournament/court-availability.ts`: the courts list shared by both match tabs.
- `openMatchStages` in `src/tournament/stage-labels.ts` decides which matches can be assigned and scored in each tournament stage.
- `app/organizer/matches/` (D-34): one page with a Groups and a Knockout tab. `shell.tsx` is the shared frame, `groups.tsx` and `knockout.tsx` are the tabs. It replaces `app/organizer/group-matches/`, so older sections of this file that name that folder or address now refer to this one. The public bracket is `app/bracket/`. `MatchRow` and `ResultForm` handle group and knockout matches.
- The final is stored as one `matches` row with stage `final`; the winner of semifinal 1 is the home team.

## What WP-10 delivered

- `src/tournament/forfeits.ts`: `saveForfeit` for every open stage. `storeMatchResult` takes the result type, and a forfeit can be corrected like any other result.
- `src/tournament/placements.ts`: pure FR-08 placements and what blocks finalizing. Placements are calculated, never stored; the `placements` table is unused.
- `src/tournament/knockout.ts`: `setThirdPlaceEnabled` and `finalizeTournament`. A `matches` row with stage `third_place` exists only in the final stage while the setting is on.
- `app/organizer/matches/`: `forfeit-form.tsx`, `third-place-setting.tsx`, `finalize.tsx`, and the shared `stage-transition.tsx`. `app/bracket/placements.tsx` is used by the Knockout tab and the public bracket page.
- `loadPublicBracket` also returns `thirdPlace` and `placements`, including `finalized`.

## What WP-11 delivered

- `src/tournament/public-sections.ts`: the six public pages in navigation order. `src/tournament/public-data.ts`: `loadPublicSnapshot`, one loader per page inside a read-only snapshot transaction. The read loaders accept a transaction for this.
- `src/tournament/public-matches.ts`: all matches and the latest results, without internal IDs.
- `GET /api/public/[section]`: the JSON the pages use to update themselves. No login; never add internal IDs.
- `app/_public/`: the shared frame, `LivePage`, the `usePublicData` hook, and the match list. Each page's `view.tsx` is a client component that renders the current snapshot.
- During preparation `/matches` shows planned matches and `/groups` the current groups (D-36). `loadGroupPlan` in `src/tournament/group-plan.ts` is used both for this and by `startGroupStage`, so the two always match. `/standings` shows nothing until the start.

## WP-12 scope reference

Sources: `docs/03-functional-requirements.md` (FR-11), `docs/05-open-questions.md` (P2-01, P2-04, P2-05, P2-09), `docs/04-non-functional-requirements.md` (NFR-03, NFR-05, NFR-07), `docs/10-sprint-plan.md` (Sprint 4 and the rehearsal checklist).

- Four resets, each authorized and confirmed. A reset that deletes assignments must take the current-tournament row lock.
- After a reset, open public pages show the new state on their next check. On a finalized tournament all automatic checks have stopped (D-36), so they see it only with Refresh or a reload.
- Hosting, domain, and the performance test conditions are still open decisions and need the product owner.

## Remaining planning items

- Run the database-gated tests and the authenticated E2E suite for WP-06 Step B and WP-07 through WP-11 if that was not done before the merges.
- Renaming a court after a result is saved also changes the court shown on that completed match, because the name is read from `courts`. FR-01 says recorded court names are preserved. Decide between blocking the rename once a court has match history (no schema change) and storing the name with the assignment (schema change).
- The setup page has a large blank gap under section headings at 640px and below (shared `.section-head__copy` flex basis). Fix it in a package that touches setup.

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

- Do not implement resets or deployment unless the named work package covers it.
- Any schema or migration change must be explained first and approved. Preserve the court-assignment court foreign key's `ON DELETE NO ACTION` and `DEFERRABLE INITIALLY DEFERRED` behavior.
- Never use production data or expose secrets, credentials, or private configuration. Run database checks only against the confirmed development Neon branch. Do not weaken the development-target guard or give CI database credentials.
- Do not merge, push to `main`, or perform production operations without explicit approval.

## Starting the next package

Open Claude Code in the repository and enter `/wp 12`.
