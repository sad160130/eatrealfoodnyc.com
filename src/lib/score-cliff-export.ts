/**
 * Citable export for /data/nyc-restaurant-score-13-cliff.
 * The page, the CSV, and pull-inspection-series.ts share this shape
 * so the query on the page is the query that builds the file.
 */

export const SCORE_CLIFF_PATH = "/data/nyc-restaurant-score-13-cliff"
export const SCORE_CLIFF_CSV_PATH = "/data/nyc-restaurant-score-13-cliff.csv"
export const SCORE_CLIFF_TITLE = "The score 13 cliff in 2026 NYC initial inspections"
export const SCORE_CLIFF_URL = `https://www.eatrealfoodnyc.com${SCORE_CLIFF_PATH}`
export const SODA_ENDPOINT = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"
export const INITIAL_INSPECTION_TYPE = "Cycle Inspection / Initial Inspection"
export const SOURCE_DATASET_NAME = "DOHMH New York City Restaurant Inspection Results"
export const MIN_COMPARABLE_INSPECTIONS = 10000

export const ACCESS_DATE_GUIDANCE =
  "APA 7 does not require a retrieval date for this page. If your style or a textbook asks for an access date, add the date you read it: Retrieved Month DD, YYYY, from https://www.eatrealfoodnyc.com/data/nyc-restaurant-score-13-cliff"

export interface ScoreHistogramRow {
  score: number
  n: number
}

export interface ScoreYear {
  year: number
  n: number
  above30: number
  histogram: ScoreHistogramRow[]
}

export interface ScoreByYear {
  pulledOn: string
  recordDate: string
  recordDateLabel: string
  rowsUpdatedAt: string
  inspectionMax: string
  inspectionMaxLabel: string
  fileRows: number
  splitScores: number
  years: ScoreYear[]
}

export interface ScoreCliffExtract {
  datasetId: string
  computedOn: string
  recordDate: string
  inspectionMax: string
  year: number
  above30: number
  histogram: ScoreHistogramRow[]
  byYear: ScoreByYear
}

export interface ScoreCliffColumn {
  name: string
  definition: string
}

export const SCORE_CLIFF_COLUMNS: ScoreCliffColumn[] = [
  {
    name: "series",
    definition:
      "dated_extract is the 2026 histogram computed with the page. active_file is the same count by calendar year from a later read of the active NYC Open Data file.",
  },
  {
    name: "year",
    definition: "Calendar year of inspection_date.",
  },
  {
    name: "score",
    definition: "Inspection score in points, 0 through 30. above_30 is every score above 30, summed.",
  },
  {
    name: "inspections",
    definition:
      "Unique pairs of CAMIS and inspection_date. Violation rows that share those two fields are one inspection. Do not sum this column across series.",
  },
  {
    name: "inspection_type",
    definition: "Always Cycle Inspection / Initial Inspection.",
  },
  {
    name: "source_dataset",
    definition: "NYC Open Data dataset id 43nn-pn8j.",
  },
  {
    name: "source_name",
    definition: "DOHMH New York City Restaurant Inspection Results, the NYC Open Data name for that file.",
  },
  {
    name: "record_date",
    definition: "max(record_date) on the file used for that series.",
  },
  {
    name: "data_pull_date",
    definition: "Date the aggregation was computed, America/New_York.",
  },
  {
    name: "file_newest_inspection",
    definition: "Newest inspection_date in the file used for that series, as YYYY-MM-DD.",
  },
  {
    name: "coverage",
    definition:
      "primary is the citable 2026 histogram. comparable is a year with at least 10,000 unique initial inspections in the active file. sparse is a year the active file still contains, below that count. A sparse year is not a census of that year.",
  },
]

export function metadataSelect(): string {
  return "max(record_date) as record_date, max(inspection_date) as inspection_date, count(*) as rows"
}

export function histogramWhere(): string {
  return `inspection_type='${INITIAL_INSPECTION_TYPE}' AND inspection_date >= '2026-01-01T00:00:00.000' AND inspection_date < '2027-01-01T00:00:00.000' AND score IS NOT NULL`
}

export function byYearWhere(): string {
  return `inspection_type='${INITIAL_INSPECTION_TYPE}' AND score IS NOT NULL`
}

export function methodologyQuery(): string {
  return [
    `Endpoint: ${SODA_ENDPOINT}`,
    "",
    "Record date and file span:",
    `$select=${metadataSelect()}`,
    "",
    "2026 histogram. One row per CAMIS, inspection date, and score:",
    "$select=camis,inspection_date,score",
    `$where=${histogramWhere()}`,
    "$group=camis,inspection_date,score",
    "$limit=50000",
    "$offset=0, then repeat until a short page",
    "",
    "Year-by-year counts. Same grouping, no year filter:",
    "$select=camis,inspection_date,score",
    `$where=${byYearWhere()}`,
    "$group=camis,inspection_date,score",
    "$limit=50000",
    "$offset=0, then repeat until a short page",
    "",
    "After the download: one inspection is one CAMIS plus inspection_date. If that pair has two scores, keep the higher score and count the pair once. Scores 0 through 30 are their own rows. Scores above 30 are added into the above_30 row.",
  ].join("\n")
}

