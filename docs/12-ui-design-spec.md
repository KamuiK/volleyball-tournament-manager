# UI design specification

Status: Draft for review | 2026-12-11
Visual reference: branch `figma/jungle-boots-848c` (commit 5ad7a75), generated with Figma Make.

This document turns the approved Figma Make designs into an implementation reference. It does not authorize implementation. Any UI work still requires an approved work package.

## Precedence

1. Business rules: [Functional requirements](03-functional-requirements.md) and [Tournament format baseline](tournament-format-baseline.md).
2. Non-functional rules: [Non-functional requirements](04-non-functional-requirements.md).
3. Interaction and accessibility patterns: [UI/UX design foundation](11-ui-ux-design-foundation.md).
4. Visual language and screen layouts: this document.

The Make output is a visual reference only. Do not copy its mock data, mock behavior, validation, or structure into the application. If the design conflicts with a requirement, stop and report the conflict.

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
| Input border (`border-strong`) on surface | 2.3:1 | Below 3:1, see deviation D6 |
| Disabled text on surface | 3.9:1 | Exempt as disabled |

This project makes no verified WCAG conformance claim. These figures guide token choices only.

## Typography

- Font stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. One family; hierarchy comes from weight and size.
- Weights: 550 labels, 620-650 names and headings, 680 page title.
- Use tabular numerals for counts, ranks, rounds, and scores.
- Uppercase small-caps only for table column headers.
- Design sizes: page title 25-32px, section heading 18px, row text 13px, captions and badges 12px. No text below 12px.

## Controls and sizing

| Control | Design size | Requirement |
| --- | --- | --- |
 
| Input and select | 40px high (44px in match rows) | Keep visible labels |
| Primary button | 40px (46px full width) | NFR-02 requires 44px, see D3 |
| Small button | 34px | Secondary actions only |
| Icon button | 34px (44px at 420px and below in match rows) | At least 24px |
| Focus | 3px outline, 2px offset, `--color-focus` | Never remove |

## Component inventory

| Component | Variants and rules |
| --- | --- |
 
| Button | primary, secondary, tertiary, danger, small, full width; disabled and loading (spinner plus text) |
| Icon button | 1.8px stroke line icons; `aria-label` required; tooltip on hover and focus |
| Input and select | Visible or screen-reader label, helper text, error state with text under the field |
| Badge | neutral, group-a, group-b, success, warning, danger, locked; text always present |
| Row state pill | saving, saved, failed, loading, locked; shown only when not default |
| Team row | number, name input, group select, state, delete |
| Court row | symbol, name input, state, delete (disabled with lock icon and explanation when assigned) |
| Match row | teams, group badge, state, court select, actions (move, remove) |
| Inline message | neutral, danger, success, locked; names the exact team, court, or match |
| Inline confirm | states exact consequence, Cancel and Confirm, no undo wording where applicable |
| Dialog | high-impact actions; focus starts on Cancel |
| Readiness panel | checklist, specific blockers, primary action, sticky on desktop |
| Empty and loading states | explain what is missing and what to do; no fabricated data |

## Screen: Tournament setup (WP-04)

Layout: topbar, page header (stage badge), two columns on desktop (main column 1fr, side panel 314px, 36px gap). Main column: Teams, then Courts. Side panel: readiness checklist and Start group stage. Below 900px the panel moves above the lists; at 640px and below rows stack with the delete button at the top right.

Teams header: title, subtitle, group-size summary (A and B counts) and Add team button grouped on the right.

Required states: empty tournament; partial setup; valid 10, 11, 12 team splits; unassigned team; duplicate or empty team and court name; row saving, saved, failed, loading, locked; inline delete confirmation; locked court deletion message; Start group stage in ready, blocked (with named blockers), saving, failed, started; read-only teams and groups after start with court actions still available.

The design shows a delete icon on every row; this is accepted.

## Screen: Group matches and court assignment (WP-05, WP-06)

Layout: same two-column shell. Main column: rounds, each a header (round name and match count) over a table-like list; stage badge in the header. Side panel: court availability (free or occupied, with the assigned match) and a rules summary. Below 1060px the panel moves above the list; below 760px match rows stack (teams, group badge and state, court select, actions); below 420px actions go full width at 44px.

Rows: teams (ellipsis on overflow), group badge, status, court select, actions. Show a chip only when the state is not the default. The court appears only in the court select or completed result, not duplicated in the status column.

Required states: unassigned; assigned (court shown, move and remove); saving, saved, failed; team conflict; court conflict; match already assigned; all courts occupied; move to free court; remove confirmation; completed (result and historical court, no actions); forfeit (labelled Forfeit, assignments released); five-team round with a bye; group stage not started; all matches completed; loading.

Conflict messages name the team, court, and match, for example the team is already on a court, or the court is already assigned to a named match.

## Deviations and decisions

| ID | Topic | Design | Existing rule or concern | Recommendation |
| --- | --- | --- | --- | --- |
| D1 | Radius | 6px inputs, 8px panels | docs/11 lists 0, 4, 8px | Adopt the design values and update docs/11 |
| D2 | Type sizes | 12-13px for rows and captions in px | docs/11 uses rem and says essential instructions should not be smaller than 0.875rem | Use rem equivalents; keep essential instructions at 14px or larger |
| D3 | Primary button height | 40px (46px full width) | NFR-02: primary buttons at least 44x44 | Set primary and score-entry controls to 44px |
| D4 | Rows vs cards | Divided rows | docs/11 suggests cards for matches, teams, courts | Keep rows on desktop; stack on mobile |
| D5 | Focus color | `#1d5fbf` | WP-04 implementation uses `#8a4b00` | Use the design token |
| D6 | Input border contrast | 2.3:1 | UI boundaries at 3:1 are recommended | Darken `--color-border-strong` to reach 3:1 |
| D7 | Tooltips | Shown on hover and focus | No hover on touch | Keep `aria-label`; never rely on a tooltip alone for destructive actions |
| D8 | Font stack | Omits Roboto | docs/11 includes it | Use the docs/11 stack |

## Mock data not to implement

- The completed group row shows 2-1. A group match ends 2-0, 1-1, or 0-2.
- Court availability shows all courts occupied while rows show a free court. Real data must be consistent.
- Mock rows with simultaneous conflicts are state demonstrations, not a real screen.

## Not yet designed

Result entry, standings and tie resolution, stage transitions, knockout bracket, third place and forfeits, public pages, and resets follow the patterns above and the specifications in docs/11. Design these in code from this spec; request a Make visual only if a new pattern is needed.

## Rules for implementation

- Read AGENTS.md, this spec, and docs/11 before any UI work.
- Build shared components once and reuse them; do not copy Make output.
- Do not add dependencies without approval. Use the existing icon approach; Lucide-style line icons only.
- Preserve independent saving states, no page-wide form locking, and inline confirmations.
- Server-side authorization, validation, and stage locks remain authoritative.
- Do not claim WCAG conformance.
