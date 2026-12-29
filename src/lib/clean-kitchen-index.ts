import { FOOD_SAFETY_SENTENCE } from "@/lib/nta-grade-share"
import { neighborhoodHubPath, isRedirectedNeighborhoodHubPath } from "@/lib/neighborhood-hub-redirects"
import { NEIGHBORHOOD_HUB_MIN_RESTAURANTS } from "@/lib/neighborhood-hubs"
import { parseInspectionDate, formatLongDate, latestInspectionDate } from "@/lib/inspection-dates"
import { DOHMH_INSPECTION_DATASET_URL } from "@/lib/schema"

export const CLEAN_KITCHEN_PATH = "/data/nyc-clean-kitchen-index"
export const CLEAN_KITCHEN_CSV_PATH = "/data/nyc-clean-kitchen-index.csv"
export const CLEAN_KITCHEN_API_CSV_PATH = "/api/data/nyc-clean-kitchen-index.csv"
export const CLEAN_KITCHEN_TITLE = "NYC Clean Kitchen Index"
export const CLEAN_KITCHEN_DATASET_ID = "43nn-pn8j"
export const CLEAN_KITCHEN_DATASET_URL = DOHMH_INSPECTION_DATASET_URL
export const MIN_SAMPLE = 10
export const TOP_STREAK_RESTAURANTS = 25
export const ZIP_RANK_LIMIT = 10
export const ANSWER_MIN_WORDS = 40
export const ANSWER_MAX_WORDS = 60

export const STREAK_DEFINITION =
  "A Grade A streak is the count of consecutive inspection dates, walking backward from the newest date, whose NYC DOHMH letter is A. A date with B, C, Grade Pending, or no letter ends the streak. When several rows share an inspection date, that date counts as Grade A only when every letter on the date is A. A truncated history is left out of the streak tables."

export const CRITICAL_DEFINITION =
  "A latest inspection is critical-violation-free when NYC DOHMH dataset 43nn-pn8j records no violation row on that newest inspection date with critical_flag equal to Critical. The window is the latest inspection, not a 24-month span, because the stored violation lines cover the newest date."

export interface CleanKitchenVisit {
  dateIso: string
  letter: "A" | "B" | "C" | null
  gradePending: boolean
}

export interface CleanKitchenHistory {
  visits: CleanKitchenVisit[]
  truncated: boolean
  latestViolationLines: Array<{ critical: string }> | null
  recordDate: string | null
}

export interface CleanKitchenListing {
  name: string
  slug: string
  type: string | null
  borough: string | null
  neighborhood: string | null
  address: string
  inspection_grade: string | null
  inspection_date: string | null
  inspection_camis: string | null
  inspection_attribution: string | null
}

export interface RateRow {
  key: string
  label: string
  borough: string | null
  neighborhood: string | null
  href: string | null
  n: number
  numerator: number
  share: string
}

export interface StreakRestaurantRow {
  name: string
  slug: string
  href: string
  neighborhood: string | null
  borough: string | null
  neighborhoodHref: string | null
  streak: number
  latestDate: string | null
}

export interface StreakNeighborhoodRow {
  neighborhood: string
  borough: string
  href: string | null
  n: number
  meanStreak: string
  streakAtLeast2: number
  shareAtLeast2: string
}

export interface StreakBucket {
  streak: string
  restaurants: number
}

export interface ZipRateRow {
  zip: string
  n: number
  numerator: number
  share: string
  neighborhood: string | null
  borough: string | null
  href: string | null
}

