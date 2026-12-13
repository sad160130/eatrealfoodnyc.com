# Newsletter bot guard, 13 December 2026

This change does not send email, does not edit existing subscriber rows, and does not switch the list to single opt-in.

## Turnstile

`NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are not in the repo. As of 13 December 2026 they were also absent from the Vercel project. This pull request does not create them.

Until both are set, Turnstile is off. Signups still pass the honeypot, the strict email check, the timing rule, and the rate limit. One line is logged per server process: `newsletter_turnstile_disabled`. If only one of the two names is set, Turnstile stays off and the log event is `newsletter_turnstile_misconfigured` with the missing name, never the value.

Snket or EA creates a Turnstile widget in Cloudflare for `www.eatrealfoodnyc.com` and `eatrealfoodnyc.com`, then adds both variables to Production and Preview. A redeploy turns enforcement on. No further code change is required. Optional `TURNSTILE_EXPECTED_HOSTNAME` defaults to `www.eatrealfoodnyc.com`.

## Migration

The SQL is in `docs/newsletter-migration-2026-12-13.sql` and in `prisma/migrations/20261213180000_newsletter_subscriber_timestamps/migration.sql`.

Vercel does not run migrations. Applying the SQL changes the production table and needs approval. It adds `unsubscribed_at` and `confirmed_at`, both nullable. It does not update existing rows.

Until the columns exist, reads and writes catch Prisma `P2022`, log `newsletter_columns_missing`, and use the previous `confirmed` flag. Unsubscribe falls back to `confirmed = false`, and deletes the row only if that fallback update also fails. A failure that is not a missing column does not delete the row.

Past unsubscribes were stored as `confirmed = false` and cannot be told apart from addresses that never confirmed. They stay as they are. New unsubscribes set `unsubscribed_at` and leave `confirmed` unchanged. The weekly send uses `confirmed = true` and `unsubscribed_at` null. Reconfirm skips rows with `unsubscribed_at` set.

## Confirm

`/newsletter/confirm` still has `index: false`. A GET verifies the token and reads the row. It does not write. The visitor presses "Confirm my email", which posts the same token. Links already in inboxes keep the same URL.

## Sample issue

The preview is server rendered from the latest archive issue. It shows on `/newsletter`, `/newsletter/issues`, issue pages, and the homepage form. The homepage is the only caller that passes `trustLine` and no `sourcePath`. The request path is not read in the wrapper, because `headers()` would make every page that renders the form dynamic.

The preview is not shown in the dark footer, in compact guide forms, or on restaurant, hub, or diet pages. If the issue cannot be loaded, the form renders alone. Counts come from that issue. The latest issue data is cached for one hour.

## Send pacing

Reconfirm waits at least 250 ms between Resend calls, retries a non-quota 429 once after 1 second, and stops early so the run stays inside the 60 second cron limit. The same gap applies when a weekly batch falls back to one request per recipient. The cron schedule is unchanged.
