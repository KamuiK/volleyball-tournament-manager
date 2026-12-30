---
name: wp
description: Carry out one work package of the Volleyball Tournament Manager from plan to open pull request. Use when the user asks to work on, implement, start, or continue a specific work package, for example "/wp 07" or "work on WP-07". Do not use for questions about a work package.
argument-hint: <work-package number, optionally with a step>
---

# Work package run

Requested: $ARGUMENTS

Naming the package approves all of it: plan, edits, commits, push to its `wp-*` branch, and the pull request. It does not approve merging, or starting any other package. If no package was named, ask which one.

## 1. Prepare

1. Read `docs/next-work-package.md`, the package's entries in `docs/10-sprint-plan.md`, the requirements it covers in `docs/03-functional-requirements.md`, and the related decisions in `docs/05-open-questions.md`. For UI work also read `docs/12-ui-design-spec.md` and `docs/11-ui-ux-design-foundation.md`.
2. Run `git status`, `git branch -a`, `git fetch`, and `gh pr list`. If there are uncommitted changes you did not make, stop and ask. If the package's branch or PR already exists, continue on it.
3. Check that every dependency of the package is merged to `main`. If one is not, that is a blocker.
4. Otherwise create `wp-XX-short-name` from an up-to-date `origin/main`.

## 2. Plan

Post a short plan: what will be delivered, main files, tests, risks. Do not wait for approval.

Look for blockers across the whole package now, so they can be asked together. If there are any, ask them all at once with a recommendation for each. Continue with any part that does not depend on the answers.

**Blocker: ask immediately**

- Schema or migration change, or new dependency.
- Change to a safety guard, authorization, or CI credentials.
- Deleting data that the test fixtures did not create.
- Requirements, decisions, design spec, or code contradict each other on a business rule.
- A wrong guess would be expensive to undo, or would change approved scope.

**Not a blocker: choose the simplest option that fits the docs, log it, continue**

- UI details, wording, or naming that the docs leave open.
- Component, file, and test structure.
- Edge cases that are cheap to change later.

Log each one as: question, default chosen, alternative, where it is in the code.

## 3. Implement

- Work in small steps, each with its tests and a conventional commit.
- Stay inside the package. Report unrelated problems instead of fixing them.
- A new blocker found here is asked immediately, together with any others known by then.

## 4. Verify

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. If UI behavior changed, also run `npm run test:e2e`; if the development database variables are not set, run `npm run test:e2e:ci` instead.

Fix failures. Never weaken or skip a test to get a pass. Tests that skip because the database variables are missing are **not verified**, and must be reported that way.

## 5. Review

Start the `wp-reviewer` agent once. Give it the package ID, the base (`origin/main`), and the logged defaults. Do not give it your reasoning or your own view of the quality.

Check each finding against the code. Fix the real ones, rerun the checks, and note why any other was rejected. If the fixes were substantial, run the reviewer once more, then stop.

## 6. Deliver

1. Update the docs in the same branch: completion record and tracker in `docs/10-sprint-plan.md`, and `docs/next-work-package.md` for the next package. Say "implemented, PR open", not "complete", until it is merged.
2. Check the diff for secrets and scratch files. The repository and its pull requests are public.
3. Push the branch and open a PR to `main` with: summary, test results including skips, manual checks, open questions with defaults.
4. Wait for CI and fix failures caused by the change.

Report to the user:

- PR link and what now works.
- Test results, with anything not verified stated plainly.
- Manual checks to do.
- Open questions, numbered, each with the default chosen and the alternative, so they can be answered in one reply.

## 7. After the answers

Apply the answers on the same branch, record them as decisions in `docs/05-open-questions.md`, rerun the checks, and push. The user merges.
