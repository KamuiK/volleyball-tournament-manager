# UI design specification

Status: Approved by the product owner | 2026-12-11. Decisions D9-D17 added 2026-12-11 after the WP-04 Step A review.
Visual reference: branch `figma/jungle-boots-848c` (commit 5ad7a75), generated with Figma Make.

This document turns the approved Figma Make designs into an implementation reference. It does not authorize implementation. Any UI work still requires an approved work package.

## Precedence

Decided 2026-12-11: this document supersedes conflicting visual and presentation decisions in earlier documents, including docs/11 and the target-size values in NFR-02 of docs/04. Where they disagree with this document, this document governs.

1. Business rules: [Functional requirements](03-functional-requirements.md) and [Tournament format baseline](tournament-format-baseline.md). The design never changes tournament rules, scoring, stage locks, authorization, or reset behavior.
2. Visual language, tokens, sizes, component styles, and screen layouts: this document.
3. Interaction and accessibility patterns where this document is silent: [UI/UX design foundation](11-ui-ux-design-foundation.md).
4. Other non-functional rules where this document is silent: [Non-functional requirements](04-non-functional-requirements.md).

The Make output is a visual reference only. Do not copy its mock data, mock behavior, validation, or structure into the application. If the design conflicts with a business rule, stop and report the conflict.

## Reference files (Figma branch)

| File | Purpose |
| --- | --- |
| `app/tournament-setup.css` | Tokens and shared component styles |
| `app/page.tsx` | Tournament setup screen and state reference |
| `app/group-matches/page.tsx` | Group matches and court assignment screen |
| `app/group-matches/group-matches.css` | Match-list styles |

The `app/globals.css` styles for `.setup-*` and `.auth-*` on the same branch are the earlier WP-04 implementation, not the new design.

## Visual direction

- Minimal, organizer-first utility interface; light theme only.
- Flat surfaces: 1px borders and tinted fills, no drop shadows, no nested cards.
- Teams, courts, and matches are divided rows, not cards. Stack rows on narrow screens.
- Green primary; Group B uses a muted blue. Group identity is always also shown as the text A or B.
- Icon buttons for familiar row actions with accessible names and tooltips; text labels for primary and destructive actions.
- No decorative imagery, and no text that describes the design itself.

## Design tokens

Use these as CSS custom properties. Do not hard-code values in feature CSS.

| Token | Value | Use |
| --- | --- | --- |
| `--color-background` | `#f2f5f1` | Page background |
| `--color-surface` | `#fbfcfa` | Panels, inputs |
| `--color-surface-raised` | `#f7f9f6` | Table headers, topbar |
| `--color-border` | `#ced7d0` | Dividers |
| `--color-border-strong` | `#9eaca2` | Input borders |
| `--color-text` | `#102019` | Primary text |
| `--color-text-secondary` | `#4e6156` | Secondary text |
| `--color-text-disabled` | `#748279` | Disabled text |
| `--color-primary` | `#176b45` | Primary actions, Group A |
| `--color-primary-hover` | `#105638` | Primary hover |
| `--color-primary-soft` | `#e7f2eb` | Primary tint |
| `--color-group-b` | `#3e668f` | Group B accent |
| `--color-group-b-soft` | `#eaf0f6` | Group B tint |
| `--color-success` / `-soft` | `#176b45` / `#e7f2eb` | Success |
| `--color-warning` / `-soft` | `#795800` / `#fbf3d9` | Warning |
| `--color-danger` / `-soft` | `#a32820` / `#fbecea` | Error, destructive |
| `--color-focus` | `#1d5fbf` | Focus outline |
| `--radius-input` | `6px` | Inputs, buttons |
| `--radius-panel` | `8px` | Panels |
| `--space-1`..`--space-12` | 4, 8, 12, 16, 24, 32, 48px | Spacing scale |

Badges and status pills use a fully rounded radius (999px). Table rows have no radius.

### Contrast check (computed from the token values)

