# Volleyball Tournament Manager — Sprint Milestone Plan

## Status

- Sprint plan approved on 6 November 2026.
- Phase 3 implementation planning is complete; work-package breakdown approved.
- Sprint 1 starts on Friday 6 November 2026.
- WP-01 is complete.
- WP-02A is complete as of 6 November 2026.
- WP-02 is complete as of 6 November 2026.
- WP-03 is complete as of 10 November 2026.
- WP-04 is complete as of 12 December 2026, declared by the product owner. Commits: 4427cba (10 November 2026), b1ff6a2 (11 November 2026), ec0f6bb (Step A UI design, 11 December 2026), 4b92d23 (court-rename fix) and 4866be5 (authenticated organizer E2E and development database guard), both 11 December 2026. See the WP-04 completion record.
- WP-05 is complete as of 12 December 2026, merged through pull request #1 (merge commit 47b1824). See the WP-05 completion record.
- WP-06 is complete as of 30 December 2026. Step A: commit f569376. Step B: merged through pull request #4 (merge commit 3b0fd59). See the WP-06 completion records.
- WP-07 is complete as of 30 December 2026, merged through pull request #5 (merge commit 2a99583). See the WP-07 completion record.
- WP-08 is complete as of 30 December 2026. See the WP-08 completion record.
- WP-09 is complete as of 30 December 2026, merged through pull request #7 (merge commit ff2365d). See the WP-09 completion record.
- WP-10 is implemented on branch `wp-10-third-place-forfeits`, PR open, as of 30 December 2026. See the WP-10 record.
- D-30 (top two per group qualify directly to semifinals) is reflected in this plan and the requirements as of 30 December 2026.
- The UI design specification (`docs/12-ui-design-spec.md`) was approved on 11 December 2026 and governs visual values wherever it differs from earlier documents. Decisions D9–D17 were added on 11 December 2026.
- A work package starts only when the product owner names it, which approves it through to an open pull request (D-32).
- AI-assisted implementation moved from Codex Free to Claude Code on 30 December 2026; reassess if usage limits interfere.

## Planning assumptions

Four milestone sprints, initially tracked in one-week windows. Dates are planning targets, not delivery commitments. Carry unfinished work forward without skipping dependencies or approval gates.

The earlier estimate of 25–40 hours was inconsistent with the package breakdown. Use 52–83 focused hours as the provisional sprint-level estimate, including review, testing, fixes, and deployment. At 8–12 hours per week, allow approximately 5–10 weeks rather than assuming all work fits into four weeks. Actual velocity will be reviewed after Sprint 1; no scope or approval changes are implied.

## Sprint overview

| Sprint | Initial target dates | Packages | Estimated effort | Milestone |
|---|---|---|---|---|
| 1 — Foundation and setup | 6–12 November 2026 | WP-01–WP-04, including WP-02A | 13–21 hours | Authenticated tournament setup foundation |
| 2 — Group play and courts | 13–19 November 2026 | WP-05–WP-07 | 13–20 hours | Group pairings, assignments, results, standings |
| 3 — Knockouts and public experience | 20–26 November 2026 | WP-08–WP-11 | 18–28 hours | Full tournament flow and public views |
| 4 — Hardening and launch | 27 November–3 December 2026 | WP-12 and fixes/rehearsal | 8–14 hours | Production readiness |
| Total | Dates subject to actual velocity | WP-01–WP-12, including WP-02A | 52–83 hours | Tournament-ready MVP |

Sprint 3 is the highest-load milestone and may need more than one calendar week. Reserve contingency before the tournament; no tournament date has been supplied. The initial target dates above have passed and are not updated. Sprint 1 closed on 12 December 2026 with WP-04; Sprint 2 started the same day with WP-05. Sprint 1 velocity is to be reviewed before Sprint 2 dates are reset.

## Sprint 1 — Foundation and tournament setup

Goal: Establish the repository, data foundation, organizer authorization, shared UI/UX design foundation, and tournament setup workflow.

- WP-01: Repository, tooling, and environment setup.
- WP-02A: UI/UX design foundation.
- WP-02: Database schema and migrations.
- WP-03: Organizer authentication and authorization.
- WP-04: Tournament setup: teams, groups, and courts.

