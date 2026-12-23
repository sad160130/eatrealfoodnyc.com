import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { getGuideBySlug } from "../config/guides"
import {
  LATE_HOURS_RULE,
  LATE_LIST_LIMIT,
  buildLateNightGuideData,
  lateClosing,
  type LateSourceRow,
} from "../lib/late-hours"
import { lateNightGuideLede, lateNightGuideTitle } from "../lib/seo-titles"
import { FOOD_SAFETY_SENTENCE } from "../lib/nta-grade-share"

function week(weekdayRanges: string[], weekendRanges: string[] = weekdayRanges): string {
  return JSON.stringify({
    Monday: weekdayRanges,
    Tuesday: weekdayRanges,
    Wednesday: weekdayRanges,
    Thursday: weekdayRanges,
    Friday: weekdayRanges,
    Saturday: weekendRanges,
    Sunday: weekendRanges,
  })
}

function row(partial: Partial<LateSourceRow> & Pick<LateSourceRow, "name" | "slug" | "working_hours">): LateSourceRow {
  return {
    borough: "Manhattan",
    neighborhood: "Koreatown",
    rating: null,
    reviews: null,
    inspection_grade: null,
    inspection_date: null,
    ...partial,
  }
}

assert.equal(lateClosing(week(["11AM-10PM"])), null)
assert.equal(lateClosing(week(["12-10PM"])), null)
assert.equal(lateClosing(week(["5-10PM"])), null)
assert.equal(lateClosing(week(["8AM-10PM"])), null)
assert.equal(lateClosing(week(["7-11AM"])), null)
assert.equal(lateClosing(week(["Closed"])), null)
assert.equal(lateClosing(null), null)
assert.equal(lateClosing("not json"), null)
assert.equal(lateClosing(week(["11AM-11PM"]))?.label, "11:00 PM")
assert.equal(lateClosing(week(["11AM-10:30PM"]))?.label, "10:30 PM")
assert.equal(lateClosing(week(["11AM-12AM"]))?.label, "12:00 AM")
assert.equal(lateClosing(week(["11AM-2AM"]))?.label, "2:00 AM")
assert.equal(lateClosing(week(["11-1AM"]))?.label, "1:00 AM")
assert.equal(lateClosing(week(["10AM-4AM"]))?.label, "4:00 AM")
assert.equal(lateClosing(week(["Open 24 hours"]))?.label, "Open 24 hours")
assert.match(lateClosing(week(["11AM-2PM, 5PM-11PM"]))?.detail ?? "", /Monday 11:00 PM/)

const weekendOnly = JSON.stringify({ Saturday: ["11AM-2AM"] })
const weekend = lateClosing(weekendOnly)
assert.equal(weekend?.label, "2:00 AM")
assert.equal(weekend?.detail, "Saturday 2:00 AM")

const mixed = JSON.parse(week(["11AM-11PM"])) as Record<string, string[]>
mixed.Friday = ["11AM-2AM"]
mixed.Saturday = ["Open 24 hours"]
assert.equal(lateClosing(JSON.stringify(mixed))?.label, "Open 24 hours")
assert.match(lateClosing(JSON.stringify(mixed))?.detail ?? "", /Friday 2:00 AM/)
assert.match(lateClosing(JSON.stringify(mixed))?.detail ?? "", /Saturday Open 24 hours/)

const lowerDay = JSON.stringify({ monday: ["11AM-11PM"] })
assert.equal(lateClosing(lowerDay)?.label, "11:00 PM")
assert.equal(lateClosing(lowerDay)?.detail, "Monday 11:00 PM")

const data = buildLateNightGuideData([
  row({
    name: "Closes At Ten",
    slug: "closes-at-ten",
    working_hours: week(["11AM-10PM"]),
    inspection_grade: "A",
    rating: 4.9,
  }),
  row({
    name: "Rated Bowl",
    slug: "rated-bowl",
    working_hours: week(["11AM-11PM"]),
    inspection_grade: "A",
    rating: 4.2,
    reviews: 10,
    inspection_date: "10/1/2026",
  }),
  row({
    name: "Top Rated",
    slug: "top-rated",
    working_hours: week(["11AM-2AM"]),
    inspection_grade: "a",
    rating: 4.8,
    reviews: 40,
    inspection_date: "9/30/2026",
  }),
  row({
    name: "Grade B Night",
    slug: "grade-b-night",
    borough: "Queens",
    working_hours: week(["Open 24 hours"]),
    inspection_grade: "B",
    inspection_date: "1/5/2026",
  }),
  row({
    name: "No Borough",
    slug: "no-borough",
    borough: null,
    working_hours: week(["11AM-1AM"]),
    inspection_grade: "A",
  }),
  ...Array.from({ length: 12 }, (_, index) =>
    row({
      name: `Extra ${String(index).padStart(2, "0")}`,
      slug: `extra-${index}`,
      borough: "Bronx",
      neighborhood: "Mott Haven",
      working_hours: week(["5-11PM"]),
      inspection_grade: "A",
      rating: index / 10,
      inspection_date: "3/1/2026",
    }),
  ),
])