export interface CleanKitchenIndex {
  available: boolean
  unavailableReason: string | null
  computedOn: string
  dataAsOf: string | null
  dataAsOfLabel: string | null
  historySource: string
  historyRecordDate: string | null
  historyOldest: string | null
  historyNewest: string | null
  published: number
  withCamis: number
  withHistory: number
  streakEligible: number
  letterGraded: number
  gradeA: number
  criticalKnown: number
  criticalFree: number
  streakDistribution: StreakBucket[]
  topStreakRestaurants: StreakRestaurantRow[]
  streakNeighborhoods: StreakNeighborhoodRow[]
  criticalNeighborhoods: RateRow[]
  criticalCuisines: RateRow[]
  zipGradeAHigh: ZipRateRow[]
  zipGradeALow: ZipRateRow[]
  zipCriticalHigh: ZipRateRow[]
  zipCriticalLow: ZipRateRow[]
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function nycCalendarDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function shareOneDecimal(numerator: number, denominator: number): string | null {
  if (denominator <= 0) return null
  return ((numerator / denominator) * 100).toFixed(1)
}

export function zipFromAddress(address: string | null | undefined): string | null {
  const matches = [...(address ?? "").matchAll(/\b(\d{5})(?:-\d{4})?\b/g)]
  const zip = matches.at(-1)?.[1] ?? null
  if (!zip) return null
  return zip === "11249" ? "11211" : zip
}

export function cuisineLabel(type: string | null | undefined): string | null {
  const raw = type?.trim() ?? ""
  if (!raw) return null
  const stripped = raw.replace(/\s+restaurant$/i, "").trim()
  return stripped || raw
}

export function letterGrade(value: string | null | undefined): "A" | "B" | "C" | null {
  const grade = value?.trim().toUpperCase() ?? ""
  if (grade === "A" || grade === "B" || grade === "C") return grade
  return null
}

export function compareCleanKitchenText(a: string, b: string): number {
  return a.localeCompare(b, "en")
}

export function newestVisitDate(visits: CleanKitchenVisit[]): string | null {
  let newest: string | null = null
  for (const visit of visits) {
    if (!newest || visit.dateIso > newest) newest = visit.dateIso
  }
  return newest
}

function visitsByDate(visits: CleanKitchenVisit[]): Map<string, CleanKitchenVisit[]> {
  const byDate = new Map<string, CleanKitchenVisit[]>()
  for (const visit of visits) {
    const list = byDate.get(visit.dateIso) ?? []
    list.push(visit)
    byDate.set(visit.dateIso, list)
  }
  return byDate
}

function dateIsUniformGradeA(visits: CleanKitchenVisit[]): boolean {
  return visits.length > 0 && visits.every((visit) => visit.letter === "A" && !visit.gradePending)
}

export function gradeAStreak(visits: CleanKitchenVisit[]): number {
  const byDate = visitsByDate(visits)
  const dates = [...byDate.keys()].sort((a, b) => compareCleanKitchenText(b, a))
  let streak = 0
  for (const date of dates) {
    if (dateIsUniformGradeA(byDate.get(date) ?? [])) streak += 1
    else break
  }
  return streak
}

export function criticalCount(lines: Array<{ critical: string }> | null): number | null {
  if (!lines) return null
  let critical = 0
  for (const line of lines) {
    if (line.critical.trim().toLowerCase() === "critical") critical += 1
  }
  return critical
}

export function isHostKitchen(attribution: string | null | undefined): boolean {
  return attribution === "inspected_under_host_kitchen_permit"
}

function neighborhoodKey(borough: string, neighborhood: string): string {
  return `${borough}::${neighborhood}`
}

function hubHref(
  borough: string | null,
  neighborhood: string | null,
  counts: Map<string, number>
): string | null {
  if (!borough || !neighborhood) return null
  if ((counts.get(neighborhoodKey(borough, neighborhood)) ?? 0) < NEIGHBORHOOD_HUB_MIN_RESTAURANTS) return null
  const path = neighborhoodHubPath(borough, neighborhood)
  if (isRedirectedNeighborhoodHubPath(path)) return null
  return path
}

function meanOneDecimal(values: number[]): string {
  if (values.length === 0) return "0.0"
  const sum = values.reduce((total, value) => total + value, 0)
  return (sum / values.length).toFixed(1)
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function csvLine(values: Array<string | number | null | undefined>): string {
  return values.map(csvCell).join(",")
}

function emptyIndex(computedOn: string, reason: string): CleanKitchenIndex {
  return {
    available: false,
    unavailableReason: reason,
    computedOn,
    dataAsOf: null,
    dataAsOfLabel: null,
    historySource: "unavailable",
    historyRecordDate: null,
    historyOldest: null,
    historyNewest: null,
    published: 0,
    withCamis: 0,
    withHistory: 0,
    streakEligible: 0,
    letterGraded: 0,
    gradeA: 0,
    criticalKnown: 0,
    criticalFree: 0,
    streakDistribution: [],
    topStreakRestaurants: [],
    streakNeighborhoods: [],
    criticalNeighborhoods: [],
    criticalCuisines: [],
    zipGradeAHigh: [],
    zipGradeALow: [],
    zipCriticalHigh: [],
    zipCriticalLow: [],
  }
}

export function unavailableCleanKitchenIndex(
  reason = "The live directory query did not return published listings for this render.",
  computedOn = nycCalendarDay()
): CleanKitchenIndex {
  return emptyIndex(computedOn, reason)
}

export function rankRateRows(rows: RateRow[], direction: "high" | "low"): RateRow[] {
  return [...rows].sort((a, b) => {
    const shareCmp = Number(a.share) - Number(b.share)
    if (shareCmp !== 0) return direction === "high" ? -shareCmp : shareCmp
    if (a.n !== b.n) return b.n - a.n
    const labelCmp = compareCleanKitchenText(a.label, b.label)
    if (labelCmp !== 0) return labelCmp
    return compareCleanKitchenText(a.key, b.key)
  })
}

function rankZipRows(rows: ZipRateRow[], direction: "high" | "low"): ZipRateRow[] {
  return [...rows].sort((a, b) => {
    const shareCmp = Number(a.share) - Number(b.share)
    if (shareCmp !== 0) return direction === "high" ? -shareCmp : shareCmp
    if (a.n !== b.n) return b.n - a.n
    return compareCleanKitchenText(a.zip, b.zip)
  })
}

export function cleanKitchenStamp(index: CleanKitchenIndex): string {
  const computed = `Computed at ${index.computedOn}, America/New_York.`
  if (index.dataAsOfLabel) return `${computed} Data as of ${index.dataAsOfLabel}.`
  if (index.dataAsOf) return `${computed} Data as of ${index.dataAsOf}.`
  return computed
}

export function buildCleanKitchenIndex(input: {
  listings: CleanKitchenListing[]
  historyByCamis: Record<string, CleanKitchenHistory>
  computedOn?: string
  historySource: string
}): CleanKitchenIndex {
  const computedOn = input.computedOn ?? nycCalendarDay()
  if (input.listings.length === 0) {
    return unavailableCleanKitchenIndex(
      "The live directory query returned no published operational listings for this render.",
      computedOn
    )
  }

  const neighborhoodCounts = new Map<string, number>()
  for (const listing of input.listings) {
    if (!listing.borough || !listing.neighborhood) continue
    const key = neighborhoodKey(listing.borough, listing.neighborhood)
    neighborhoodCounts.set(key, (neighborhoodCounts.get(key) ?? 0) + 1)
  }

  const dataAsOfDate = latestInspectionDate(input.listings.map((listing) => listing.inspection_date))
  const dataAsOf = dataAsOfDate ? dataAsOfDate.toISOString().slice(0, 10) : null
  const dataAsOfLabel = dataAsOfDate ? formatLongDate(dataAsOfDate) : null

  let withCamis = 0
  let withHistory = 0
  let streakEligible = 0
  let letterGraded = 0
  let gradeA = 0
  let criticalKnown = 0
  let criticalFree = 0
  let historyOldest: string | null = null
  let historyNewest: string | null = null
  let historyRecordDate: string | null = null

  const streakCounts = new Map<number, number>()
  const streakRestaurants: StreakRestaurantRow[] = []
  const neighborhoodStreaks = new Map<string, { borough: string; neighborhood: string; streaks: number[] }>()
  const neighborhoodCritical = new Map<string, { borough: string; neighborhood: string; n: number; free: number }>()
  const cuisineCritical = new Map<string, { n: number; free: number }>()
  const zipGrade = new Map<string, { n: number; a: number; neighborhoods: Map<string, { borough: string; neighborhood: string; n: number }> }>()
  const zipCritical = new Map<string, { n: number; free: number; neighborhoods: Map<string, { borough: string; neighborhood: string; n: number }> }>()

  for (const listing of input.listings) {
    const grade = letterGrade(listing.inspection_grade)
    if (grade) {
      letterGraded += 1
      if (grade === "A") gradeA += 1
    }

    const zip = zipFromAddress(listing.address)
    if (zip && grade) {
      const bucket = zipGrade.get(zip) ?? { n: 0, a: 0, neighborhoods: new Map() }
      bucket.n += 1
      if (grade === "A") bucket.a += 1
      if (listing.borough && listing.neighborhood) {
        const key = neighborhoodKey(listing.borough, listing.neighborhood)
        const place = bucket.neighborhoods.get(key) ?? {
          borough: listing.borough,
          neighborhood: listing.neighborhood,
          n: 0,
        }
        place.n += 1
        bucket.neighborhoods.set(key, place)
      }
      zipGrade.set(zip, bucket)
    }

    if (isHostKitchen(listing.inspection_attribution)) continue
    const camis = listing.inspection_camis?.trim() ?? ""
    if (!/^\d{1,12}$/.test(camis)) continue
    withCamis += 1
    const history = input.historyByCamis[camis]
    if (!history) continue
    withHistory += 1
    if (history.recordDate && (!historyRecordDate || history.recordDate > historyRecordDate)) {
      historyRecordDate = history.recordDate
    }
    for (const visit of history.visits) {
      if (!historyOldest || visit.dateIso < historyOldest) historyOldest = visit.dateIso
      if (!historyNewest || visit.dateIso > historyNewest) historyNewest = visit.dateIso
    }

    if (!history.truncated && history.visits.length > 0) {
      streakEligible += 1
      const streak = gradeAStreak(history.visits)
      streakCounts.set(streak, (streakCounts.get(streak) ?? 0) + 1)
      const latestDate = newestVisitDate(history.visits)
      if (streak >= 2) {
        streakRestaurants.push({
          name: listing.name,
          slug: listing.slug,
          href: `/restaurants/${listing.slug}`,
          neighborhood: listing.neighborhood,
          borough: listing.borough,
          neighborhoodHref: hubHref(listing.borough, listing.neighborhood, neighborhoodCounts),
          streak,
          latestDate,
        })
      }
      if (listing.borough && listing.neighborhood) {
        const key = neighborhoodKey(listing.borough, listing.neighborhood)
        const bucket = neighborhoodStreaks.get(key) ?? {
          borough: listing.borough,
          neighborhood: listing.neighborhood,
          streaks: [],
        }
        bucket.streaks.push(streak)
        neighborhoodStreaks.set(key, bucket)
      }
    }

    const critical = criticalCount(history.latestViolationLines)
    if (critical == null) continue
    criticalKnown += 1
    const free = critical === 0
    if (free) criticalFree += 1

    if (listing.borough && listing.neighborhood) {
      const key = neighborhoodKey(listing.borough, listing.neighborhood)
      const bucket = neighborhoodCritical.get(key) ?? {
        borough: listing.borough,
        neighborhood: listing.neighborhood,
        n: 0,
        free: 0,
      }
      bucket.n += 1
      if (free) bucket.free += 1
      neighborhoodCritical.set(key, bucket)
    }

    const cuisine = cuisineLabel(listing.type)
    if (cuisine) {
      const bucket = cuisineCritical.get(cuisine) ?? { n: 0, free: 0 }
      bucket.n += 1
      if (free) bucket.free += 1
      cuisineCritical.set(cuisine, bucket)
    }

    if (zip) {
      const bucket = zipCritical.get(zip) ?? { n: 0, free: 0, neighborhoods: new Map() }
      bucket.n += 1
      if (free) bucket.free += 1
      if (listing.borough && listing.neighborhood) {
        const key = neighborhoodKey(listing.borough, listing.neighborhood)
        const place = bucket.neighborhoods.get(key) ?? {
          borough: listing.borough,
          neighborhood: listing.neighborhood,
          n: 0,
        }
        place.n += 1
        bucket.neighborhoods.set(key, place)
      }
      zipCritical.set(zip, bucket)
    }
  }

  const maxStreak = Math.max(0, ...streakCounts.keys())
  const streakDistribution: StreakBucket[] = []
  for (let streak = 0; streak <= Math.max(maxStreak, 0); streak += 1) {
    if (streak >= 5) break
    streakDistribution.push({
      streak: String(streak),
      restaurants: streakCounts.get(streak) ?? 0,
    })
  }
  const fivePlus = [...streakCounts.entries()]
    .filter(([streak]) => streak >= 5)
    .reduce((total, [, count]) => total + count, 0)
  if (maxStreak >= 5 || fivePlus > 0) {
    streakDistribution.push({ streak: "5 or more", restaurants: fivePlus })
  }

  const topStreakRestaurants = streakRestaurants
    .sort((a, b) => b.streak - a.streak || compareCleanKitchenText(a.name, b.name) || compareCleanKitchenText(a.slug, b.slug))
    .slice(0, TOP_STREAK_RESTAURANTS)

  const streakNeighborhoods = [...neighborhoodStreaks.values()]
    .filter((row) => row.streaks.length >= MIN_SAMPLE)
    .map((row) => {
      const streakAtLeast2 = row.streaks.filter((streak) => streak >= 2).length
      return {
        neighborhood: row.neighborhood,
        borough: row.borough,
        href: hubHref(row.borough, row.neighborhood, neighborhoodCounts),
        n: row.streaks.length,
        meanStreak: meanOneDecimal(row.streaks),
        streakAtLeast2,
        shareAtLeast2: shareOneDecimal(streakAtLeast2, row.streaks.length) ?? "0.0",
      }
    })
    .sort((a, b) => Number(b.meanStreak) - Number(a.meanStreak) || b.n - a.n || compareCleanKitchenText(a.neighborhood, b.neighborhood) || compareCleanKitchenText(a.borough, b.borough))

  const criticalNeighborhoods = rankRateRows(
    [...neighborhoodCritical.values()]
      .filter((row) => row.n >= MIN_SAMPLE)
      .map((row) => ({
        key: neighborhoodKey(row.borough, row.neighborhood),
        label: row.neighborhood,
        borough: row.borough,
        neighborhood: row.neighborhood,
        href: hubHref(row.borough, row.neighborhood, neighborhoodCounts),
        n: row.n,
        numerator: row.free,
        share: shareOneDecimal(row.free, row.n) ?? "0.0",
      })),
    "high"
  )

  const criticalCuisines = rankRateRows(
    [...cuisineCritical.entries()]
      .filter(([, row]) => row.n >= MIN_SAMPLE)
      .map(([label, row]) => ({
        key: label,
        label,
        borough: null,
        neighborhood: null,
        href: null,
        n: row.n,
        numerator: row.free,
        share: shareOneDecimal(row.free, row.n) ?? "0.0",
      })),
    "high"
  )

  function zipPlace(
    neighborhoods: Map<string, { borough: string; neighborhood: string; n: number }>
  ): { neighborhood: string | null; borough: string | null; href: string | null } {
    const top = [...neighborhoods.values()].sort((a, b) => b.n - a.n || compareCleanKitchenText(a.neighborhood, b.neighborhood) || compareCleanKitchenText(a.borough, b.borough))[0]
    if (!top) return { neighborhood: null, borough: null, href: "/nyc/grade-lookup" }
    return {
      neighborhood: top.neighborhood,
      borough: top.borough,
      href: hubHref(top.borough, top.neighborhood, neighborhoodCounts) ?? "/nyc/grade-lookup",
    }
  }

  const zipGradeRows: ZipRateRow[] = [...zipGrade.entries()]
    .filter(([, row]) => row.n >= MIN_SAMPLE)
    .map(([zip, row]) => ({
      zip,
      n: row.n,
      numerator: row.a,
      share: shareOneDecimal(row.a, row.n) ?? "0.0",
      ...zipPlace(row.neighborhoods),
    }))

  const zipCriticalRows: ZipRateRow[] = [...zipCritical.entries()]
    .filter(([, row]) => row.n >= MIN_SAMPLE)
    .map(([zip, row]) => ({
      zip,
      n: row.n,
      numerator: row.free,
      share: shareOneDecimal(row.free, row.n) ?? "0.0",
      ...zipPlace(row.neighborhoods),
    }))

  return {
    available: true,
    unavailableReason: null,
    computedOn,
    dataAsOf,
    dataAsOfLabel,
    historySource: input.historySource,
    historyRecordDate,
    historyOldest,
    historyNewest,
    published: input.listings.length,
    withCamis,
    withHistory,
    streakEligible,
    letterGraded,
    gradeA,
    criticalKnown,
    criticalFree,
    streakDistribution,
    topStreakRestaurants,
    streakNeighborhoods,
    criticalNeighborhoods,
    criticalCuisines,
    zipGradeAHigh: rankZipRows(zipGradeRows, "high").slice(0, ZIP_RANK_LIMIT),
    zipGradeALow: rankZipRows(zipGradeRows, "low").slice(0, ZIP_RANK_LIMIT),
    zipCriticalHigh: rankZipRows(zipCriticalRows, "high").slice(0, ZIP_RANK_LIMIT),
    zipCriticalLow: rankZipRows(zipCriticalRows, "low").slice(0, ZIP_RANK_LIMIT),
  }
}

export function cleanKitchenAnswer(index: CleanKitchenIndex): string {
  if (!index.available) {
    return "The NYC Clean Kitchen Index is a quarterly count of Grade A inspection streaks and latest inspections with zero critical violations among published listings. Live directory figures are unavailable for this render. Source: NYC DOHMH dataset 43nn-pn8j. Grade A is a food-safety grade, not a health claim."
  }
  const streak2 = index.streakDistribution
    .filter((row) => row.streak !== "0" && row.streak !== "1")
    .reduce((total, row) => total + row.restaurants, 0)
  const criticalShare = shareOneDecimal(index.criticalFree, index.criticalKnown)
  const asOf = index.dataAsOfLabel ? ` Data as of ${index.dataAsOfLabel}.` : ""
  const lead = `Of ${index.streakEligible.toLocaleString("en-US")} published restaurants with a complete inspection history, ${streak2.toLocaleString("en-US")} have two or more consecutive Grade A inspections.`
  const critical = index.criticalKnown > 0 && criticalShare
    ? ` ${index.criticalFree.toLocaleString("en-US")} of ${index.criticalKnown.toLocaleString("en-US")} latest inspections recorded zero critical violations (${criticalShare}%).`
    : " Latest critical-violation counts are not available for this render."
  const source = ` Source: NYC DOHMH dataset ${CLEAN_KITCHEN_DATASET_ID}.${asOf}`
  let text = `${lead}${critical}${source}`.replace(/\s+/g, " ").trim()
  if (wordCount(text) < ANSWER_MIN_WORDS) {
    text = `${text} ${FOOD_SAFETY_SENTENCE}`
  }
  if (wordCount(text) > ANSWER_MAX_WORDS) {
    text = `${lead}${critical} Source: NYC DOHMH dataset ${CLEAN_KITCHEN_DATASET_ID}.`.replace(/\s+/g, " ").trim()
  }
  return text
}

export function cleanKitchenDescription(index: CleanKitchenIndex): string {
  if (!index.available) {
    return "Quarterly NYC Clean Kitchen Index of Grade A streaks and critical-violation-free rates from DOHMH dataset 43nn-pn8j."
  }
  const share = shareOneDecimal(index.criticalFree, index.criticalKnown)
  const critical = share
    ? `${share}% of ${index.criticalKnown.toLocaleString("en-US")} latest inspections had zero critical violations.`
    : "Critical-violation-free rates use the latest inspection."
  return `Grade A streaks and zip code inspection rates for published NYC restaurants. ${critical} DOHMH ${CLEAN_KITCHEN_DATASET_ID}.`
}

export function cleanKitchenCsv(index: CleanKitchenIndex): string {
  const lines = [
    csvLine([
      "table",
      "key",
      "label",
      "borough",
      "n",
      "numerator",
      "share_or_streak",
      "href",
      "computed_on",
      "data_as_of",
      "history_source",
      "min_sample",
    ]),
  ]
  const stamp = cleanKitchenStamp(index)
  if (!index.available) {
    lines.push(
      csvLine([
        "stamp",
        "snapshot",
        stamp,
        "",
        0,
        0,
        "",
        CLEAN_KITCHEN_PATH,
        index.computedOn,
        index.dataAsOf,
        index.historySource,
        MIN_SAMPLE,
      ])
    )
    lines.push(
      csvLine([
        "status",
        "unavailable",
        index.unavailableReason,
        "",
        0,
        0,
        "",
        CLEAN_KITCHEN_PATH,
        index.computedOn,
        "",
        index.historySource,
        MIN_SAMPLE,
      ])
    )
    return `${lines.join("\n")}\n`
  }

  const meta = [index.computedOn, index.dataAsOf, index.historySource, MIN_SAMPLE] as const
  lines.push(csvLine(["stamp", "snapshot", stamp, "", index.published, index.streakEligible, "", CLEAN_KITCHEN_PATH, ...meta]))
  for (const row of index.streakDistribution) {
    lines.push(csvLine(["streak_distribution", row.streak, `Streak ${row.streak}`, "", row.restaurants, row.restaurants, row.streak, CLEAN_KITCHEN_PATH, ...meta]))
  }
  for (const row of index.topStreakRestaurants) {
    lines.push(csvLine(["streak_restaurants", row.slug, row.name, row.borough, 1, row.streak, row.streak, row.href, ...meta]))
  }
  for (const row of index.streakNeighborhoods) {
    lines.push(csvLine(["streak_neighborhoods", `${row.borough}:${row.neighborhood}`, row.neighborhood, row.borough, row.n, row.streakAtLeast2, row.meanStreak, row.href, ...meta]))
  }
  for (const row of index.criticalNeighborhoods) {
    lines.push(csvLine(["critical_free_neighborhoods", row.key, row.label, row.borough, row.n, row.numerator, row.share, row.href, ...meta]))
  }
  for (const row of index.criticalCuisines) {
    lines.push(csvLine(["critical_free_cuisines", row.key, row.label, "", row.n, row.numerator, row.share, "", ...meta]))
  }
  for (const row of index.zipGradeAHigh) {
    lines.push(csvLine(["zip_grade_a_high", row.zip, row.zip, row.borough, row.n, row.numerator, row.share, row.href, ...meta]))
  }
  for (const row of index.zipGradeALow) {
    lines.push(csvLine(["zip_grade_a_low", row.zip, row.zip, row.borough, row.n, row.numerator, row.share, row.href, ...meta]))
  }
  for (const row of index.zipCriticalHigh) {
    lines.push(csvLine(["zip_critical_free_high", row.zip, row.zip, row.borough, row.n, row.numerator, row.share, row.href, ...meta]))
  }
  for (const row of index.zipCriticalLow) {
    lines.push(csvLine(["zip_critical_free_low", row.zip, row.zip, row.borough, row.n, row.numerator, row.share, row.href, ...meta]))
  }
  return `${lines.join("\n")}\n`
}

export function cleanKitchenFaqs(index: CleanKitchenIndex): Array<{ question: string; answer: string }> {
  const asOf = index.dataAsOfLabel ?? "the newest inspection date on a published listing"
  return [
    {
      question: "What does the NYC Clean Kitchen Index measure?",
      answer: `It measures two NYC DOHMH inspection facts for published Eat Real Food NYC listings: consecutive Grade A inspection streaks, and the share of latest inspections with zero critical violations. ${FOOD_SAFETY_SENTENCE} Source: NYC Open Data dataset ${CLEAN_KITCHEN_DATASET_ID}.`,
    },
    {
      question: "How is a Grade A streak counted?",
      answer: `${STREAK_DEFINITION} The history window is every inspection date returned for that CAMIS, from ${index.historyOldest ?? "the oldest stored date"} through ${index.historyNewest ?? "the newest stored date"}. ${cleanKitchenStamp(index)}`,
    },
    {
      question: "What is a critical-violation-free rate?",
      answer: `${CRITICAL_DEFINITION} Neighborhood, cuisine, and zip tables keep a row only when n is at least ${MIN_SAMPLE}. Data as of ${asOf}.`,
    },
    {
      question: "How should a reporter cite this index?",
      answer: `Eat Real Food NYC. NYC Clean Kitchen Index. Computed ${index.computedOn}. Based on NYC DOHMH Open Data dataset ${CLEAN_KITCHEN_DATASET_ID} joined to published directory listings. https://www.eatrealfoodnyc.com${CLEAN_KITCHEN_PATH}`,
    },
  ]
}

export function hasForbiddenDash(text: string): boolean {
  return text.includes("\u2014") || text.includes("\u2013")
}

export function parseInspectionDay(value: string | null | undefined): string | null {
  const date = parseInspectionDate(value)
  return date ? date.toISOString().slice(0, 10) : null
}