### Milestone acceptance

- Local project, linting, test tooling, and environment conventions work.
- Database migrations can be applied and verified.
- Organizer authentication works and mutations enforce server-side authorization.
- WP-02A design tokens, component patterns, screen specifications, accessibility implementation rules, and screen inventory are documented.
- WP-04 and later UI-heavy packages can consume the established patterns.
- No UI implementation, product-feature change, or infrastructure selection occurs as part of WP-02A.
- Organizer can manage team names, group assignments, and named courts.
- Unused courts can be deleted; courts with active assignments cannot be deleted.
- Organizer can explicitly start the group stage.
- Relevant tests and manual checks pass; no secrets or private data are committed.

Demo: “I can set up the tournament and protect organizer actions.”

An early Vercel preview is useful if covered by an approved package. Production domain/HTTPS launch remains part of WP-12; do not expand WP-01–WP-04 to include later-package functionality.

## Sprint 2 — Group play and court operations

Goal: Make the group stage operational.

- WP-05: Group pairings and stable round-robin order.
- WP-06: Court assignment and public upcoming games.
- WP-07: Group results, validation, and standings.

### Milestone acceptance

- Correct round-robin pairings are displayed in stable order, interleaving Groups A and B.
- Organizer can manually assign, move, and remove court assignments.
- One assigned uncompleted match per team and per court is enforced on the server.
- Public upcoming games show assigned uncompleted matches, not verified live status.
- Valid two-set group scores can be entered and corrected.
- Results publish immediately and standings recalculate correctly.
- Qualification ties requiring lot entry and stage transitions remain WP-08 work.

Demo: “I can run group matches and see updated standings.”

## Sprint 3 — Knockouts, placements, and public experience

Goal: Complete tournament progression and public experience.

- WP-08: Tie resolution, stage transitions, and locking.
- WP-09: Knockout bracket, results, and progression.
- WP-10: Third place, forfeits, and placements.
- WP-11: Public pages and automatic updates.

### Milestone acceptance

- Qualification ties can be resolved, including externally drawn lot outcomes.
- Explicit stage transitions enforce completion checks and lock previous stages.
- Semifinals, final, and optional third-place match work correctly.
- Phase-specific score validation, administrative forfeits, and placements are correct.
- Disabling third place uses the approved signed semifinal point-difference comparison.
- Public groups, matches, results, standings, bracket, and placements work on mobile.
- Public updates check about every 5 minutes while visible and on return, with no user pause control.
- Manual refresh, last successful check, stale-data indication, and stable view state work.

Demo: “I can complete the tournament and spectators can follow it.”

## Sprint 4 — Hardening, resets, and launch

Goal: Verify tournament-day readiness and deploy production.

- WP-12: Resets, quality checks, and deployment.
- Fix integration defects without adding unapproved features.
- Rehearse a complete 12-team tournament.

### Milestone acceptance

- All four reset types work with authorization and destructive confirmation.
- Critical E2E flows and business-rule tests pass.
- Mobile usability, 200% text zoom, labels, contrast, and touch targets are checked against `docs/12-ui-design-spec.md` where it differs from earlier values.
- No verified WCAG conformance claim is made.
- Agreed performance conditions are tested.
- Save failures preserve input and do not report false success or permit repeated submissions.
- Production URL, HTTPS, organizer login, and persistence across ordinary restarts are verified.
- Public data remains accessible after finalization.

Demo: “The app is deployed and ready for tournament day.”

## Work-package tracker

