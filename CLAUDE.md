@AGENTS.md

# Claude Code workflow

## Session start
- Read `docs/next-work-package.md` first. It is the handoff and does not authorize implementation.
- Run `git status`, `git branch --show-current`, and `git fetch`; report any difference from the handoff before planning.

## Approval gates
- For each work package or step: present a plan (understanding, files to change, tests, risks) and wait for my explicit approval before editing files. Use plan mode.
- Ask first for any schema or migration change, new dependency, or change to a safety guard.
- Do not commit, push, open a PR, or merge without my explicit approval for that action.
- Work on a feature branch named `wp-XX-short-name`, never directly on `main`. Open a PR when I approve.
- Do not start a work package or step I have not approved, even if the handoff names it as next.

## Database and secrets
- The repository is public. Never print, log, or commit secrets, connection strings, or tokens.
- Do not read `.env*` files or paste their contents. If a command needs the development database, tell me which variables it needs and I will provide them in the shell.
- Run database checks only against the confirmed development Neon branch, only through the existing guard in `tests/support/development-neon-target.mjs`. Never weaken that guard and never use production data.
- Delete development data only with my explicit approval for that specific delete.

## Implementation habits
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before declaring a step done; run `npm run test:e2e` when UI behavior changes. Report real results, including skipped tests and why.
- Database-gated tests that skip are not a pass. Say so plainly.
- Keep each change minimal; no unrelated refactoring or file moves.
- Any code that writes `court_assignments` must take the current-tournament row lock (see `src/tournament/court-assignments.ts`).
- Do not commit scratch files (diffs, logs, notes).
- Update docs in the same change when a decision or completion record changes: `docs/05-open-questions.md` for decisions, `docs/10-sprint-plan.md` for completion records, `docs/next-work-package.md` for the handoff.

## Reporting
- After each step, give: changed files, test results, manual checks I should do, and a suggested commit message.
- When a requirement, design doc, and code disagree, stop and report instead of choosing silently.
