# Repository conventions

## Project

Volleyball Tournament Manager is a mobile-first web application for managing one current mixed volleyball tournament. The approved MVP covers teams, groups, courts, match assignments, results, standings, knockout progression, and public read-only views.

## Working rules

- Implement only explicitly approved work packages.
- Keep changes small and focused; do not perform unrelated refactoring.
- Use conventional commit messages.
- Use TypeScript strict mode.
- Keep public pages read-only and accessible without authentication.
- Reuse WP-03's server-side organizer authorization in protected operations; enforce validation, assignment conflicts, stage locks, and progression rules on the server in their respective work packages.
- Keep match identity independent of court, display order, and future start times.
- Design data and interfaces so historical tournaments, German localization, and an optional public timetable can be added later.
- Never commit secrets, credentials, private configuration, real tournament data, or production logs.
- The repository is public; treat all committed content as public.

## UI work

- Before any UI change, read `docs/12-ui-design-spec.md` and `docs/11-ui-ux-design-foundation.md`.
- `docs/12-ui-design-spec.md` governs visual values (tokens, sizes, radii, components, screen layouts) wherever it differs from `docs/11-ui-ux-design-foundation.md` or the target sizes in NFR-02. Business rules are never changed by the design.
- Treat the Figma Make branch and its generated code as a visual reference only. Do not copy its mock data, behavior, or structure.
- If the design conflicts with a functional requirement, stop and report the conflict.

## Quality gates

Before finishing a change:

1. Run `npm run lint`.
2. Run `npm run typecheck`.
3. Run `npm test`.
4. Run `npm run build`.
5. Run `npm run test:e2e` when UI behavior changes.
6. Summarize changed files and manual verification steps.

The authenticated E2E suite is local-only: it needs a fixture on the confirmed development Neon branch and refuses to start otherwise. GitHub Actions runs `npm run test:e2e:ci`, which covers only database-free tests. Never give CI database credentials or weaken the development-target guard.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run test:e2e:ci
npm run format
```

## Testing

- Use Vitest for business logic and component-level smoke tests.
- Use Playwright for user-visible E2E smoke tests.
- Add tests for scoring, ranking, qualification, locking, authorization, assignment conflicts, and reset behavior as those features are implemented.
- Do not claim WCAG conformance; maintain the practical accessibility baseline instead.

## Current scope

WP-01 repository foundation, WP-02A UI/UX design foundation, WP-02 database schema and migrations, WP-03 organizer authentication and authorization, WP-04 tournament setup (teams, groups, and courts), and WP-05 group pairings and stable round-robin order (generated when the group stage starts, shown on an organizer-only page) are complete. WP-06 (court assignment and public upcoming games) is next and is planning only until its plan is approved. Scoring, standings, knockout progression, public updating, and resets remain in their later approval-gated work packages.
