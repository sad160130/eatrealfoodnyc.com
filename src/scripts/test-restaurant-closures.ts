import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fitTitle, DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import {
  CLOSED_ACTION,
  CLOSURES_HUB_PATH,
  RECLOSED_ACTION,
  REOPENED_ACTION,
  aggregateClosureRows,
  applyListingLinks,
  buildClosuresReport,
  closureMonthIsServed,
  closureMonthPath,
  closurePagePaths,
  closuresAnswer,
  closuresCsv,
  eventsInWindow,
  leadMonth,
  matchPublishedListing,
  monthAnswer,
  monthNeedsSoFar,
  parseClosureMonthSlug,
  recentClosureWindow,
  wordCount,
  type ClosureSourceRow,
  type ListingRef,
} from "../lib/restaurant-closures"

const NOW = new Date("2026-12-01T15:00:00.000Z")

function row(partial: Partial<ClosureSourceRow> & Pick<ClosureSourceRow, "camis" | "inspectionDate" | "action">): ClosureSourceRow {
  return { boro: "Manhattan", dba: partial.camis, ...partial }
}

const rows: ClosureSourceRow[] = [
  row({ camis: "1", inspectionDate: "2024-12-01T00:00:00.000", action: CLOSED_ACTION, dba: "OLD PLACE" }),
  row({ camis: "2", inspectionDate: "2026-11-12T00:00:00.000", action: CLOSED_ACTION, dba: "SAME DAY", boro: "Queens" }),
  row({ camis: "2", inspectionDate: "2026-11-12T00:00:00.000", action: RECLOSED_ACTION, dba: "SAME DAY", boro: "Queens" }),
  row({ camis: "2", inspectionDate: "2026-11-18T00:00:00.000", action: REOPENED_ACTION, dba: "SAME DAY", boro: "Queens" }),
  row({ camis: "3", inspectionDate: "2026-11-02T00:00:00.000", action: CLOSED_ACTION, dba: "FIRST", boro: "Brooklyn" }),
  row({ camis: "3", inspectionDate: "2026-11-10T00:00:00.000", action: REOPENED_ACTION, dba: "FIRST", boro: "Brooklyn" }),
  row({ camis: "3", inspectionDate: "2026-11-21T00:00:00.000", action: CLOSED_ACTION, dba: "FIRST", boro: "Brooklyn" }),
  row({ camis: "4", inspectionDate: "2026-11-24T00:00:00.000", action: CLOSED_ACTION, dba: "EMPIRE WOK", boro: "Bronx", building: "1230", street: "CASTLE HILL AVENUE", zipcode: "10462" }),
  row({ camis: "5", inspectionDate: "2026-11-24T00:00:00.000", action: CLOSED_ACTION, dba: "ACME, \"EAST\"", boro: "Manhattan" }),
]

const report = buildClosuresReport(rows, {
  recordDate: "2026-11-30T06:00:15.000",
  inspectionMax: "2026-11-28T00:00:00.000",
})

assert.equal(report.recordDateLabel, "November 30, 2026")
assert.equal(report.inspectionMaxLabel, "November 28, 2026")
assert.equal(report.before2025Events, 1)
assert.equal(report.before2025Restaurants, 1)
assert.equal(report.events.some((event) => event.camis === "1"), false)
assert.equal(report.latestMonth, "2026-11")

const november = report.months.find((month) => month.month === "2026-11")
assert.ok(november)
assert.equal(november.events, 6)
assert.equal(november.restaurants, 4)
assert.equal(november.reopenings, 2)
assert.equal(november.byBorough.find((row) => row.name === "Staten Island")?.events, 0)

const sameDay = report.events.filter((event) => event.camis === "2")
assert.equal(sameDay.length, 2)
assert.equal(sameDay.every((event) => event.reopened && event.reopenedDate === "2026-11-18"), true)

const first = report.events.find((event) => event.camis === "3" && event.closureDate === "2026-11-02")
const second = report.events.find((event) => event.camis === "3" && event.closureDate === "2026-11-21")
assert.equal(first?.reopenedDate, "2026-11-10")
assert.equal(second?.reopened, false)

