# Deployment runbook

Status: hosting decided 2026-12-31 (D-37); production is not deployed yet. This repository is public: never write the real hostname, connection strings, or secrets into it. `tournament.example.com` stands for the real address.

## Setup at a glance

| Part | Choice |
| --- | --- |
| Hosting | Vercel, deploying `main` automatically after each merge |
| Database | Neon, `main` branch for production; the development branch is only for tests |
| Domain | A subdomain of the existing Cloudflare-managed domain; HTTPS certificate from Vercel |
| Sign-in | A GitHub OAuth App used only for production |

## First deployment

Do the steps in this order. The database must be migrated before the app is opened.

1. **Check the database.** In the Neon console, open the `main` branch and confirm that it holds no data you want to keep. Note its region.
2. **Migrate it.** Run the first line on its own in a local shell and paste the direct (not pooled) connection string of the `main` branch. It is not shown and does not enter the shell history. Then run the other two.

   ```bash
   read -rs DATABASE_URL && export DATABASE_URL
   npm run db:migrate
   unset DATABASE_URL
   ```

   Running it a second time must succeed without changes.
3. **Create the Vercel project** from the GitHub repository with the default Next.js settings. Under Functions, choose the region closest to the Neon region.
4. **Create a GitHub OAuth App** for production. Homepage: `https://tournament.example.com`. Callback: `https://tournament.example.com/api/auth/callback/github`.
5. **Add the environment variables** in Vercel for the **Production** environment only and mark them as sensitive:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Pooled connection string of the Neon `main` branch |
   | `AUTH_SECRET` | New value from `openssl rand -base64 32`; never reuse the local one |
   | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | From the production OAuth App |
   | `ORGANIZER_GITHUB_LOGINS` | Comma-separated GitHub usernames of the organizers |

   Preview deployments then have no database and no sign-in, so they can never change production data.
6. **Connect the domain.** Add the subdomain in Vercel, then create the DNS record that Vercel shows in Cloudflare with the proxy off ("DNS only"). Wait until Vercel reports a valid certificate.
7. **Redeploy** so that the variables take effect, and run the checks below.

## Checks after the first deployment

- [ ] `http://` redirects to `https://`, and the certificate is valid.
- [ ] The public pages open without login, in a private browser window.
- [ ] An allowlisted GitHub account reaches `/organizer`; any other account is refused.
- [ ] A team added on `/organizer` is still there after a reload and after a redeploy.
- [ ] With 12 teams in two groups, `npm run test:performance -- https://tournament.example.com` passes. It only reads public pages.
- [ ] Saving a result takes less than 2 seconds on a phone.
- [ ] Afterwards, Reset everything removes the test data.

## Performance check

NFR-03 is tested under the conditions of D-37: Chromium at 390px, a processor slowed down four times, 1.6 Mbit/s with 150 ms latency, 12 teams, and 50 spectators refreshing at once. The script opens each public page three times and compares the median with the 3-second target. It takes about a minute and fails without 12-team data. Neon may pause an idle database, so the first request after a break can be slower; open a public page shortly before the event starts.

## Test site

A second Vercel project lets other people try the app with the test helper buttons (D-39). It shares no database or secrets with production.

1. In Neon, create a branch `staging` from `main`. It copies the tables and any data in `main`. Do not use the development branch: the automated tests need it.
2. Import the same repository into Vercel again under another name and deploy it once to get its address.
3. Create another GitHub OAuth App with that address.
4. Add the five variables from "First deployment" for **Production** in the test project, with its own values: the pooled string of `staging`, a new `AUTH_SECRET`, the new OAuth App, and the testers' GitHub usernames.
5. Add `NEXT_PUBLIC_TEST_HELPERS` with the value `true`, not marked as sensitive. **Never add it to the production project.**
6. Redeploy. The setting is read during the build, so every change to it needs a new deployment.
7. Sign in on the test site and add a team. Check that it does **not** appear on the production site, then share the address.

All testers share one tournament and can overwrite or reset each other's data. Like production, the test site deploys `main` after each merge; a new migration must also be run against `staging`.

## Updates and problems

- **Update:** merge to `main`. If a merge contains a new migration, run step 2 before merging.
- **Broken release:** choose the previous deployment in Vercel and select Instant Rollback. This does not undo database changes.
- **Leaked secret:** replace it at its source (Neon, GitHub, or a new `AUTH_SECRET`), update Vercel, and redeploy. A new `AUTH_SECRET` signs out every organizer.
- **During the tournament:** do not merge or migrate.
- The app has no backup or undo. A reset deletes data for good (NFR-06).
