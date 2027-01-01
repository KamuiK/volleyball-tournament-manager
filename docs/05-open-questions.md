# Decisions, open questions, and deferred items

Baseline approved: 2026-11-05
Requirements consolidated from the approved workshop. No architecture or implementation approval implied.

## Decision register
All decisions below were agreed on 2026-11-05 unless a different decision date is stated.

| ID | Topic / options considered | Decision |
|---|---|---|
| D-01 | 10-team-only versus 10–12; alternate formats | 10–12, two groups; retain existing rules document |
| D-02 | 11/12-team grouping and qualification | 5+6 / 6+6; top four per group |
| D-03 | Standard best-of-three versus supplied rules | Supplied phase-specific scoring and tie-breakers |
| D-04 | Timed schedule versus no schedule | No times/optimization in MVP; public timetable future feature |
| D-05 | Organizer/live scorekeepers/captains | One operator enters collected paper-sheet results |
| D-06 | Approval versus immediate publication | New results and corrections publish on save |
| D-07 | Dependency edits versus stage locks | Explicit stage confirmations; locked prior results; no reopening |
| D-08 | Required/optional third-place match | Optional, changeable until finalization |
| D-09 | No match / fallback placement | Semifinal signed point difference; equal means joint third |
| D-10 | Manual versus automatic public refresh | Always-enabled ~5-minute visible checks, return check, manual refresh, last successful check, stale indication; no user pause control |
| D-11 | English/German/bilingual | English-only, German-ready |
| D-12 | Local-only/public access | Public before event; existing Cloudflare domain; HTTPS |
| D-13 | Rosters versus team-level details | Team names only |
| D-14 | Multiple events/history interface | One current event; history-ready design, no history UI |
| D-15 | Archive resets versus discard | Discard reset attempts; granular and full reset |
| D-16 | Forfeit score and ranking impact | 2–0, 21–0/21–0, include administrative points |
| D-17 | Neither team available for third place | Disable match, use semifinal comparison |
| D-18 | Dedicated withdrawal/unfinished logic | Individual forfeits for withdrawals; no unfinished-match workflow |
| D-19 | Audit history and backup/export | Excluded |
| D-20 | Exceptional double absence elsewhere | Organizer resolves outside application |
| D-21 | Accessibility testing breadth | Practical baseline; no dedicated keyboard/screen-reader test pass |
| D-22 | Court setup and upcoming view | Named courts, manual assignments, public assigned matches |
| D-23 | Court queues/simultaneous assignments | One uncompleted match per court and per team |
| D-24 | Scope approval | Updated full MVP approved at 23:52 CET |
| D-25 | UI/UX design foundation | Add WP-02A as a documentation-first UI/UX design-foundation package. Scope: design tokens, component and interaction patterns, wireframes/screen specifications, accessibility implementation rules, and screen inventory. Exclusions: no implementation, no new features, no full design system, no localization, no WCAG conformance claim. Dependency: WP-01. Blocks: WP-04 and later UI-heavy packages. Decision date: 2026-11-06. |
| D-26 | Visual direction, typography, icons, and theming | Minimal, clean, content-first Apple-like mobile-web direction; system font stack; Lucide-style minimal icons rather than SF Symbols; token-based light theme with future palette/dark-mode adaptability; small reusable component inventory. No theme switching, dark mode, localization, or full design system in MVP. Decision date: 2026-11-06. Concrete values refined by D-27. |
| D-27 | UI design specification versus earlier visual decisions | The Figma Make designs for tournament setup and group matches/court assignment are recorded in docs/12-ui-design-spec.md and govern wherever they differ from docs/11 and the NFR-02 target sizes: 6px input/button and 8px panel radii; design type sizes expressed in rem; primary buttons 40px (46px full width) with 44px match-row selects and mobile icon buttons; divided rows instead of cards on desktop; focus color #1d5fbf; input border color accepted as designed; hover/focus tooltips with aria-label and a named confirmation for destructive actions; Roboto kept only as a font fallback. Business rules, scoring, stage locks, authorization, and reset behavior are unchanged, and score-entry controls keep the 44×44 target until designed. Decision date: 2026-12-11. |
| D-28 | WP-05 pairing generation and presentation | (1) Generate group pairings inside the Start group stage transaction (not a separate action, not computed on the fly). (2) Within each round, alternate Group A and Group B matches. (3) Feed teams to the circle-method generator in setup-list order (createdAt, then id). (4) Show pairings on an organizer-only page in WP-05; public views follow in WP-06/WP-11. Defaults: home/away assigned by generator position with no UI meaning; a bye is a note under the round, not a stored row; one global `sequence` per tournament follows the interleaved display order; no unique pair constraint in the database, enforced in application logic and tests. Round numbers and sequence are display guidance only and never block assignment or result entry. Decision date: 2026-12-12. Implemented and merged in WP-05. |
| D-29 | WP-06 public route, release path, and remove interaction | (1) Build a dedicated minimal public upcoming-games page in WP-06 (assigned uncompleted matches only: teams, group and round, court; no login, no times, no queue); WP-11 later expands the public experience and adds automatic updating. (2) Build and unit-test the court and team release function in WP-06 so all assignment conflict rules live in one place; WP-07 (results) and WP-10 (forfeits) call it when a result or forfeit is saved. (3) Removing an assignment uses an inline confirmation per the UI spec; moving a match to a free court needs no confirmation. Decision date: 2026-12-12. The WP-06 plan was approved on 2026-12-15 (D-31). |
| D-30 | Qualification format | Top two teams per group qualify directly for the semifinals (A1 vs B2, B1 vs A2); there are no quarterfinals; 10-team baseline is 20 group matches plus 3 knockout matches (24 with the optional third-place match). Supersedes the top-four-per-group quarterfinal rule in D-02. The requirements and sprint plan were updated to match on 2026-12-30. Decision date: 2026-12-14. |
| D-31 | WP-06 delivery and interaction | (1) Organizer court controls extend `/organizer/group-matches` (court select per match row, courts side panel). (2) Assigning or moving saves when a free court is selected, with no confirmation; removal is a separate Remove button with inline confirmation (applies D-29 decision 3). Only free courts are selectable; failures revert the select and name the team, court, and match. (3) The public upcoming-games page lives at `/upcoming`. (4) Delivery in two steps: Step A rules, server actions, loader and tests with no UI; Step B organizer UI and public page. (5) Documentation drift from D-30 is handled by a note in `docs/next-work-package.md` now and a full update during WP-08 planning. Decision date: 2026-12-15. |
| D-32 | Work-package workflow | Naming a work package approves it through to an open pull request (plan, edits, commits, push to its `wp-*` branch). Minor open questions get a logged default and are asked together after implementation; blockers are asked immediately. An independent reviewer agent checks each package before its pull request. Schema, migration, dependency, and safety-guard changes still need approval first, and the product owner merges. Replaces the per-plan, per-step, and per-prompt approvals. Defined in `.claude/skills/wp/SKILL.md`. Decision date: 2026-12-30. |
| D-33 | Label for the team without a match | In a five-team group, the team without a match in a round is shown as "Team is refereeing" instead of "Team has a bye". This is a display label only: no referee data is stored, no team is tied to a match or court, and assignment rules do not change. Six-team groups have no free team, so no refereeing team is shown. Supersedes the bye wording in D-28. Decision date: 2026-12-30. |
| D-34 | One organizer page for all matches | Group and knockout matches share `/organizer/matches` with two stage tabs, Groups and Knockout. Without a named tab the page opens the one for the current stage; the tab is part of the URL (`?stage=groups` or `?stage=knockout`) and never changes on its own. The courts panel is visible on both tabs. The former addresses `/organizer/group-matches` and `/organizer/knockout` redirect to their tabs. Supersedes the page address in D-31 (1). Decision date: 2026-12-30. |
| D-35 | WP-10 third place, forfeits, and placements | (1) A forfeit can be corrected with confirmation while its stage is open, by set scores or by a forfeit of the other team; this replaces the WP-07 rule that set scores never replace a forfeit. (2) A forfeit is recorded from the result form of the match, not from a separate row button. (3) The third-place match is off for a new tournament. (4) Spectators see placements in a section of `/bracket`, not on a separate page. (5) Placements are calculated from the locked results and not stored; the `placements` table stays unused. (6) Turning off an unplayed third-place match needs confirmation only when it has a court; discarding a saved result always does. (7) Without a third-place match, third place is shown once the final stage starts. Decision date: 2026-12-30. |
| D-36 | WP-11 public pages | (1) Matches are always public. During preparation, `/matches` shows the planned group matches calculated from the teams assigned so far, and `/groups` shows the groups, both with a note that they can still change. Nothing is stored before Start group stage, which saves the same plan. (2) Once a page has received the finalized state, it checks again only with Refresh, not on return; this narrows FR-10. (3) Home lists the five most recently saved results, and a corrected result moves to the top. (4) Completed matches do not show their court to spectators. (5) The match filter offers All, Group A, Group B, and Knockout and is not part of the URL. (6) `/groups` and `/standings` stay separate pages. Decision date: 2026-12-31. |
| D-37 | WP-12 launch conditions | (1) Production runs on Vercel with the Neon `main` branch. The product owner creates the accounts, enters the secrets, and runs the production migration, following `docs/13-deployment.md`. (2) The address is a subdomain of the existing Cloudflare-managed domain. It is not written in the public repository. (3) Next.js 16, Vitest 5, jsdom, the React plugin, and the ESLint configuration are upgraded before launch, without new packages. (4) The NFR-03 targets are tested with Chromium at 390px, a processor slowed down four times, 1.6 Mbit/s with 150 ms latency, 12-team data, and 50 spectators refreshing at once. Decision date: 2026-12-31. |
| D-38 | WP-12 resets and court names | (1) Renaming a court also changes the name shown on its completed matches; this narrows FR-01. (2) A results reset returns to preparation, and matches are generated again at Start group stage. (3) Reset everything deletes the tournament, and the organizer creates a new one. (4) Every reset needs one confirmation dialog, without typing a word. (5) Next.js does not add its own instructions to `AGENTS.md`. Decision date: 2026-12-31. |
| D-39 | Test site with test helpers | A separate Vercel project with its own Neon branch lets other people test the app. Only there, `NEXT_PUBLIC_TEST_HELPERS=true` includes the test helper buttons in a production build. They still need an allowlisted organizer. The setting is never added to the production project, whose build leaves the buttons out and whose server refuses their actions. Steps in `docs/13-deployment.md`. Decision date: 2027-01-01. |

