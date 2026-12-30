@AGENTS.md

# Claude Code workflow

## Work packages
- When I name a work package to work on (for example "work on WP-07" or `/wp 07`), use the `wp` skill. Naming it approves the whole package: plan, edits, commits, push to its `wp-*` branch, and the pull request.
- Do not wait for approval of plans or steps. Collect minor open questions, choose a default, and ask me about all of them after implementing. Ask immediately only for blockers, as defined in the `wp` skill.
- The skill's `wp-reviewer` subagent is requested by me as part of every package. Do not start other subagents for a package unless I ask.
- Never start a package I have not named, even if the handoff names it as next.

## Always ask first
- Any schema or migration change, new dependency, or change to a safety guard.
- Merging. I merge pull requests myself.
- Work outside a named package: ask before committing or pushing it.
- Never commit to or push `main` directly.

## Database and secrets
- The repository is public. Never print, log, or commit secrets, connection strings, or tokens.
- Do not read `.env*` files or paste their contents. If a command needs the development database, tell me which variables it needs and I will provide them in the shell.
- Run database checks only against the confirmed development Neon branch, only through the existing guard in `tests/support/development-neon-target.mjs`. Never weaken that guard and never use production data.
- Delete development data only with my explicit approval for that specific delete.

## Implementation habits
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before declaring work done; run `npm run test:e2e` when UI behavior changes. Report real results, including skipped tests and why.
- Database-gated tests that skip are not a pass. Say so plainly.
- Keep each change minimal; no unrelated refactoring or file moves.
- Any code that writes `court_assignments` must take the current-tournament row lock (see `src/tournament/court-assignments.ts`).
- Do not commit scratch files (diffs, logs, notes).
- Update docs in the same change when a decision or completion record changes: `docs/05-open-questions.md` for decisions, `docs/10-sprint-plan.md` for completion records, `docs/next-work-package.md` for the handoff.

## Reporting
- At the end of a package, give: PR link, test results, manual checks I should do, and the numbered open questions with the default you chose for each.
- When a requirement, design doc, and code disagree on a business rule, treat it as a blocker and ask. Log smaller disagreements as open questions; never choose silently.
