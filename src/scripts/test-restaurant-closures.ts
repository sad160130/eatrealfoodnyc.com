import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildLlmsTxt } from "../lib/llms-txt"
import { fitTitle, DESCRIPTION_MAX, TITLE_MAX } from "../lib/seo-titles"
import {
  CLOSED_ACTION,
  BOROUGHS,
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
  CLOSURES_HUB_TITLE,
  closuresHubDescription,
  closuresWeekLead,
  closuresWeekParagraph,
  closureFaqs,
  closureMonthFaqs,
  boroughClosureWindow,
  closuresNinetyDayAnswer,
  closuresNinetyDaySummary,
  boroughEvents,
  boroughMonthRows,
  closureBoroughAnswer,
  closureBoroughCsvPath,
  closureBoroughDescription,
  closureBoroughFaqs,
  closureBoroughFromSlug,
  closureBoroughHeading,
  closureBoroughPath,
  closureBoroughTitle,
  closureSitemapPaths,
  closureSpanDays,
  closuresBoroughCsv,
  medianNumber,
  monthAnswer,
  monthNeedsSoFar,
  neighborhoodFromNta,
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

const novemberFaqs = closureMonthFaqs(report, "2026-11", NOW)
assert.equal(novemberFaqs.length, 3)
assert.equal(novemberFaqs[0].question, "How many NYC restaurants closed in November 2026?")
assert.match(novemberFaqs[0].answer, /6 closure events so far/)
assert.match(novemberFaqs[0].answer, /unique restaurants/)
assert.equal(novemberFaqs[1].question, "Which borough had the most restaurant closures in November 2026?")
assert.match(novemberFaqs[1].answer, /Brooklyn and Queens are tied/)
assert.doesNotMatch(novemberFaqs[1].answer, /no borough leads/)
assert.equal(novemberFaqs[2].question, "How many restaurants reopened in November 2026?")
assert.match(novemberFaqs[2].answer, /reopening/)
const decemberFaqs = closureMonthFaqs(report, "2026-12", NOW)
assert.match(decemberFaqs[0].answer, /0 closure events so far/)
assert.match(decemberFaqs[1].answer, /no borough leads/)
assert.match(decemberFaqs[2].answer, /0 reopening events/)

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
assert.equal(CLOSURES_HUB_TITLE, "NYC Restaurants Closed by the Health Department This Week")
assert.ok(CLOSURES_HUB_TITLE.length <= TITLE_MAX, CLOSURES_HUB_TITLE)
const weekLead = closuresWeekLead(report)
assert.match(weekLead, /2 closures Nov 24 to Nov 30/)
assert.doesNotMatch(weekLead, /November 2026 has/)
assert.equal(weekLead.includes("\u2013"), false)
assert.equal(weekLead.includes("\u2014"), false)
const hubDescription = closuresHubDescription(report)
assert.ok(hubDescription.length <= DESCRIPTION_MAX, String(hubDescription.length))
assert.ok(hubDescription.startsWith(weekLead), hubDescription)
assert.equal(hubDescription.includes("\u2013"), false)
assert.equal(hubDescription.includes("\u2014"), false)
for (const month of ["2026-11", "2026-12", "2025-09"]) {
  assert.notEqual(hubDescription, monthAnswer(report, month, NOW))
}
assert.match(closuresWeekParagraph(report), /last 7 days/)
assert.equal(
  closureFaqs(report, NOW)[0]?.question,
  "Which NYC restaurants were closed by the health department this week?"
)
const monthFaq = closureFaqs(report, NOW)[1]
assert.match(monthFaq?.question ?? "", /How many closure events does .+ have\?/)
assert.match(monthFaq?.answer ?? "", /closure events at /)
assert.match(monthFaq?.answer ?? "", /Separately, the file shows /)
assert.match(monthFaq?.answer ?? "", /reopening events/)
assert.equal((monthFaq?.answer ?? "").includes("restaurants and "), false)
assert.equal((monthFaq?.answer ?? "").includes("\u2013"), false)
assert.equal((monthFaq?.answer ?? "").includes("\u2014"), false)
const emptyWeek = buildClosuresReport(
  [row({ camis: "8", inspectionDate: "2026-11-24T00:00:00.000", action: CLOSED_ACTION, dba: "LATEST" })],
  { recordDate: "2026-12-01T06:00:00.000", inspectionMax: "2026-11-24T00:00:00.000" }
)
assert.equal(closuresWeekLead(emptyWeek), "0 closures Nov 25 to Dec 1; latest Nov 24")
const ninety = closuresNinetyDaySummary(report)
assert.deepEqual({ start: ninety.start, end: ninety.end }, boroughClosureWindow(report.recordDay))
assert.equal(ninety.events, eventsInWindow(report.events, ninety.start, ninety.end).length)
assert.equal(
  ninety.byBorough.reduce((sum, row) => sum + row.events, 0),
  ninety.events,
)
assert.match(closuresNinetyDayAnswer(report), /last 90 days/)
assert.match(closuresNinetyDayAnswer(report), /43nn-pn8j/)
assert.equal(closuresNinetyDayAnswer(report).includes("\u2013"), false)
assert.equal(closuresNinetyDayAnswer(report).includes("\u2014"), false)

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
  "src/app/data/nyc-restaurant-closures/[borough]/page.tsx",
  "src/app/data/nyc-restaurant-closures/[borough]/csv/route.ts",
  "src/app/data/[slug]/page.tsx",
  "src/app/data/nyc-restaurant-closures.csv/route.ts",
]) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
  assert.match(source, /export const revalidate = 86400/, `${file} revalidate must be a literal`)
}
const closuresHub = readFileSync(new URL("../../src/app/data/nyc-restaurant-closures/page.tsx", import.meta.url), "utf8")
assert.match(closuresHub, /closuresNinetyDayAnswer/)
assert.match(closuresHub, /closuresNinetyDaySummary/)
assert.match(closuresHub, /href="\/nyc\/grade-lookup"/)
assert.match(closuresHub, /OwnerPartnerCtaBar/)
assert.equal(closuresHub.includes("\u2013"), false)
assert.equal(closuresHub.includes("\u2014"), false)