| Pair | Ratio | Result |
| --- | ---: | --- |
| Text on surface | 16.4:1 | Pass |
| Secondary text on surface | 6.4:1 | Pass |
| White on primary | 6.5:1 | Pass |
| White on danger | 7.3:1 | Pass |
| Primary text on primary-soft | 5.7:1 | Pass |
| Group B text on its tint | 6.3:1 | Pass |
| Danger message on danger-soft | 8.4:1 | Pass |
| Focus outline on surface | 5.9:1 | Pass |
| Input border (`border-strong`) on surface | 2.3:1 | Accepted, see D6 |
| Disabled text on surface | 3.9:1 | Exempt as disabled |

This project makes no verified WCAG conformance claim. These figures guide token choices only.

## Typography

- Font stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. One family; hierarchy comes from weight and size.
- Weights: 550 labels, 620-650 names and headings, 680 page title.
- Use tabular numerals for counts, ranks, rounds, and scores.
- Uppercase small-caps only for table column headers.
- Design sizes: page title 25-32px, section heading 18px, row text 13px, captions and badges 12px. No text below 12px. Express sizes in rem so text scales with user settings and 200% zoom.

## Controls and sizing

| Control | Design size | Note |
| --- | --- | --- |
| Input and select | 40px high (44px in match rows) | Labels: see D11 |
| Primary button | 40px (46px full width) | Design value governs, see D3 |
| Small button | 34px | Secondary actions only |
| Icon button | 34px (44px at 420px and below in match rows) | At least 24px |
| Focus | 3px outline, 2px offset, `--color-focus` | Never remove |

## Component inventory

| Component | Variants and rules |
| --- | --- |
| Button | primary, secondary, tertiary, danger, small, full width; disabled and loading (spinner plus text) |
| Icon button | 1.8px stroke line icons; `aria-label` required; tooltip on hover and focus |
| Input and select | Visible or screen-reader label (see D11), helper text, error state with text under the field |
| Badge | neutral, group-a, group-b, success, warning, danger, locked; text always present |
| Row state pill | saving, saved, failed, loading, locked; shown only when not default |
| Team row | number, name input, group select, state (only when not default), delete |
| Court row | symbol, name input, state (inline, only when not default), delete (disabled with lock icon and explanation when assigned) |
| Match row | teams, group badge, state, court select, actions (move, remove) |
| Inline message | neutral, danger, success, locked; names the exact team, court, or match |
| Inline confirm | states exact consequence, Cancel and Confirm, no undo wording where applicable; layout wraps by available width (D15) |
| Dialog | high-impact actions; focus starts on Cancel |
| Readiness panel | checklist, specific blockers, primary action, sticky on desktop |
| Empty and loading states | explain what is missing and what to do; no fabricated data |

## Screen: Tournament setup (WP-04)

Layout: topbar, page header (stage badge), two columns on desktop (main column 1fr, side panel 314px, 36px gap). Main column: Teams, then Courts. Side panel: readiness checklist and Start group stage. Below 900px the panel moves above the lists; at 640px and below rows stack with the delete button at the top right.

Teams header: title, subtitle, and the group-size summary as two separate chips (A and B), each with a circular letter badge and the real team count. There is no Add button in the header (D9); the entry form is an inline add row below the list. The Courts header holds the title and subtitle only; its entry form is also an inline add row below the list.

Rows: on desktop the column headings serve as the visible labels, and every control keeps a visually hidden programmatic label (D11). Names save on Enter or blur when changed, Escape reverts, and there is no per-row Save button (D12). The state column is empty by default (D13). The Courts list has no STATE heading; court states show inline next to the name (D10).

Readiness checklist (D14): team count, unassigned-team count, group sizes, named courts, and all changes saved. Blockers name the affected teams, groups, or courts, with long lists capped.

Required states: empty tournament; partial setup; valid 10, 11, 12 team splits; unassigned team; duplicate or empty team and court name; row saving, saved, failed, loading, locked; inline delete confirmation; locked court deletion message; Start group stage in ready, blocked (with named blockers), saving, failed, started; read-only teams and groups after start with court actions still available.

The design shows a delete icon on every row; this is accepted.

## Screen: Group matches and court assignment (WP-05, WP-06)