export function summarizeScoreRows(
  rows: Array<{ camis: string; inspection_date: string; score: string }>
): { splitScores: number; years: ScoreYear[] } {
  const byInspection = new Map<string, { year: number; score: number }>()
  let splitScores = 0
  for (const row of rows) {
    const year = Number(row.inspection_date.slice(0, 4))
    const score = Number(row.score)
    const key = `${row.camis}|${row.inspection_date}`
    const prior = byInspection.get(key)
    if (!prior) byInspection.set(key, { year, score })
    else if (prior.score !== score) {
      splitScores += 1
      prior.score = Math.max(prior.score, score)
    }
  }
  const counts = new Map<number, Map<number, number>>()
  for (const value of byInspection.values()) {
    let yearCounts = counts.get(value.year)
    if (!yearCounts) {
      yearCounts = new Map()
      counts.set(value.year, yearCounts)
    }
    yearCounts.set(value.score, (yearCounts.get(value.score) ?? 0) + 1)
  }
  const years = [...counts.keys()].sort((a, b) => a - b).map((year) => {
    const yearCounts = counts.get(year) ?? new Map<number, number>()
    const histogram: ScoreHistogramRow[] = []
    for (let score = 0; score <= 30; score += 1) histogram.push({ score, n: yearCounts.get(score) ?? 0 })
    let above30 = 0
    let n = 0
    for (const [score, count] of yearCounts) {
      n += count
      if (score > 30) above30 += count
    }
    return { year, n, above30, histogram }
  })
  return { splitScores, years }
}

export function inspectionsAt(histogram: ScoreHistogramRow[], score: number): number {
  return histogram.find((row) => row.score === score)?.n ?? 0
}

export function comparableYears(byYear: ScoreByYear): ScoreYear[] {
  return byYear.years.filter((year) => year.n >= MIN_COMPARABLE_INSPECTIONS)
}

export function apaCitation(computedOn: string): string {
  const [yearText, monthText, dayText] = computedOn.split("-")
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)))
  return `Eat Real Food NYC. (${year}, ${monthDay}). ${SCORE_CLIFF_TITLE}. ${SCORE_CLIFF_URL}`
}

const BIBTEX_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

export function bibtexCitation(extract: Pick<ScoreCliffExtract, "computedOn" | "datasetId" | "recordDate">): string {
  const [yearText, monthText] = extract.computedOn.split("-")
  const month = BIBTEX_MONTHS[Number(monthText) - 1] ?? "jan"
  return [
    "@misc{eatrealfoodnyc2026score13cliff,",
    "  author = {{Eat Real Food NYC}},",
    `  title = {${SCORE_CLIFF_TITLE.replace("NYC", "{NYC}")}},`,
    `  year = {${yearText}},`,
    `  month = ${month},`,
    `  url = {${SCORE_CLIFF_URL}},`,
    `  note = {Data pull date ${extract.computedOn}. Source: NYC Department of Health and Mental Hygiene, ${SOURCE_DATASET_NAME}, NYC Open Data dataset ${extract.datasetId}, record date ${extract.recordDate}. Add the date you accessed this page.}`,
    "}",
  ].join("\n")
}

function cell(value: string | number): string {
  if (typeof value === "number") return String(value)
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

function day(iso: string): string {
  return iso.slice(0, 10)
}

export function buildScoreCliffCsv(extract: ScoreCliffExtract): string {
  const header = SCORE_CLIFF_COLUMNS.map((column) => column.name).join(",")
  const lines = [header]
  const push = (
    series: "dated_extract" | "active_file",
    year: number,
    score: number | "above_30",
    inspections: number,
    recordDate: string,
    pullDate: string,
    newest: string,
    coverage: "primary" | "comparable" | "sparse"
  ) => {
    lines.push(
      [
        series,
        year,
        score,
        inspections,
        INITIAL_INSPECTION_TYPE,
        extract.datasetId,
        SOURCE_DATASET_NAME,
        recordDate,
        pullDate,
        day(newest),
        coverage,
      ]
        .map(cell)
        .join(",")
    )
  }
  for (const row of extract.histogram) {
    push("dated_extract", extract.year, row.score, row.n, extract.recordDate, extract.computedOn, extract.inspectionMax, "primary")
  }
  push("dated_extract", extract.year, "above_30", extract.above30, extract.recordDate, extract.computedOn, extract.inspectionMax, "primary")
  for (const year of extract.byYear.years) {
    const coverage = year.n >= MIN_COMPARABLE_INSPECTIONS ? "comparable" : "sparse"
    for (const row of year.histogram) {
      push("active_file", year.year, row.score, row.n, extract.byYear.recordDate, extract.byYear.pulledOn, extract.byYear.inspectionMax, coverage)
    }
    push("active_file", year.year, "above_30", year.above30, extract.byYear.recordDate, extract.byYear.pulledOn, extract.byYear.inspectionMax, coverage)
  }
  return `${lines.join("\n")}\n`
}