## Open product-scope questions
None blocking the approved MVP baseline. New requirements require explicit scope review.

## Phase 2 decisions — intentionally deferred
| ID | Topic | Options / direction | Status |
|---|---|---|---|
| P2-01 | Hosting | Evaluate Vercel, Cloudflare, or homelab/Docker against approved needs; domain provider does not dictate host | Resolved by D-37: Vercel with Neon `main` |
| P2-02 | Stack, storage, ORM, migrations | Small conventional stack; reversible choices; persistent data and history-ready boundaries | Open |
| P2-03 | Organizer authentication | GitHub OAuth through Auth.js v5; GitHub username allowlist via `ORGANIZER_GITHUB_LOGINS`; JWT sessions; exact dependency pin `next-auth@5.0.0-beta.32`; no public registration or user-management interface | Resolved; decision date: 2026-11-10. WP-03 complete; verification results and limitations are recorded in `docs/10-sprint-plan.md`. Production OAuth configuration remains deferred to deployment. |
| P2-04 | Domain and deployment | Exact hostname, DNS, HTTPS, environments, secrets, maintenance | Resolved by D-37; steps in `docs/13-deployment.md`. Not deployed yet |
| P2-05 | Verification | Repeatable device/network and spectator-load profile, browsers, unit/integration/E2E tooling | Resolved by D-37; `npm run test:performance` |
| P2-06 | Pairing details | Deterministic round-robin/interleave algorithm, handling unequal round sizes, presentation | Resolved by D-28; decision date: 2026-12-12. Circle method, alternating groups within a round, setup-list team order; 5 rounds for any 5- or 6-team group. Implemented in WP-05. |
| P2-07 | Setup safeguards | Team-name ambiguity validation and safe editing boundaries after play starts | Open; cannot invalidate recorded results. Current implementation: case-insensitive uniqueness and lock of team names and groups after start. |
| P2-08 | Tie entry UI | Record organizer-performed lot outcome without changing scores | Implemented in WP-08: the organizer enters the complete drawn order of the tied teams on the Groups tab of `/organizer/matches`; stored separately from scores. |
| P2-09 | Reset presentation | State after each granular reset, setting defaults, dependent-data clearing | Implemented in WP-12: every reset returns to preparation and keeps the third-place setting, except Everything, which deletes the tournament. Page `/organizer/reset` |
| P2-10 | Repository and agents | Git/GitHub, AGENTS.md, Codex Free workflow; later Hermes/OpenRouter compatibility | Open |