Layout: same two-column shell. Main column: rounds, each a header (round name and match count) over a table-like list; stage badge in the header. Side panel: court availability (free or occupied, with the assigned match) and a rules summary. Below 1060px the panel moves above the list; below 760px of available row width match rows stack (teams, group badge and state, court select, actions); below 420px actions go full width at 44px.

Rows: teams (ellipsis on overflow), group badge, status, court select, actions. Show a chip only when the state is not the default. The court appears only in the court select or completed result, not duplicated in the status column.

Required states: unassigned; assigned (court shown, move and remove); saving, saved, failed; team conflict; court conflict; match already assigned; all courts occupied; move to free court; remove confirmation; completed (result and historical court, no court actions; a Correct action while the group stage is open); forfeit (labelled Forfeit, assignments released); five-team round with a refereeing team (D-33); group stage not started; all matches completed; loading.

Conflict messages name the team, court, and match, for example the team is already on a court, or the court is already assigned to a named match.

Result entry and standings (WP-07): each match row has a Result action (Correct once completed) that opens a score form inside the row, with one row per set, one column per team, and 44px score inputs. Replacing a saved result needs an inline confirmation naming the old and new result. Standings follow the rounds, one table per group, with a Provisional badge until the group is complete; table points come directly after the team name so they stay visible on phones, and wide tables scroll inside their own region.

Ties and semifinals (WP-08): a Semifinals section follows the standings. Each tie that needs lots is a bordered panel with a Lots needed or Lots recorded badge, the reason for the tie, and one select per rank; changing a recorded order needs an inline confirmation. Blockers are listed above the Start semifinals button, whose inline confirmation names both pairings and what is locked. Ranks decided by lots carry an asterisk and a note in every standings table.

Stage tabs (WP-09, D-34): group and knockout matches share one page. Two underlined tabs, Groups and Knockout, sit between the page header and the columns, are links at least 44px high, and mark the open one with `aria-current`. At 640px and below they share the full width. The courts panel stays on both tabs; the rules panel shows the rules of the open tab.

Knockout matches (WP-09): the Knockout tab uses the same two-column shell and match rows, with a neutral SF1, SF2, or Final badge instead of the group badge. The score form shows a third set only at one set each. The Final section lists blockers above the Start final stage button, whose inline confirmation names the finalists and what is locked. The bracket shows one bordered panel per match with slot, team, Winner badge, and result; semifinals and final are joined by lines when the available width is at least 640px and stack in playing order below that. The public bracket page uses the same component.

Third place, forfeits, and placements (WP-10): the result form has a Record a forfeit action that opens a separate form with one radio button per team; saving needs an inline confirmation naming both teams and the score. The Knockout tab adds a Third place section with a Match on or Match off badge and one button to change it, with an inline confirmation when a result or court assignment is lost. A Placements section lists places 1 to 4 as divided rows with a Provisional or Final badge and the reason for third place; Finalize tournament follows the same blocker and confirmation pattern as Start final stage. The bracket shows the third-place match below the final, without connecting lines. The public bracket page repeats the placements.

## Screen: Public pages (WP-11)

Layout: the same single-column shell on every page: topbar with tournament name and stage, navigation, page header, update status, content. The navigation uses the underlined links of the stage tabs, 44px high, in the order Home, Groups, Matches, Upcoming, Standings, Bracket; at 640px and below it becomes a grid, so no page is hidden behind sideways scrolling.

Update status: the time of the last successful check, a note on how often the page checks (or, once finalized, that automatic checks have stopped), and a Refresh button (44px high) that reads Checking… while a check runs and keeps the focus. After a failed check a neutral message below it says that the page may be out of date; the last data stays visible. Only a failed first load uses the danger message.

Content: Home shows placements (once finalized), upcoming games, and the latest results. Groups lists teams, with rank and points once there are results. Matches lists every match by round with its result, "Assigned to" and the court, or "No result yet", and filters by group or knockout. During preparation, Matches shows the planned matches and Groups the current groups, each below a one-line note that they can still change (D-36). Assigned matches are never described as being played.

## Screen: Resets (WP-12)