const window = recentClosureWindow(report.recordDay)
assert.deepEqual(window, { start: "2026-11-24", end: "2026-11-30" })
const recent = eventsInWindow(report.events, window.start, window.end)
assert.deepEqual(recent.map((event) => event.camis), ["5", "4"])

assert.equal(leadMonth(report, NOW), "2026-11")
assert.equal(monthNeedsSoFar("2026-11", report.inspectionMaxDay, NOW), true)
assert.equal(monthNeedsSoFar("2026-12", report.inspectionMaxDay, NOW), true)
assert.equal(monthNeedsSoFar("2026-10", "2026-11-28", NOW), false)

const answer = monthAnswer(report, "2026-11", NOW)
assert.ok(wordCount(answer) <= 40, answer)
assert.ok(answer.length <= DESCRIPTION_MAX, String(answer.length))
assert.match(answer, /6 closure events so far/)
assert.match(answer, /43nn-pn8j/)
assert.match(answer, /November 30, 2026/)
assert.equal(closuresAnswer({ month: "2026-09", events: 10000, soFar: true, recordDateLabel: "September 30, 2026" }).split(" ").length <= 40, true)

const december = monthAnswer(report, "2026-12", NOW)
assert.match(december, /December 2026 has 0 closure events so far/)
assert.ok(wordCount(december) <= 40)

assert.equal(parseClosureMonthSlug("nyc-restaurant-closures-2026-12"), "2026-12")
assert.equal(parseClosureMonthSlug("nyc-restaurant-closures-2026-13"), null)
assert.equal(parseClosureMonthSlug("nyc-restaurant-closures"), null)
assert.equal(closureMonthIsServed("2026-11", NOW), true)
assert.equal(closureMonthIsServed("2026-12", NOW), true)
assert.equal(closureMonthIsServed("2027-01", NOW), false)
assert.equal(closureMonthIsServed("2024-12", NOW), false)
assert.equal(closureMonthPath("2026-11"), "/data/nyc-restaurant-closures-2026-11")
assert.deepEqual(closurePagePaths(true), [])
assert.ok(closurePagePaths(false).includes(CLOSURES_HUB_PATH))

for (const label of ["November 2026", "September 2026", "December 2026"]) {
  const title = fitTitle([`NYC restaurant closures, ${label}`], { allowBrand: true })
  assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
}
const hubTitle = fitTitle(["NYC restaurant closures"], { allowBrand: true })
assert.ok(hubTitle.length <= TITLE_MAX, hubTitle)

const listings: ListingRef[] = [
  { slug: "empire-wok", name: "Empire Wok", borough: "Bronx", address: "1230 Castle Hill Avenue, Bronx, NY 10462", inspectionCamis: null },
  { slug: "host-a", name: "Host A", borough: "Manhattan", address: "1 Main St, New York, NY 10001", inspectionCamis: "9" },
  { slug: "host-b", name: "Host B", borough: "Manhattan", address: "1 Main St, New York, NY 10001", inspectionCamis: "9" },
]
const empire = report.events.find((event) => event.camis === "4")
assert.ok(empire)
assert.equal(matchPublishedListing(empire, listings)?.slug, "empire-wok")
const shared = matchPublishedListing(
  { camis: "9", dba: "HOST B", borough: "Manhattan", building: "1", street: "MAIN STREET", zip: "10001" },
  listings
)
assert.equal(shared?.slug, "host-b")
const linked = applyListingLinks(report, listings)
assert.equal(linked.events.find((event) => event.camis === "4")?.listingPath, "/restaurants/empire-wok")

const csv = closuresCsv(linked)
assert.match(csv, /record_date,inspection_max,camis,dba/)
assert.match(csv, /2026-11-30,2026-11-28,4,EMPIRE WOK/)
assert.match(csv, /"ACME, ""EAST"""/)
assert.match(csv, /\/restaurants\/empire-wok/)
assert.doesNotMatch(csv, /OLD PLACE/)

for (const file of [
  "src/app/data/nyc-restaurant-closures/page.tsx",
  "src/app/data/[slug]/page.tsx",
  "src/app/data/nyc-restaurant-closures.csv/route.ts",
]) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.match(source, /export const revalidate = 86400/, `${file} revalidate must be a literal`)
}

console.log("restaurant closures tests passed")
