# Weekly publish

The last batch is **22 December 2026: 150 Grade A restaurants** (rollback `data/published-batch-2026-12-22.json`). The previous batch committed on main was 15 November 2026: 400 restaurants (PR #24, commit `0e6efb8`, rollback `data/published-batch-2026-11-15-1.json`). An earlier batch on 6 October 2026 published 100 restaurants. October 6 is not the last batch. The site must not claim a new batch went out unless this process actually ran.

`publish-batch.ts` and `classify-publish-tiers.ts` are dry runs unless `--apply` is passed, and the tier script refuses `--apply`. Do not pass `--apply` until a Tuesday batch is approved. The 22 December 2026 pilot used the live Tier A1 Grade A list, not `publish-batch.ts --apply`.

Deploys happen only by pushing `main`. Vercel builds that branch. Do not run `vercel --prod`. Do not deploy on Fridays.

## Cadence approved 8 December 2026

Publish on Tuesday. Each next batch runs only if the previous batch is about 70% indexed. Checks are at days 7, 14, 21, and 28. If a check is under that line, do not start the next batch.

| Date | Size |
| --- | --- |
| Tue 22 Dec 2026 | 150 pilot |
| Tue 29 Dec 2026 | 250 |
| Tue 5 Jan 2027 | 300 |
| Tue 12 Jan 2027 | 400 |
| Tue 19 Jan 2027 | 400 |
| Tue 26 Jan 2027 | up to 500 |

Grade C and Grade Pending (city codes Z, P, and N, plus a blank letter) may be included. Order by data quality: Grade A with a recent inspection and coordinates, then Grade B, then Grade C, then Grade Pending. Tiers are in `data/tiers-2026-12-08.json`. Stale inspections stay out. An inspection is stale when the parsed date is before 2025-06-08 (18 months before 8 December 2026) or the date cannot be parsed. Multi-location names stay out, including a second location of a name that has no published sibling yet.

Do not noindex, unpublish, or redirect a live URL unless Snket Desai has approved that exact URL. A proposal lists the URLs. It does not change them.

`publish-batch.ts` is the quality gate for these batches. `weekly-publish.ts` and `list-next-publish-batch.ts` are the older priority-rank path. They are not the gate for this cadence.

### Per-batch sitemap

`data/sitemap-batches.json` lists one child sitemap per batch, for example `/sitemap-batch-2026-12-22.xml`. `lastmod` on each URL is the publish date, or the date the inspection data or the visible body actually changed. The generator does not use the build clock. An empty batch is not linked from `robots.txt` and its route returns 404. The 22 December 2026 batch lists 150 restaurant URLs with lastmod `2026-12-22`. Do not add a slug until `is_published` is already true.

## 1. Clean tree

```bash
git status
git pull origin main
```

Stop if the working tree has unrelated changes.

## 2. See the next batch

```bash
npx tsx src/scripts/list-next-publish-batch.ts
```

The script and `weekly-publish.ts` share `src/lib/next-publish-batch.ts`. A row is eligible only when `isDirectoryEligible()` in `src/config/publishable-types.ts` says so: Google Maps type is on the food-service allowlist (or clearly a restaurant, steakhouse, or similar), the name is not a catering-only business, a known national chain, or a non-food business (cinema, tour company), and it is not on the nutrition-club / out-of-NYC name block list.

## 3. Add internal links, then publish

Before flipping `is_published`, add a few contextual links from the neighbourhood hub, borough hub, and relevant diet hubs. Anchor text should name the destination.

Then:

```bash
npx tsx src/scripts/weekly-publish.ts
git commit --allow-empty -m "publish: batch YYYY-MM-DD"
git push origin main
```

`weekly-publish.ts` sets `is_published` on the same rows the list script printed. That bumps `updated_at`. The homepage "Last publish" label reads the newest `updated_at` among published rows.

After the deploy, submit the sitemap in Google Search Console.

## 4. Unpublish rows that should not be live

Catering businesses, cinemas, tour companies, grocery stores, and known chains that were published before the filter existed stay live until this script runs.

```bash
npx tsx src/scripts/unpublish-ineligible.ts
npx tsx src/scripts/unpublish-ineligible.ts --apply
```

The first command only prints a report. `--apply` sets `is_published` to false. Read the report before applying. A chain pattern can match an independent business that shares the name; edit `CHAIN_BLOCK_PATTERNS` and rerun the dry-run if a row should stay.

Unpublished restaurant URLs call `notFound()` (HTTP 404). The sitemap queries `is_published: true`, so the next deploy drops them. No extra sitemap edit is required.

## 5. Refresh inspection grades

Inspection dates in the database are `M/D/YYYY` strings. Ordering that column is not chronological (`9/30/2026` sorts ahead of `11/10/2026`). The newest parsed date is what hub pages call "Newest inspection date on file."

Production runs `GET /api/cron/refresh-dohmh` every day at 12:00 UTC (`0 12 * * *`), before the Thursday newsletter at 14:00 UTC. Each schedule runs once a day, which is the Hobby cron limit and is also valid on Pro. A catch-up `GET /api/cron/refresh-dohmh?catchup=1` runs at 16:00 UTC (`0 16 * * *`). If a successful non-dry refresh is already recorded for that UTC date, the catch-up logs `dohmh_refresh_skip` and does not call NYC Open Data. The record is the Vercel Runtime Cache. A cache miss runs the refresh again; the grade writes change zero rows when the values already match. Each SODA page retries HTTP 429 and 5xx, and a thrown fetch or timeout, up to four attempts. The route reads NYC Open Data dataset 43nn-pn8j for rows whose `inspection_date` is in the last 14 days. `record_date` is part of the same filter, and `inspection_date` is floored at that day: the city restamps `record_date` on historical rows, so an unbounded `record_date` check would download the whole graded file. It then updates grade, score, and inspection date on address-matched restaurants already in the table. It does not insert restaurants. A second run with the same city data writes nothing. `?dry=1` returns the plan and does not write. The route requires `Authorization: Bearer ${CRON_SECRET}`. `DOHMH_APP_TOKEN` is optional. The cron will not replace a newer stored inspection with an older row from its 14-day window.

The manual script below is the full lookback. It trusts the fetched latest grade even when that calendar day is older than the stored date:

```bash
npx tsx src/scripts/refresh-dohmh-inspections.ts
npx tsx src/scripts/refresh-dohmh-inspections.ts --since=2024-01-01
npx tsx src/scripts/refresh-dohmh-inspections.ts --apply
```

Dry-run fetches the NYC DOHMH open dataset and prints match counts plus a sample of grade changes. `--apply` updates `inspection_grade`, `inspection_score`, and `inspection_date` on matched rows. It does not insert restaurants and does not change `is_published`. Set `DOHMH_APP_TOKEN` in the environment if the open-data API rate-limits you. Do not run `--apply` until the dry-run sample looks right.

```bash
npx tsx src/scripts/check-data-freshness.ts
```

## 6. Experience form

`POST /api/submit-experience` writes to `user_submissions`. If that table is missing, the route returns 503 instead of a stack trace.

```bash
npx tsx src/scripts/create-user-submissions-table.ts
npx tsx src/scripts/create-user-submissions-table.ts --apply
```

The same DDL is in `prisma/migrations/20261115180000_user_submissions`. Prefer the script if `prisma migrate` cannot reach the direct Supabase host over IPv6. The script tries the direct URL, then the pooler on port 5432.

## 7. Research snapshots

`/data/nyc-restaurant-health-grade-report` and `/data/best-rated-restaurants` render committed JSON. Their pages label that JSON with `generatedAt` and show live published / Grade A counts beside it. Regenerate the JSON only when you intend to publish a new snapshot:

```bash
npx tsx src/scripts/pull-health-grade-report.ts
npx tsx src/scripts/pull-best-rated-restaurants.ts
```

Those scripts read the database and write `src/data/*.json`. Commit the JSON with the snapshot.