`/organizer/reset`, linked from a Reset section at the end of the setup page. One divided row per reset, smallest first, says what it deletes and keeps, with a secondary button in the danger color (44px high). Confirmation is a modal dialog, because the loss is high: it counts the data that is deleted, says that it cannot be undone, starts on Cancel, and closes with Escape. A failure is shown inside the open dialog. After success the page shows the outcome and stays open.

## Resolved decisions (2026-12-11)

The product owner decided that the design governs wherever it differs from earlier documents.

| ID | Topic | Decision | Earlier value it replaces |
| --- | --- | --- | --- |
| D1 | Radius | 6px inputs and buttons, 8px panels | docs/11: 0, 4, 8px |
| D2 | Type sizes | Design sizes (12-13px for rows and captions), expressed in rem | docs/11: 0.875rem minimum for essential text |
| D3 | Primary button height | 40px (46px full width); 44px for match-row selects and mobile icon buttons | NFR-02: primary buttons at least 44x44 |
| D4 | Rows vs cards | Divided rows on desktop, stacked on mobile | docs/11: cards for matches, teams, courts |
| D5 | Focus color | `#1d5fbf` | WP-04 implementation: `#8a4b00` |
| D6 | Input border contrast | `--color-border-strong` stays `#9eaca2` (2.3:1) | No earlier rule; 3:1 is a common guideline |
| D7 | Tooltips | Hover and focus; `aria-label` always present; destructive actions always use a confirmation naming the record | None |
| D8 | Font stack | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; Roboto kept only as a fallback | docs/11 (same stack) |
| D9 | Add controls | No Add buttons in the Teams or Courts headers. Entry forms are inline add rows below each list. | Header Add team button in the design reference |
| D10 | Courts list | No STATE column heading. Court states (saving, saved, failed, locked) show inline next to the name. | Court row with a headed state column |
| D11 | Row labels | On desktop the column headings are the visible labels and each control keeps a visually hidden programmatic label. Visible labels return at 640px and below. | Visible labels in every row |
| D12 | Name editing | No per-row Save button. Names save on Enter or blur when changed; Escape reverts; Enter retries after a failed save. Unsaved or failed drafts block Start. | Per-row Save buttons in the WP-04 checkpoint |
| D13 | Row state | The state column is empty by default; pills appear only for saving, saved, failed, loading, or locked. | A/B and Unassigned badges in every row |
| D14 | Readiness checklist | Items: team count, unassigned-team count, group sizes, named courts, all changes saved. Blockers name the affected records, with long lists capped. The server's start validation stays authoritative and unchanged. | Single start-time message and an assigned-team count |
| D15 | Confirmations and tooltips | Inline confirmations wrap by available width, so they stack in the 314px panel. The Sign out tooltip opens below its button. | Viewport-only stacking; all tooltips above their buttons |
| D16 | Setup data | `loadSetup()` exposes a read-only per-court assigned flag, and readiness blockers come from one shared pure function. No schema or mutation change. | Loader without assignment status |
| D17 | Panel shape | The 8px panel radius is kept; the reference's edge-to-edge mobile shell is not adopted. | Reference mobile shell |

Consequences to handle in a later documentation package: NFR-02 in docs/04 and the visual values in docs/11 still contain the earlier values (docs/11 carries a pointer note), and the WP-12 manual checks of touch targets and contrast should be written against this document.

## Mock data not to implement

- The completed group row shows 2-1. A group match ends 2-0, 1-1, or 0-2.
- Court availability shows all courts occupied while rows show a free court. Real data must be consistent.
- Mock rows with simultaneous conflicts are state demonstrations, not a real screen.

## Not yet designed

Nothing in the approved MVP.

## Rules for implementation

- Read AGENTS.md, this spec, and docs/11 before any UI work.
- Build shared components once and reuse them; do not copy Make output.
- Do not add dependencies without approval. Use the existing icon approach; Lucide-style line icons only.
- Preserve independent saving states, no page-wide form locking, and inline confirmations.
- Server-side authorization, validation, and stage locks remain authoritative.
- Do not claim WCAG conformance.
