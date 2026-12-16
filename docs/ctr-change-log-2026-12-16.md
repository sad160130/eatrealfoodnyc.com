# CTR change log, 16 December 2026

CAMIS pins for four listings. Each row already stores a letter, score, and date, and `inspection_camis` is null. The daily refresh matches a DBA by normalized name, and these listing names are shorter than the city DBA, so that match never hits. A pin is the write key. Grade, score, and date still come from the fetched city rows.

Titles, meta descriptions, noindex, canonical, and robots are unchanged. Astro stays pinned to CAMIS 40373113. The five slugs in `docs/ctr-change-log-2026-12-13.md` are unchanged. `/restaurants/boon-dee-moo-ka-ta-thai-bbq` and `/restaurants/annapurna-bhavan` are unchanged.

Change date: merge date. Read Search Console on 30 December 2026, using the same page filter.

Baseline window: 17 November 2026 through 14 December 2026 (Google Search Console, property `sc-domain:eatrealfoodnyc.com`). Clicks were 0 on each page. Impressions and position are the page totals in that window.

| Slug | Impressions | Position | CAMIS | Match | Latest graded city row |
| --- | --- | --- | --- | --- | --- |
| coppelia | 389 | 11.9 | 41577301 | Phone 2128585001. DBA COPPELIA CUBAN LUNCHEONETTE, 207 West 14 Street, 10011. Listing: Coppelia, 207 W 14th St, Greenwich Village. | 2025-04-08, score 12, grade A |
| cross-bay-deli-grill | 146 | 10.1 | 50035115 | Phone 7188488887. DBA CROSSBAY DELI & GRILL, 105-10 Crossbay Boulevard, 11417. Listing: Cross Bay Deli & Grill, 105-10 Cross Bay Blvd, Ozone Park. | 2025-10-30, score 12, grade A |
| broad-nosh-bagels-deli-catering-42nd-street | 118 | 12.6 | 50153941 | Phone 9174090403. DBA BROAD NOSH BAGELS, 587 9 Avenue, 10036. Listing: Broad Nosh Bagels Deli & Catering 42nd Street, 587 9th Ave, Hell's Kitchen. Other Broad Nosh permits use different phones and addresses. | 2025-11-20, score 10, grade A |
| crab-house-nyc | 113 | 16.1 | 50100184 | Phone 2129330264. DBA CRAB HOUSE, 135 East 55 Street, 10022. Listing: Crab House NYC, 135 E 55th St, Midtown East. Other Crab House permits use different phones and addresses. | 2025-07-15, score 13, grade A |

None were skipped. Each phone returned one CAMIS, and that CAMIS is the address on the listing.

The stored letter, score, and date on each row already match that latest graded city row. The next daily refresh should write the CAMIS and leave the letter, score, and date as they are.

Coppelia also has a later initial inspection on 2026-09-01, score 40, with no letter. That visit does not replace Grade A. The pending-visit fields are written only after a CAMIS is already stored, so they wait for the run after the pin write.