const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8")
assert.match(sitemap, /getClosuresRecordDay/)
assert.match(sitemap, /closureSitemapPaths\(\)\.map\(\(path\) =>/)
assert.match(sitemap, /closureLastMod/)
assert.doesNotMatch(sitemap, /isClosureBoroughPath\(path\) \? closureLastMod : undefined/)
const boroughHub = readFileSync(new URL("../app/nyc/[borough]/healthy-restaurants/page.tsx", import.meta.url), "utf8")
assert.match(boroughHub, /closures in \{spokenBorough\(boroughName\)\}/)
assert.match(boroughHub, /hrefWithQuery\("\/search"/)
assert.match(boroughHub, /hrefWithQuery\("\/map"/)
const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8")
assert.match(home, /href="\/data\/nyc-restaurant-closures"/)
const footer = readFileSync(new URL("../components/footer.tsx", import.meta.url), "utf8")
assert.match(footer, /href: "\/data\/nyc-restaurant-closures"/)
assert.match(boroughHub, /closureBoroughPath\(boroughName\)/)

assert.equal(neighborhoodFromNta("QN29"), "Elmhurst")
assert.equal(neighborhoodFromNta("NOPE"), null)
assert.equal(closureBoroughFromSlug("staten-island"), "Staten Island")
assert.equal(closureBoroughFromSlug("bronx.csv"), null)
assert.equal(closureBoroughPath("Staten Island"), "/data/nyc-restaurant-closures/staten-island")
assert.equal(closureBoroughCsvPath("Bronx"), "/data/nyc-restaurant-closures/bronx.csv")
assert.equal(closureBoroughHeading("Bronx", "2026-12-02"), "Restaurants Closed by the Health Department in the Bronx (December 2026 update)")
assert.equal(closureBoroughHeading("Manhattan", "2026-12-02"), "Restaurants Closed by the Health Department in Manhattan (December 2026 update)")
for (const borough of BOROUGHS) {
  const title = closureBoroughTitle(borough)
  assert.ok(title.length <= TITLE_MAX, `${title.length}: ${title}`)
  assert.match(title, new RegExp(borough === "Bronx" ? "Bronx" : borough))
}
assert.deepEqual(boroughClosureWindow("2026-11-30"), { start: "2026-09-02", end: "2026-11-30" })
assert.deepEqual(closureSpanDays({ closureDate: "2026-09-01", reopenedDate: "2026-09-05" }), 4)
assert.equal(medianNumber([4, 10]), 7)
assert.equal(medianNumber([4]), 4)
assert.equal(medianNumber([]), null)

const boroughRows: ClosureSourceRow[] = [
  row({ camis: "10", inspectionDate: "2026-11-20T00:00:00.000", action: CLOSED_ACTION, dba: "ELM", boro: "Queens" }),
  row({ camis: "10", inspectionDate: "2026-11-20T00:00:00.000", action: CLOSED_ACTION, dba: "ELM", boro: "Queens", nta: "QN29" }),
  row({ camis: "11", inspectionDate: "2026-09-01T00:00:00.000", action: CLOSED_ACTION, dba: "SPAN A", boro: "Manhattan" }),
  row({ camis: "11", inspectionDate: "2026-09-05T00:00:00.000", action: REOPENED_ACTION, dba: "SPAN A", boro: "Manhattan" }),
  row({ camis: "12", inspectionDate: "2026-10-01T00:00:00.000", action: CLOSED_ACTION, dba: "SPAN B", boro: "Manhattan" }),
  row({ camis: "12", inspectionDate: "2026-10-11T00:00:00.000", action: REOPENED_ACTION, dba: "SPAN B", boro: "Manhattan" }),
  row({ camis: "13", inspectionDate: "2026-11-28T00:00:00.000", action: CLOSED_ACTION, dba: "STILL", boro: "Manhattan", building: "9", street: "BROADWAY", zipcode: "10004" }),
]
const boroughReport = applyListingLinks(
  buildClosuresReport(boroughRows, { recordDate: "2026-11-30T06:00:00.000", inspectionMax: "2026-11-28T00:00:00.000" }),
  [{ slug: "still-cafe", name: "Still Cafe", borough: "Manhattan", address: "9 Broadway, New York, NY 10004", inspectionCamis: null, neighborhood: "Financial District" }]
)
assert.equal(boroughReport.events.find((event) => event.camis === "10")?.neighborhood, "Elmhurst")
const still = boroughReport.events.find((event) => event.camis === "13")
assert.equal(still?.neighborhood, "Financial District")
assert.equal(still?.listingPath, "/restaurants/still-cafe")
const manhattanRecent = eventsInWindow(boroughEvents(boroughReport.events, "Manhattan"), "2026-09-02", "2026-11-30")
assert.deepEqual(manhattanRecent.map((event) => event.camis), ["13", "12"])
const manhattanAnswer = closureBoroughAnswer({
  borough: "Manhattan",
  events: manhattanRecent.length,
  restaurants: new Set(manhattanRecent.map((event) => event.camis)).size,
  notReopened: manhattanRecent.filter((event) => !event.reopened).length,
  recordDateLabel: boroughReport.recordDateLabel,
})
assert.ok(wordCount(manhattanAnswer) <= 40, manhattanAnswer)
assert.match(manhattanAnswer, /43nn-pn8j/)
assert.match(manhattanAnswer, /November 30, 2026/)
const extreme = closureBoroughDescription({
  borough: "Staten Island",
  events: 10000,
  restaurants: 10000,
  notReopened: 10000,
  recordDateLabel: "September 30, 2026",
})
assert.ok(extreme.length <= DESCRIPTION_MAX, `${extreme.length}: ${extreme}`)
assert.match(extreme, /Staten Island/)
assert.match(extreme, /43nn-pn8j/)
assert.match(extreme, /September 30, 2026/)
for (const borough of BOROUGHS) {
  const description = closureBoroughDescription({
    borough,
    events: 3,
    restaurants: 2,
    notReopened: 1,
    recordDateLabel: "December 2, 2026",
  })
  assert.ok(description.length <= DESCRIPTION_MAX, description)
  assert.match(description, /43nn-pn8j/)
}
const faqs = closureBoroughFaqs(boroughReport, "Manhattan", NOW)
assert.ok(faqs.length >= 4 && faqs.length <= 6, String(faqs.length))
assert.equal(faqs[0]?.question, "How do I check if a restaurant in Manhattan was closed?")
assert.equal(faqs[1]?.question, "Why does the Health Department close restaurants?")
assert.equal(faqs[2]?.question, "How long do closed restaurants stay closed?")
assert.match(faqs[2]?.answer ?? "", /median time from the closure date to that reopening date is 7 days/)
assert.match(faqs.map((faq) => faq.answer).join(" "), /not reopened as of November 30, 2026/)
assert.deepEqual(
  boroughMonthRows(boroughReport, "Manhattan", NOW).map((row) => row.month),
  ["2026-09", "2026-10", "2026-11", "2026-12"]
)
const queensCsv = closuresBoroughCsv(boroughReport, "Queens")
assert.match(queensCsv, /neighborhood/)
assert.match(queensCsv, /Elmhurst/)
assert.doesNotMatch(queensCsv, /SPAN A/)
const manhattanCsv = closuresBoroughCsv(boroughReport, "Manhattan")
assert.match(manhattanCsv, /Financial District/)
assert.match(manhattanCsv, /\/restaurants\/still-cafe/)
assert.doesNotMatch(manhattanCsv, /ELM/)

const paths = closureSitemapPaths(NOW)
for (const borough of ["manhattan", "brooklyn", "queens", "bronx", "staten-island"]) {
  assert.ok(paths.includes(`/data/nyc-restaurant-closures/${borough}`), borough)
}
assert.ok(paths.includes(CLOSURES_HUB_PATH))
assert.ok(paths.includes("/data/nyc-restaurant-closures-2026-11"))

const hubPage = readFileSync(new URL("../../src/app/data/nyc-restaurant-closures/page.tsx", import.meta.url), "utf8")
assert.match(hubPage, /closureBoroughPath\(borough\)/)
assert.match(hubPage, /Restaurants closed by the Health Department in/)
const monthPage = readFileSync(new URL("../../src/app/data/[slug]/page.tsx", import.meta.url), "utf8")
assert.match(monthPage, /closureMonthFaqs/)
assert.match(monthPage, /FAQPage/)
assert.match(monthPage, /dateModified: report\.recordDay/)
const boroughPage = readFileSync(new URL("../../src/app/data/nyc-restaurant-closures/[borough]/page.tsx", import.meta.url), "utf8")
assert.match(boroughPage, /FAQPage/)
assert.match(boroughPage, /researchJsonLd/)
assert.match(boroughPage, /\/about\/our-data/)
assert.match(boroughPage, /href=\{PEST_PATH\}/)
assert.match(boroughPage, /healthy-restaurants/)
assert.match(boroughPage, /CLOSURES_HUB_PATH/)
const closureTables = readFileSync(new URL("../../src/components/closure-tables.tsx", import.meta.url), "utf8")
assert.match(closureTables, /not reopened as of \$\{recordDateLabel\}/)
const llmsFull = readFileSync(new URL("../../public/llms-full.txt", import.meta.url), "utf8")
const llms = buildLlmsTxt({
  published: 2212,
  gradeA: 1227,
  letterGraded: 1800,
  neighborhoods: 103,
  newestInspectionLabel: "November 23, 2026",
  updatedOn: "2026-11-25",
  dietTags: ["vegan"],
})
for (const borough of ["manhattan", "brooklyn", "queens", "bronx", "staten-island"]) {
  const url = `https://www.eatrealfoodnyc.com/data/nyc-restaurant-closures/${borough}`
  assert.ok(llms.includes(url), url)
  assert.ok(llmsFull.includes(url), url)
}
const rewrite = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8")
assert.match(rewrite, /\/data\/nyc-restaurant-closures\/:borough\.csv/)

console.log("restaurant closures tests passed")