## Carry-forward design checks
- Match identity independent of court, display order, or future start time.
- Results/standings do not require schedule information.
- Represent bracket slots before participants are known.
- Court assignment conflicts use uncompleted assignments, not live-status detection.
- Locking results must not inherently lock future timetable editing.
- Historical tournament separation possible without adding historical UI now.
- Localization possible later; no speculative paid tooling or scheduling engine.

## Assumptions and accepted limitations
- One active operator/client; no concurrency editing interface.
- Upcoming means assigned and without a recorded result, not verified live.
- Paper entry can lag play; a court cannot receive another assignment until released by result entry or explicit unassignment.
- Signed semifinal point difference is an accepted placement convention despite different opponents/set counts.
- No automatic third/fourth assignment beyond agreed rules; no comprehensive lower-place ranking.
- Archived history is not created by reset; retention/start-next-event workflow remains future work.
- Stage transitions are operational approvals, confirmed before next-stage play.
- A late team is handled operationally: all registered teams must be entered before Start group stage, matches may be played in any order, and a team that never arrives is handled by individual forfeits (D-18). Group results must be complete before semifinals. No lateness-specific logic is added.

## Next steps
1. Review these consolidated documents for transcription errors, not reopen approved scope implicitly.
2. Begin Phase 2 architecture and technical setup evaluation.
3. Produce architecture/setup/deployment/model documents, README and AGENTS drafts.
4. Plan implementation work packages only after architecture decisions.
5. No implementation until work-package breakdown and first package are explicitly approved.
