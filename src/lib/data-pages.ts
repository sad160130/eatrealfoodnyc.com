import { FALL_2026_REPORT as REPORT } from "@/data/fall-2026-inspection-report"
import bestRated from "@/data/best-rated-restaurants"
import scoreCliff from "@/data/score-13-cliff.json"
import notYetInspected from "@/data/not-yet-inspected.json"
import { BOROUGHS, CLOSURES_HUB_PATH, closureBoroughPath } from "@/lib/restaurant-closures"
import { spokenBorough } from "@/lib/utils"
import { PEST_PATH, pestSummary } from "@/lib/pest-report"

export interface DataPageEntry {
  href: string
  title: string
  summary: string
}

const bestRatedSummary = `${bestRated.summary.total.toLocaleString("en-US")} restaurants in the stored 4.5-or-higher ranking, ${bestRated.summary.withGradeA.toLocaleString("en-US")} of them with a Grade A on that ranking. This is not the published-listing count. Grade A is a food-safety grade, not a health claim.`

/**
 * Public research pages under /data. The product email lives on /data itself.
 * Summaries quote the stored extracts. They are not live counts.
 */
export function dataPageIndex(): DataPageEntry[] {
  return [
    {
      href: "/data/nyc-clean-kitchen-index",
      title: "NYC Clean Kitchen Index",
      summary:
        "Quarterly index of consecutive Grade A inspection streaks, critical-violation-free rates by neighborhood and cuisine, and zip code Grade A rates. Figures are computed from published listings joined to NYC Open Data 43nn-pn8j. Neighborhood, cuisine, and zip rows need n of at least 10. Grade A is a food-safety grade, not a health claim.",
    },
    {
      href: PEST_PATH,
      title: "NYC Restaurant Pest Report 2026",
      summary: pestSummary(),
    },
    {
      href: "/data/nyc-restaurant-health-grade-report",
      title: "NYC Restaurant Inspection Report, Fall 2026",
      summary: `Fall 2026 extract of NYC Open Data ${REPORT.datasetId}, recorded ${REPORT.extractRecordedAt.slice(0, 10)}, inspections through ${REPORT.inspectionCutoff}. ${REPORT.gradeAShare} of ${REPORT.letterGraded.toLocaleString("en-US")} letter-graded restaurants hold an A. ${REPORT.uninspected.toLocaleString("en-US")} of ${REPORT.establishments.toLocaleString("en-US")} establishments still show January 1, 1900. Grade A is a food-safety grade, not a health claim.`,
    },
    {
      href: "/data/best-rated-restaurants",
      title: "Best-rated restaurants",
      summary: bestRatedSummary,
    },
    {
      href: "/data/nyc-restaurant-score-13-cliff",
      title: "The score 13 cliff, 2026 initial inspections",
      summary: scoreSummary(),
    },
    {
      href: "/data/not-yet-inspected-restaurants-nyc",
      title: "Not yet inspected restaurants",
      summary: uninspectedSummary(),
    },
    {
      href: CLOSURES_HUB_PATH,
      title: "NYC restaurant closures",
      summary:
        "Closure events and reopenings from NYC Open Data dataset 43nn-pn8j. The page shows the record date and refreshes daily. Monthly pages use /data/nyc-restaurant-closures-YYYY-MM, including /data/nyc-restaurant-closures-2026-11.",
    },
  ]
}

function countAt(score: number): number {
  return scoreCliff.histogram.find((row) => row.score === score)?.n ?? 0
}

function scoreSummary(): string {
  return `Record date ${scoreCliff.recordDateLabel} (${scoreCliff.recordDate}). ${scoreCliff.n.toLocaleString("en-US")} unique 2026 cycle initial inspections with a score: ${countAt(12).toLocaleString("en-US")} scored 12, ${countAt(13).toLocaleString("en-US")} scored 13, ${countAt(14).toLocaleString("en-US")} scored 14, and ${countAt(15).toLocaleString("en-US")} scored 15. Grade A is a food-safety grade, not a health claim.`
}

function uninspectedSummary(): string {
  return `Record date ${notYetInspected.recordDateLabel} (${notYetInspected.recordDate}). ${notYetInspected.uninspected.toLocaleString("en-US")} of ${notYetInspected.establishments.toLocaleString("en-US")} establishments have only the January 1, 1900 placeholder inspection date.`
}

export function llmsResearchAddendum(): string {
  const pages = dataPageIndex()
    .filter((page) => page.href !== "/data/nyc-restaurant-health-grade-report" && page.href !== "/data/best-rated-restaurants")
    .map((page) => `  ${page.title}:\n  https://www.eatrealfoodnyc.com${page.href}\n  ${page.summary}`)
  const boroughs = BOROUGHS.map((borough) => {
    const place = spokenBorough(borough)
    return `  Restaurants closed by the Health Department in ${place}:\n  https://www.eatrealfoodnyc.com${closureBoroughPath(borough)}\n  Closure events in ${place} from NYC Open Data dataset 43nn-pn8j. The page lists the last 90 days and month-by-month counts since September 2026. It shows the record date and refreshes daily.`
  })
  return [...pages, ...boroughs].join("\n")
}
