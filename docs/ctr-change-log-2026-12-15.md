# CTR change log, 15 December 2026

Title and meta for `/restaurants/astro` only. The five slugs in `docs/ctr-change-log-2026-12-13.md` (charcoal-grill-modern-buffet, overthrow-hospitality, akino, tonys-di-napoli, nomad) are unchanged. `/restaurants/boon-dee-moo-ka-ta-thai-bbq` and `/restaurants/annapurna-bhavan` are unchanged. No noindex, unpublish, redirect, canonical, or robots change.

Change date: merge date (placeholder). Read Search Console on 29 December 2026, using the same page filter.

Baseline window: 17 November 2026 through 14 December 2026 (Google Search Console, property `sc-domain:eatrealfoodnyc.com`). These are the queries for this page in that window. Clicks, impressions, and position are the query rows, not a summed page total.

| Query | Clicks | Impressions | Position |
| --- | --- | --- | --- |
| astro diner new york | 0 | 64 | 10.0 |
| astro diner nyc | 0 | 32 | 9.3 |
| astro diner | 0 | 15 | 9.4 |

The listing name is Astro. The title keyword is the query "Astro Diner New York". On 15 December 2026 the inspection grade, date, score, and CAMIS are null, so the title does not name a letter. The daily refresh can later store a letter and date from NYC Open Data. The title function adds `Grade {letter}, {Mon YYYY}` only when those stored fields exist. It does not hard-code a grade, score, or date.

## Row

| URL | Old title | New title while grade is null | Old meta | New meta while grade is null |
| --- | --- | --- | --- | --- |
| /restaurants/astro | Astro Reviews & Health Grade (Midtown East) | Astro Diner New York | Astro in Midtown East: NYC health inspection review. No inspection date or score is on file. See violations, grade history and nearby Grade A spots. | Astro Diner New York in Midtown East, Manhattan. No NYC DOHMH grade is matched on this listing. |

Once a letter and date are stored, the same function returns `Astro Diner New York | Grade {letter}, {Mon YYYY}`. The verified city record for CAMIS 40373113 (15 December 2026) is inspection 27 January 2026, score 12, grade A. If the refresh stores those values, the title is `Astro Diner New York | Grade A, Jan 2026` (41 characters) and the meta is `Astro Diner New York in Midtown East, Manhattan. NYC DOHMH Grade A, score 12, inspected Jan 2026.` Both stay within the title and description limits. A different stored letter or date would show that stored letter or date instead.