| ID | Package | Complexity | Dependencies | Status |
|---|---|---|---|---|
| WP-01 | Repository, tooling, and environment setup | S | None | Complete |
| WP-02A | UI/UX design foundation | S | WP-01 | Complete; 6 November 2026 |
| WP-02 | Database schema and migrations | M | WP-01 | Complete; 6 November 2026 |
| WP-03 | Organizer authentication and authorization | M | WP-02 | Complete; 10 November 2026 |
| WP-04 | Tournament setup: teams, groups, and courts | M | WP-02A, WP-03 | Complete; 12 December 2026 (final commits 4b92d23, 4866be5) |
| WP-05 | Group pairings and stable round-robin order | M | WP-04; uses WP-02A patterns | Complete; 12 December 2026 (PR #1, merge commit 47b1824) |
| WP-06 | Court assignment and public upcoming games | M | WP-05; uses WP-02A patterns | Complete; 30 December 2026 (f569376; PR #4, merge commit 3b0fd59) |
| WP-07 | Group results, validation, and standings | L | WP-06; uses WP-02A patterns | Complete; 30 December 2026 (PR #5, merge commit 2a99583) |
| WP-08 | Tie resolution, stage transitions, and locking | L | WP-07; uses WP-02A patterns | Complete; 30 December 2026 (PR #6, merge commit afd79e0) |
| WP-09 | Knockout bracket, results, and progression | L | WP-08; uses WP-02A patterns | Complete; 30 December 2026 (PR #7, merge commit ff2365d) |
| WP-10 | Third place, forfeits, and placements | M | WP-09; uses WP-02A patterns | Complete; 30 December 2026 (PR #8, merge commit 5e88523) |
| WP-11 | Public pages and automatic updates | M | WP-06; full value after WP-10; uses WP-02A patterns | Complete; 31 December 2026 (PR #9, merge commit 6a42b6d) |
| WP-12 | Resets, quality checks, and deployment | M | WP-10, WP-11 | Implemented 31 December 2026, PR open; production not deployed |

### WP-02A definition of done

- `docs/11-ui-ux-design-foundation.md` defines design tokens, component and interaction patterns, screen specifications, accessibility implementation rules, and the screen inventory.
- The document defines the minimal, clean, content-first visual direction, system-font typography approach, non-SF-Symbols iconography approach, token-based light theme, future palette/dark-theme adaptability boundary, and reusable component inventory.
- Every required screen area is mapped to WP-04 through WP-11.
- Existing tournament, scoring, tie-breaker, stage-lock, forfeit, placement, reset, and authorization rules remain unchanged.
- No application code, styles, components, database migrations, or tests are created.
- The document explicitly does not claim WCAG conformance or select infrastructure.
- WP-12 remains the final quality, accessibility, and deployment verification package.

### WP-02 completion record

Completed on 6 November 2026.

- Added Drizzle ORM, Drizzle Kit, and `@neondatabase/serverless`.
- Added `db:generate`, `db:migrate`, and `db:studio` npm scripts.
- Created the typed Drizzle schema, Neon database client, migration configuration, and initial migration chain.
- Created the tournament, team, group, court, match, set-score, court-assignment, lot-decision, and placement tables.
- Enforced one current tournament, case-insensitive team and court names, one group per team, distinct match participants, unique set numbers, one assignment per match, and one active assignment per court.
- Applied all migrations to the approved Neon development database only; a repeated `npm run db:migrate` succeeded.
- Database integration tests verified direct court-deletion protection, match-deletion cascade behavior, and tournament-deletion cascade behavior.
- `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` passed.
- The court-assignment foreign key uses `ON DELETE NO ACTION` and is `DEFERRABLE INITIALLY DEFERRED`. Preserve this behavior in future migrations so tournament-wide deletion can cascade while direct deletion of a referenced court remains blocked.
- One active assignment per team remains application-level validation for a later work package; it is intentionally not enforced as a database constraint.
- No UI, authentication, business rules, scoring calculations, standings, bracket progression, resets, or public-update behavior were implemented.

### WP-03 completion record

Completed on 10 November 2026. The completion record reflects implementation and test-hardening review; it does not include a production deployment.

- Added Auth.js v5 with GitHub OAuth, JWT sessions, `/login`, protected `/organizer`, and a reusable server-only organizer authorization helper. Organizer access requires a matching configured GitHub login; public pages remain anonymous.
- Pinned the sole added dependency to `next-auth@5.0.0-beta.32`. No schema or migration changes were made.
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` passed; `git diff --check` passed.
- Unit tests: 42 passed, 2 skipped. The skipped checks are conditional Neon migration tests requiring `DATABASE_URL`; they are unrelated to WP-03 and did not re-verify database migrations in this run.
- The final build passed in an isolated copy without local environment files. An intermediate build in the checkout reported finding `.env.local`; its contents were not displayed or inspected. Do not infer that all commands ran without local environment files.
- E2E passed sequentially: missing-auth configuration, 1 test; configured-but-anonymous configuration and remaining coverage, 4 tests. The servers used port 3217 because port 3000 was occupied; existing processes were not stopped. The tests used fake or empty auth configuration, did not submit OAuth sign-in, and did not contact GitHub.
- Organizer-reported manual checks passed: an allowlisted GitHub account accessed `/organizer`; excluding it through a different valid allowlist value denied access; restoring the allowlist restored access; direct `/organizer` access after sign-out required login; and the public home page remained available while signed out. The login page also passed at 320px width and 200% browser zoom.
- The requested manual VoiceOver/screen-reader check was not performed at the organizer's request. No WCAG conformance claim is made.
- Limitations: automated coverage models `auth()` returning `null` at the authorization boundary, not actual JWT expiration; automated sign-out coverage verifies delegation to Auth.js, not browser-cookie deletion; automated E2E does not exercise external GitHub OAuth. Production deployment and production OAuth configuration remain out of scope.
- Code review found no confirmed authorization bypass. No actual effort estimate or completion commit SHA is recorded.

### WP-04 completion record

Completed on 12 December 2026, declared by the product owner.

- Checkpoint commit 4427cba (10 November 2026): "feat: checkpoint WP-04 tournament setup pending verification".
- WP-04-UI-A checkpoint b1ff6a2 (11 November 2026): isolated organizer setup state and feedback, committed after code review and reported passing quality gates.
- Step A, committed as ec0f6bb (11 December 2026, "feat(setup): apply approved UI design to tournament setup"): the approved design was applied to the setup screen. Decisions D9–D17 in `docs/12-ui-design-spec.md` record where it differs from the earlier spec text. Server actions, authorization, schema, and migrations were not changed; `loadSetup()` gained a read-only per-court assigned flag and readiness blockers come from one shared pure function.
- Step B commits (11 December 2026): 4b92d23 "fix(setup): allow court renames after the group stage starts" and 4866be5 "test(setup): add authenticated organizer E2E and fail-closed development database guard".
- Step B automated verification (11 December 2026), run on main before these commits:
  - Lint, typecheck, and build passed.
  - Unit tests: 16 files, 101 passed, 0 skipped. This includes the three database-gated checks (initial migration and key constraints; blocking deletion of an assigned court while cascading tournament deletion; a real read-only Drizzle transaction), which ran on the confirmed development Neon branch.
  - E2E passed: missing-auth check 1/1 and main suite 5/5, including the 390×844 setup and start flow, anonymous setup denial, and anonymous public access.
  - A deliberately forced E2E failure left zero current or test-owned tournaments, which verifies the global teardown.
- Defect found by the E2E and fixed: the setup form's client guard rejected court renames after the group stage started although the server allows them. Court renames are now allowed after start; team names and group assignments stay read-only. Regression test added in `tests/unit/setup-form.test.tsx`. No server action, authorization, schema, or migration code changed.
- Test infrastructure added: a fail-closed check that the database target is the confirmed development Neon branch, a test-only signed session with a per-run secret held in memory, a fixture tournament with a unique ID, and a global teardown. The E2E does not use or delete any tournament it did not create.
- The previous started development tournament (test data only) was deleted from the development branch at the product owner's explicit request on 11 December 2026.
- Manual verification of the setup screen states was performed by the product owner and reported as passing. The exact states and viewports covered were not itemized and were not repeated in Step B.
- Open decisions: the generic tournament name "Current Tournament" and P2-07 (team-name ambiguity) had no separately recorded decision. The implemented behavior stands, as described in `docs/next-work-package.md`.
- Limitations: GitHub OAuth is not exercised by automated tests; a signed test session is used. No WCAG conformance claim is made.
- Not recorded: actual effort, and a single completion commit SHA.

### WP-05 completion record

Completed on 12 December 2026 and merged through pull request #1 (merge commit 47b1824). Design decisions: D-28 in `docs/05-open-questions.md` (P2-06 resolved).

- Commits on the branch: 86b0dfa "feat(groups): generate and persist round-robin pairings on group stage start (WP-05)", ace92a8 "fix(groups): fail loudly on missing group and expose badge text to screen readers (WP-05)", a32d16b "style(organizer): style navigation links as secondary buttons", and 08d670b "ci: run only database-free E2E tests in GitHub Actions".
- Pairing generator in `src/tournament/pairings.ts`: circle method with a bye for odd groups, then A/B interleave by match index (Group A first). Any 5- or 6-team group produces 5 rounds.
- `startGroupStage` in `src/tournament/setup.ts` now generates and persists all group matches in the same row-locked transaction as the stage change. It rejects existing group matches, updates the stage conditionally (only from setup), and throws if Group A or Group B is missing so the transaction rolls back. Readiness validation and authorization are unchanged. No schema, migration, or dependency change.
- Organizer-only read-only view at `/organizer/group-matches` (loader `src/tournament/group-matches.ts`): rounds with match counts, team names, visible group letters (screen-reader text "Group" before the letter), byes derived at display time from stored matches, and empty, not-started, and loading states. The page requires organizer authorization and is dynamic.
- Navigation links ("View group matches" and the links on the new page) use a reusable secondary link-button.
- Verification before the follow-up fixes: lint, typecheck, and build passed; 113 unit tests passed including the database-gated start, duplicate-start, and rollback checks on the confirmed development Neon branch (the rollback test forces an insert failure with a temporary trigger created and removed by the test); 6 E2E tests passed, including the authenticated 390px setup, start, and view flow and the anonymous redirect for the new route. The follow-up fix run was reported as 109 passed with 4 database-gated checks skipped; the product owner was asked to re-run them with the development connection enabled.
- CI change: GitHub Actions now runs `npm run test:e2e:ci` (missing-auth check plus database-free tests). The authenticated E2E suite stays local-only because it needs a fixture on the confirmed development Neon branch; the development-target guard is unchanged and CI has no database credentials.
- Manual verification by the product owner was reported as passing. The exact splits (5+5, 5+6, 6+6) and viewports covered were not itemized.
- Limitations: round and sequence order are display guidance only; no court assignment, scoring, standings, public pages, or reset regeneration exist yet. The match table has no unique pair constraint; duplicates are prevented by the row lock, the stage condition, and the existing-match check.
- Not recorded: actual effort and the exact final test counts after the CI-split change.

### WP-06 Step A completion record

Step A completed on 30 December 2026, committed directly to `main` as f569376 "feat(courts): add court assignment rules and server actions (WP-06 Step A)". Step B is recorded below. Design decisions: D-29, D-30, and D-31 in `docs/05-open-questions.md`.

- Assignment rules in `src/tournament/court-assignments.ts`: assign, move (free court only), remove (active assignments only), and `releaseMatchAssignment(tx, matchId)` (idempotent, caller-owned transaction). All writes run in the row-locked tournament transaction and require stage `groups`. Conflict messages name the team, court, and match.
- Organizer-authorized, UUID-validated server actions in `app/organizer/actions.ts`.
- `loadGroupMatches` in `src/tournament/group-matches.ts` now returns each match's assignment and the court list with occupancy.
- `src/tournament/setup.ts` changed only to export the transaction type and locking helper and to add a stage-aware guard. No schema, migration, or dependency change.
- Tests: three test files added or changed, including a database-gated test run on the confirmed development Neon branch that passed (assign, move, remove, conflicts, release idempotence, parallel assignment to the same court and the same team). Exact final full-suite counts were not recorded.
- Known follow-ups for Step B: drop the "involving <team>" clause from court-conflict messages. No result or forfeit code calls the release function yet; that belongs to WP-07 and WP-10, and any future writer to `court_assignments` must use the same tournament row lock.
- An accidental `wp06-step-a.diff` file was committed with the step; it is to be removed.
- Not recorded: actual effort and exact final test counts.

### WP-06 Step B completion record

Implemented on 30 December 2026 on branch `wp-06-court-assignment-ui` and merged the same day through pull request #4 (merge commit 3b0fd59).

- Organizer: `/organizer/group-matches` has a court select per match (saves on change, reverts on failure), a Remove button with inline confirmation, and a courts panel with free and occupied courts. Controls exist only in stage `groups` and for uncompleted matches; the server rules from Step A stay authoritative.
- Public: `/upcoming` lists assigned uncompleted group matches with teams, group and round, and court. No login, no internal IDs, rendered per request. The home page links to it.
- The "involving <team>" clause was dropped from court-conflict messages.
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout and save flow were checked in a browser with in-memory data at 320, 640, 700, 1000, and 1300px, and at 200% text size at 320 and 640px.
- Not verified: the database-gated tests (including the new checks of the public loader) and the authenticated E2E suite (extended with assign, publish, and remove) were not run, because the development database variables were not set.
- Known issue outside this package: on the setup page, section headings have a large blank gap at 640px and below, caused by the shared `.section-head__copy` flex basis. It is overridden on the group matches page only.

### WP-07 completion record

Implemented on 30 December 2026 on branch `wp-07-group-results` and merged the same day through pull request #5 (merge commit 2a99583).

- Scoring: `src/tournament/group-scoring.ts` holds the group score rules (exactly two sets; one team at 21, the other at 0–20) and is shared by the form and the server.
- Saving: `saveGroupResult` in `src/tournament/group-results.ts` stores both sets, the result type, and the winner (none for a draw) and calls `releaseMatchAssignment`, all in one row-locked transaction that requires stage `groups`. A saved result is replaced only when the request says it is a correction. Forfeits cannot be overwritten with set scores.
- Standings: `src/tournament/standings.ts` calculates the FR-04 ranking from saved sets; nothing derived is stored. Teams still equal after head-to-head share a rank and are flagged `tied` for WP-08.
- Organizer: score entry, correction with confirmation, and standings on `/organizer/group-matches`.
- Public: `/standings` shows group standings and completed results. No login, no internal IDs, rendered per request. The home page links to it.
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout was checked in a browser with in-memory data from 320 to 1400px, and at 200% text size at 320, 420, and 640px.
- Not verified: the database-gated tests (including the new `group-results.database.test.ts`) and the authenticated E2E suite (extended with entering, publishing, and correcting a result) were not run, because the development database variables were not set.

### WP-08 completion record

Implemented on 30 December 2026 on branch `wp-08-ties-stages-locking` and merged the same day through pull request #6 (merge commit afd79e0).

- Ties: `src/tournament/qualification.ts` finds the tie that needs lots (it starts at rank 1 or 2 of a completed group). `saveLotOutcome` in `src/tournament/semifinals.ts` stores the drawn order in the existing `lot_decisions` table, one row per final rank. Scores never change.
- Standings apply a recorded outcome only while the drawn teams are exactly the ones tied for those ranks. A corrected result that changes the tie deletes the outcome in the same transaction and tells the organizer. A recorded outcome is replaced only when the request says it is a change.
- Transition: `startSemifinals` checks that every group match has a result and every needed lot outcome is recorded, compares the qualifiers with the ones the organizer confirmed, sets stage `semifinals`, and creates the two semifinal matches (A1–B2, B1–A2), all in one row-locked transaction.
- Locking: result, lot, and court-assignment writes all require stage `groups` on the server. `matches.locked_at` stays unused.
- Organizer: a Semifinals section on `/organizer/group-matches` with tie explanation, lot entry and change, blockers, pairings, and the confirmed start. Public: `/standings` marks ranks decided by lots.
- Not included: starting the final stage (WP-09) and finalizing (WP-10), because they depend on knockout results and placements.
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout was checked in a browser with in-memory data from 320 to 1300px, and at 200% text size at 320 and 640px.
- Not verified: the database-gated tests (including the new `semifinals.database.test.ts`) and the authenticated E2E suite (extended to complete the group stage, record lots, and start the semifinals) were not run, because the development database variables were not set.

### WP-09 completion record

Implemented on 30 December 2026 on branch `wp-09-knockout-progression` and merged the same day through pull request #7 (merge commit ff2365d).

- Scoring: `src/tournament/knockout-scoring.ts` holds the FR-05 set rules (21 with a two-point lead, cap 23, deciding set to 11 only at one set each) and is shared by the form and the server.
- Results: `saveKnockoutResult` in `src/tournament/knockout.ts` saves and corrects a semifinal in stage `semifinals` and the final in stage `final_stage`. Group and knockout results share one write path, `src/tournament/match-results.ts`, which also releases the court.
- Transition: `startFinalStage` needs both semifinal results, compares the finalists with the ones the organizer confirmed, sets stage `final_stage`, and creates the final, all in one row-locked transaction. Semifinal results are locked from then on.
- Court assignment and `/upcoming` cover the matches of the open stage (`openMatchStages` in `src/tournament/stage-labels.ts`).
- Organizer: one page, `/organizer/matches`, with a Groups tab (the former `/organizer/group-matches`) and a Knockout tab with semifinals, the confirmed final start, the final, and the bracket (D-34). Court availability is shown on both. The old address redirects.
- Public: `/bracket` shows slots, teams, results, and winners. No login, no internal IDs, rendered per request. The home page links to it.
- Not included: third place, forfeits, placements, and finalizing (WP-10); automatic updates (WP-11).
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout was checked in a browser with in-memory data from 320 to 1300px, and at 200% text size at 320 and 640px.
- Not verified: the database-gated tests (including the new `knockout.database.test.ts`) and the authenticated E2E suite (extended through the final) were not run, because the development database variables were not set.

### WP-10 completion record

Implemented on 30 December 2026 on branch `wp-10-third-place-forfeits` and merged the same day through pull request #8 (merge commit 5e88523).

- Forfeits: `saveForfeit` in `src/tournament/forfeits.ts` stores 21–0, 21–0 with result type `forfeit` for any match of the open stage, through the shared write path that releases the court. A group forfeit also deletes lot outcomes it made obsolete. A forfeit can be replaced by set scores or by a forfeit of the other team while the stage is open; this supersedes the WP-07 rule that set scores never replace a forfeit.
- Third place: `setThirdPlaceEnabled` in `src/tournament/knockout.ts` works until finalization. The match is created with the final stage, or at once when it is turned on during the final stage. Turning it off deletes the match and its court assignment; a saved result is discarded only with confirmation.
- Placements: `src/tournament/placements.ts` calculates places 1 to 4 from saved results. Without a third-place match it compares the semifinal losers' signed point differences; equal means joint third and no fourth. Nothing derived is stored, and the `placements` table stays unused.
- Finalizing: `finalizeTournament` needs all required results, compares the placements with the ones the organizer confirmed, and sets stage `finalized`. No result, assignment, or third-place change is accepted afterwards.
- Organizer: Third place and Placements sections on the Knockout tab, and a forfeit form reached from the result form of each match. Public: `/bracket` shows the third-place match and the placements, Provisional until finalized.
- Not included: automatic updates (WP-11) and resets (WP-12).
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout was checked in a browser with in-memory data from 320 to 1300px, and at 200% text size at 320 and 640px.
- Not verified: the database-gated tests (including the new `third-place.database.test.ts`) and the authenticated E2E suite (extended through finalizing) were not run, because the development database variables were not set.

### WP-11 completion record

Implemented on 30 December 2026 on branch `wp-11-public-pages` and merged on 31 December 2026 through pull request #9 (merge commit 6a42b6d).

- Pages: Home (`/`), `/groups`, and `/matches` are new or rebuilt; `/upcoming`, `/standings`, and `/bracket` keep their content. All six share one read-only frame with the tournament name, stage, and navigation (`app/_public/`).
- Updates: `usePublicData` in `app/_public/use-public-data.ts` checks about every 5 minutes while the page is visible and once on return, and stops all automatic checks once the tournament is finalized. Every page has Refresh, the time of the last successful check, and an outdated-data notice after a failed check. Data is replaced in place, so scroll, focus, and the match filter stay.
- Data: `loadPublicSnapshot` in `src/tournament/public-data.ts` reads each page's data in one read-only, repeatable-read transaction, so a save is never half visible. It uses `readSnapshot` in `src/db/index.ts`, which returns or discards its connection even when the transaction cannot start. `GET /api/public/[section]` returns it as JSON without login and without internal IDs.
- A failed first load shows an error with a working Refresh and recovers by itself; this replaces the former error pages.
- The database-free E2E configurations now set an empty `DATABASE_URL`, because the home page reads the database. `tests/e2e/public.spec.ts` runs in CI with made-up endpoint answers.
- Decisions after review (D-36, 31 December 2026): planned matches and groups are public during preparation, and a finalized page checks only with Refresh. `startGroupStage` and the public preview share `loadGroupPlan`.
- Not included: resets and deployment (WP-12).
- No schema, migration, or dependency change.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. Layout was checked in a browser with made-up data at 320, 640, and 1280px, and at 200% text size at 320 and 640px.
- Not verified: the database-gated tests (`knockout.database.test.ts` now also reads the public snapshots) and the authenticated E2E suite (extended to visit every public page after finalizing) were not run, because the development database variables were not set. The public loaders have therefore not run against a real database yet.

### WP-12 record (implemented, PR open)

Implemented on 31 December 2026 on branch `wp-12-resets-deployment`. Not complete until merged and deployed.

- Resets: `resetTournament` in `src/tournament/resets.ts` performs the four FR-11 resets in any stage, each in one transaction under the current-tournament row lock. It refuses when the current tournament is not the one the organizer confirmed. Results, Groups, and Teams return to preparation; Everything deletes the tournament.
- Organizer: `/organizer/reset`, linked from the setup page, with a confirmation dialog that counts what is lost and starts on Cancel.
- Dependencies (D-37): Next.js 16, Vitest 5, jsdom 31, the React plugin 6, and the matching ESLint configuration. `npm audit` went from 21 findings to 4 moderate ones, all in `drizzle-kit`, a development tool; none affect production packages. `@eslint/eslintrc` is no longer needed and was removed. Node.js 22.22.2 or later is required.
- Next.js 16 adds its own instructions to `AGENTS.md`; this is turned off in `next.config.ts`.
- Deployment: `docs/13-deployment.md`. Performance: `npm run test:performance -- <address>`.
- Layout fixes: the gap under setup headings at 640px and below, and the cut-off stage badge at 320px with 200% text.
- No schema or migration change, and no new dependency.
- Verified: lint, typecheck, unit tests, build, and the database-free E2E suite. The setup, reset, and public pages (except upcoming games) were checked in a browser with made-up data at 320, 640, and 1280px, and at 200% text size at 320 and 640px. The performance check passed on a local production build with made-up 12-team data and a simulated database delay; this does not replace the check against production.
- Not verified: the database-gated tests (including the new `resets.database.test.ts`) and the authenticated E2E suite (extended with all four resets) were not run, because the development database variables were not set. The production deployment, its performance, and the rehearsal are still open.

## Rehearsal checklist

- [ ] Create 12 teams, groups, and courts.
- [ ] Complete group matches and verify assignment conflict prevention.
- [ ] Enter normal results, a 1–1 draw, and a forfeit.
- [ ] Resolve qualification ties, including lot entry.
- [ ] Progress through all knockout rounds and verify stage locks.
- [ ] Test both third-place paths, including equal semifinal differences.
- [ ] Verify automatic public updates, manual refresh, and stale-data behavior on a real phone.
- [ ] Test all reset flows in a non-production environment.
- [ ] Confirm production HTTPS, authorization, and data persistence.

## Tracking cadence

After each package, record completion date, actual effort, tests/manual verification, blockers, and open questions. At each sprint review, compare planned versus actual effort and update target dates explicitly. Sprint membership does not authorize implementation of a package the product owner has not named.

## Next action

WP-01 through WP-11 are complete. WP-12 is implemented with its pull request open. Next: run the database-backed tests, merge, deploy with `docs/13-deployment.md`, and complete the rehearsal checklist.