assert.equal(data.openLate, 16)
assert.equal(data.gradeA, 15)
assert.equal(data.unassignedOpenLate, 1)
assert.equal(data.unassignedGradeA, 1)
assert.equal(data.boroughs.map((borough) => borough.borough).join(","), "Manhattan,Brooklyn,Queens,Bronx,Staten Island")

const manhattan = data.boroughs.find((borough) => borough.borough === "Manhattan")
assert.ok(manhattan)
assert.equal(manhattan.openLate, 2)
assert.equal(manhattan.gradeA, 2)
assert.equal(manhattan.href, "/nyc/manhattan/healthy-restaurants")
assert.deepEqual(manhattan.shown.map((spot) => spot.slug), ["top-rated", "rated-bowl"])
assert.equal(manhattan.shown[0]?.closeLabel, "2:00 AM")
assert.equal(manhattan.shown[1]?.closeLabel, "11:00 PM")
assert.equal(manhattan.shown[1]?.inspectionDateLabel, "October 1, 2026")
assert.equal(manhattan.shown[0]?.inspectionDateLabel, "September 30, 2026")

const queens = data.boroughs.find((borough) => borough.borough === "Queens")
assert.equal(queens?.openLate, 1)
assert.equal(queens?.gradeA, 0)
assert.equal(queens?.shown.length, 0)

const brooklyn = data.boroughs.find((borough) => borough.borough === "Brooklyn")
assert.equal(brooklyn?.openLate, 0)
assert.equal(brooklyn?.shown.length, 0)

const bronx = data.boroughs.find((borough) => borough.borough === "Bronx")
assert.equal(bronx?.openLate, 12)
assert.equal(bronx?.gradeA, 12)
assert.equal(bronx?.shown.length, LATE_LIST_LIMIT)
assert.equal(bronx?.shown[0]?.slug, "extra-11")
assert.equal(data.listed.length, manhattan.shown.length + LATE_LIST_LIMIT)

assert.equal(lateNightGuideTitle(113), "Healthy Restaurants Open Late in NYC (2026): DOHMH Grade A")
assert.equal(getGuideBySlug("late-night-healthy-eating-nyc")?.slug, "late-night-healthy-eating-nyc")
assert.equal(FOOD_SAFETY_SENTENCE, "Grade A is a food-safety grade, not a health claim.")
assert.match(lateNightGuideLede({ openLate: 10, gradeA: 4 }), /10 published listings are open past 10pm/)
assert.match(LATE_HOURS_RULE, /exactly 10:00 PM does not count/)

const page = readFileSync(new URL("../app/guides/late-night-healthy-eating-nyc/page.tsx", import.meta.url), "utf8")
assert.match(page, /export const revalidate = 86400/)
assert.match(page, /getLateNightGuideData/)
assert.match(page, /getSiteStats/)
assert.match(page, /dataAsOfSentence/)
assert.match(page, /FOOD_SAFETY_SENTENCE/)
assert.match(page, /43nn-pn8j/)
assert.match(page, /lateNightGuideTitle/)
assert.match(page, /<GuideOwnerOffers \/>/)
assert.match(page, /href="\/guides\/healthy-breakfast-nyc"/)
assert.match(page, /healthy breakfast near me/i)
assert.match(page, /How many healthy restaurants are open late in NYC\?/)
assert.match(page, /Quick Late-Night Grade A Picks \(Open Past 10 PM\)/)
assert.match(page, /Jump to a borough/)
assert.match(page, /href="\/badge"/)
assert.match(page, /href="\/partner-with-us"/)
assert.match(page, /\$\{featured.priceMonthlyUsd\}\/mo/)
assert.doesNotMatch(page, /November 13, 2026/)
assert.doesNotMatch(page, /new Date\(/)
assert.doesNotMatch(page, /Hidden gem/)
assert.doesNotMatch(page, /areaServed|knowsAbout/)
assert.equal(page.includes("\u2014"), false)
assert.equal(page.includes("&mdash;"), false)

console.log("late hours tests passed")
