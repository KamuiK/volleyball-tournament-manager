# Product brief

Status: Approved MVP baseline; implementation in progress
Approval date: 2026-11-05
Last updated: 2026-12-11
Phase: Phase 4 — Implementation support (WP-01, WP-02A, WP-02, WP-03 complete; WP-04 in progress, UI-A checkpointed)

## Purpose
Provide a mobile-first web application for operating one current amateur mixed-volleyball tournament: teams, courts, match assignments, results, standings, and knockout progression.

## Target users
- Organizer/results operator: prepares the tournament, assigns courts, enters paper-sheet results, corrects errors, and advances stages.
- Players and spectators: view upcoming assigned games, results, standings, and bracket without login.

## Tournament context
- 10–12 teams, two groups: 5+5, 5+6, or 6+6.
- Each group plays a single round robin; its top two qualify directly for the semifinals.
- Team information consists only of team names.
- Mixed-team composition and skill eligibility are enforced outside the application.
- Paper score sheets are collected and entered by one active operator/client after matches.
- Court assignment is manual. Timed scheduling is excluded.
- Rules source: Mixed_Volleyball_Regelblaetter_ueberarbeitet.pdf, supplemented by approved workshop decisions (see 05-open-questions.md) and the functional requirements.

## UI/UX design foundation
The MVP includes a lightweight, documentation-first UI/UX design foundation to keep organizer and public experiences consistent, minimal, clean, mobile-friendly, and accessible. It defines shared design tokens, reusable component patterns, screen specifications, and accessibility implementation rules.

The visual direction is minimal and content-first, with a clean Apple-like mobile-web feel rather than a copied Apple interface. The app uses the system font stack and a consistent, minimal icon style. Visual styling is token-based so the color palette can be adjusted later without redesigning individual screens. The MVP ships one clean light theme; dark mode, German localization, and a comprehensive design system remain out of scope.

The approved Figma Make designs for the setup and group-matches screens are recorded in docs/12-ui-design-spec.md (approved 2026-12-11). That document defines the concrete tokens, sizes, components, and screen layouts, and governs where it differs from earlier visual decisions. It never changes business rules.

## Success criteria
- The organizer can prepare teams, groups, and courts, then explicitly start play.
- Court and team assignment conflicts cannot be saved.
- Valid saved results immediately affect public data, standings, and applicable progression.
- Stage confirmation permanently locks earlier results in the normal workflow.
- The tournament works with or without a third-place match.
- Spectators can use the public pages on phones without accounts.
- Reset actions clearly identify and delete the intended data without requiring an archive.

## Explicit non-goals (MVP)
- Timed scheduling, durations, rest optimization, automatic court allocation, or court queues.
- Live rally scoring, court-side accounts, and multi-operator editing workflows.
- Players, rosters, contacts, origins, skill-level fields, or statistics. This includes MVP voting, which is a future consideration below.
- Notifications, multiple active tournaments, seasons, historical browsing, or tournament selection.
- German translations at launch, audit history, backup/restore, or export features.
- Interrupted-match handling, bulk withdrawals, arbitrary tournament formats, or a general scoring-rule editor.
- Dedicated keyboard/screen-reader testing or a verified WCAG conformance claim.

## Future considerations, not MVP features
- A manually maintained public timetable; automatic scheduling is a separate uncommitted capability.
- German localization.
- Historical views for organizers and spectators. Underlying design must support historical tournaments, but no history interface or retained-new-event workflow is required now.
- MVP player voting (see below).

### Future feature: MVP player voting
Intent: for each match, visitors can vote for the match's most valuable player (MVP). At the end of the tournament, the player with the most votes across all matches receives the tournament MVP title.

Status: Idea only. It is not approved, not in the backlog, and not part of any work package. Adding it requires an explicit scope review.

Known conflicts with the approved baseline:
- It needs player names, which conflicts with D-13 (team names only) and the "no players/rosters" non-goal.
- It needs public write access, which conflicts with NFR-05 (public pages are read-only, without login).
- Per-match voting needs match-level eligibility (voting window, completed matches only), which the current design does not define.

Design guardrails now, at no MVP cost:
- Keep match identity independent of court, order, or time (already required).
- Keep the tournament-level data model open to adding players later, without any player fields in the MVP.
- Do not build voting tables, endpoints, or UI until the feature is approved.

Open questions for the future scope review:
1. Who can vote (anyone, team members only, or players with a code)?
2. How is vote abuse limited without accounts (one vote per device, per-match codes, or organizer-distributed tokens)?
3. Who can be voted for (rosters per team, or both teams' players per match)?
4. When does voting open and close (after result entry, or only until stage lock)?
5. Is the leaderboard public during the tournament or revealed at the end?
6. How are tied vote totals resolved?
7. Is the winner announced in the app, and does the title persist after a reset?

## Prioritized backlog
All items below are Must have; ordering is a product sequence, tracked as work packages in 10-sprint-plan.md.
1. Authorized organizer access, team/court setup, group allocation, and setup validation.
2. Group pairings and stable round-robin display order.
3. Court assignment, conflict prevention, and public upcoming games.
4. Completed result entry, validation, correction, and group standings.
5. Tie resolution, explicit stage transitions, and locking.
6. Knockout bracket and advancement.
7. Optional third-place match and alternative placement.
8. Forfeits and individual withdrawal handling.
9. Public mobile pages and automatic updates.
10. Granular resets and full reset.
11. Agreed quality checks, HTTPS, persistence, and public deployment.
12. English-only delivery with history/timetable/localization-ready design review.

## Assumptions
- One active operator/client; paper sheets remain the operational source for checking entries.
- Organizers confirm stages before authorizing the next round on court.
- No reliable live match-start status is available.
- Only group ranks and explicitly determined knockout placements are required; no full ranking of all eliminated teams.
- Reset discards an attempt and is not historical archiving.

## Next steps
Implementation follows docs/10-sprint-plan.md. WP-04 (tournament setup) is in progress and is not complete until its outstanding verification is reviewed. Each later work package requires separate approval before implementation.
