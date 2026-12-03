/**
 * NYC Restaurant Pest Report 2026.
 *
 * Pulls live DOHMH Restaurant Inspection Results (43nn-pn8j) and
 * 2020 Neighborhood Tabulation Areas (9nt8-h7nd), then writes:
 *   src/data/nyc-restaurant-pest-report.json
 *   public/data/nyc-restaurant-pest-report.csv
 *
 *   npx tsx src/scripts/build-pest-report.ts
 *
 * Window: inspections dated December 1, 2025 through November 30, 2026.
 * A restaurant (CAMIS) counts once per pest if any inspection in the window
 * cited that code. Placeholder 1900-01-01 rows fall outside the window.
 * Set PEST_CACHE=1 to reuse /tmp/pest-report-cache from a previous pull.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { formatLongDate, parseInspectionDate } from "../lib/inspection-dates"
import { aliasSlugsForNtaName } from "../lib/nta-grade-share"
import { CLOSED_ACTION, RECLOSED_ACTION } from "../lib/restaurant-closures"
import { boroughToSlug, neighborhoodToSlug } from "../lib/utils"

const SODA = "https://data.cityofnewyork.us/resource/43nn-pn8j.json"
const VIEW = "https://data.cityofnewyork.us/api/views/43nn-pn8j.json"
const NTA_GEOJSON = "https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson"
const DATASET_URL = "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"
const NTA_URL = "https://data.cityofnewyork.us/City-Government/2020-Neighborhood-Tabulation-Areas-NTAs-/9nt8-h7nd"
const WINDOW = "inspection_date >= '2025-12-01T00:00:00.000' AND inspection_date < '2026-12-01T00:00:00.000'"
const PESTS = [
  ["rats", "04K"],
  ["mice", "04L"],
  ["roaches", "04M"],
  ["flies", "04N"],
] as const
const LETTERS = ["A", "B", "C"] as const
const BOROUGH_ORDER = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"] as const
const MIN_NTA = 40
const CACHE = resolve("/tmp/pest-report-cache")
const USE_CACHE = process.env.PEST_CACHE === "1"
const ROOT = resolve(import.meta.dirname, "../..")

type Row = Record<string, string>
type LonLat = [number, number]
type Ring = LonLat[]
type Polygon = Ring[]
type Multi = Polygon[]

interface NtaFeature {
  code: string
  name: string
  borough: string
  polygons: Multi
  bbox: [number, number, number, number]
}

interface PlaceCounts {
  inspected: number
  anyPest: number
  rats: number
  mice: number
  roaches: number
  flies: number
}

const BOROUGH_NAME: Record<string, string> = {
  manhattan: "Manhattan",
  brooklyn: "Brooklyn",
  queens: "Queens",
  bronx: "Bronx",
  "staten island": "Staten Island",
}

function boroughName(value: string | null | undefined): string | null {
  if (!value) return null
  const key = value.trim().toLowerCase()
  return BOROUGH_NAME[key] ?? null
}

async function fetchJson(url: string): Promise<unknown> {
  let last = ""
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "eatrealfoodnyc-research" },
        signal: AbortSignal.timeout(180_000),
      })
      if (response.ok) return await response.json()
      last = `${response.status} ${(await response.text()).slice(0, 300)}`
      console.error(`HTTP ${response.status} attempt ${attempt}`)
    } catch (error) {
      last = error instanceof Error ? error.message : String(error)
      console.error(`fetch attempt ${attempt}: ${last}`)
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt))
  }
  throw new Error(last.slice(0, 500))
}

function cachePath(name: string): string {
  return resolve(CACHE, name)
}

async function cached<T>(name: string, load: () => Promise<T>): Promise<T> {
  const file = cachePath(name)
  if (USE_CACHE && existsSync(file)) {
    console.log(`  cache ${name}`)
    return JSON.parse(readFileSync(file, "utf8")) as T
  }
  const value = await load()
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(file, JSON.stringify(value))
  return value
}

async function soda(params: Record<string, string>): Promise<Row[]> {
  const url = new URL(SODA)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return (await fetchJson(url.toString())) as Row[]
}

async function sodaAll(params: Record<string, string>): Promise<Row[]> {
  const rows: Row[] = []
  const pageSize = 50000
  for (let offset = 0; ; offset += pageSize) {
    const page = await soda({ ...params, $limit: String(pageSize), $offset: String(offset) })
    rows.push(...page)
    console.log(`  ${params.$select.slice(0, 48)} offset ${offset}: ${page.length}`)
    if (page.length < pageSize) break
  }
  return rows
}

function label(iso: string): string {
  const date = parseInspectionDate(iso.slice(0, 10))
  if (!date) throw new Error(`bad date ${iso}`)
  return formatLongDate(date)
}

function nycToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function emptyCounts(): PlaceCounts {
  return { inspected: 0, anyPest: 0, rats: 0, mice: 0, roaches: 0, flies: 0 }
}

function addCounts(target: PlaceCounts, flags: { anyPest: boolean; rats: boolean; mice: boolean; roaches: boolean; flies: boolean }) {
  target.inspected += 1
  if (flags.anyPest) target.anyPest += 1
  if (flags.rats) target.rats += 1
  if (flags.mice) target.mice += 1
  if (flags.roaches) target.roaches += 1
  if (flags.flies) target.flies += 1
}

function percent1(part: number, whole: number): string {
  if (whole <= 0) return "0.0"
  return (Math.round((part / whole) * 1000) / 10).toFixed(1)
}

function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect = (yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function inMulti(lon: number, lat: number, multi: Multi, bbox: NtaFeature["bbox"]): boolean {
  if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) return false
  for (const polygon of multi) {
    if (polygon.length === 0 || !inRing(lon, lat, polygon[0])) continue
    let hole = false
    for (let h = 1; h < polygon.length; h += 1) {
      if (inRing(lon, lat, polygon[h])) {
        hole = true
        break
      }
    }
    if (!hole) return true
  }
  return false
}

function locate(lon: number, lat: number, areas: NtaFeature[]): NtaFeature | null {
  for (const area of areas) {
    if (inMulti(lon, lat, area.polygons, area.bbox)) return area
  }
  const epsilon = 0.00005
  for (const [dx, dy] of [
    [epsilon, 0],
    [-epsilon, 0],
    [0, epsilon],
    [0, -epsilon],
  ] as const) {
    for (const area of areas) {
      if (inMulti(lon + dx, lat + dy, area.polygons, area.bbox)) return area
    }
  }
  return null
}

function bboxOf(multi: Multi): [number, number, number, number] {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const polygon of multi) {
    for (const ring of polygon) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }
  return [minX, minY, maxX, maxY]
}

function distToSeg(p: LonLat, a: LonLat, b: LonLat): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const mag = Math.hypot(dx, dy)
  if (mag === 0) return Math.hypot(p[0] - a[0], p[1] - a[1])
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / mag
}

function simplify(points: LonLat[], epsilon: number): LonLat[] {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack: Array<[number, number]> = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [start, end] = stack.pop()!
    let maxDist = 0
    let idx = -1
    for (let i = start + 1; i < end; i += 1) {
      const dist = distToSeg(points[i], points[start], points[end])
      if (dist > maxDist) {
        maxDist = dist
        idx = i
      }
    }
    if (idx !== -1 && maxDist > epsilon) {
      keep[idx] = 1
      stack.push([start, idx], [idx, end])
    }
  }
  const out: LonLat[] = []
  for (let i = 0; i < points.length; i += 1) if (keep[i]) out.push(points[i])
  return out
}

function csvCell(value: string | number): string {
  const text = String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function hubPath(borough: string, ntaName: string, hubs: Set<string>): string | null {
  const boroughSlug = boroughToSlug(borough)
  const full = neighborhoodToSlug(ntaName)
  const fullPath = `/nyc/${boroughSlug}/${full}/healthy-restaurants`
  if (hubs.has(fullPath)) return fullPath
  const segments = ntaName
    .split(/\s*[-–—]\s*/)
    .map((part) => neighborhoodToSlug(part))
    .filter((slug) => slug && slug !== full)
  const extras = new Set<string>([...segments, ...aliasSlugsForNtaName(ntaName)])
  const paths = [...extras]
    .map((slug) => `/nyc/${boroughSlug}/${slug}/healthy-restaurants`)
    .filter((path) => hubs.has(path))
  return paths.length === 1 ? paths[0] : null
}

async function loadHubs(): Promise<Set<string>> {
  const hubs = new Set<string>()
  for (const borough of ["manhattan", "brooklyn", "queens", "bronx", "staten-island"]) {
    const html = await fetchJsonText(`https://www.eatrealfoodnyc.com/sitemap/boroughs/${borough}`)
    for (const match of html.matchAll(/\/nyc\/[a-z0-9-]+\/[a-z0-9-]+\/healthy-restaurants/g)) {
      hubs.add(match[0])
    }
  }
  console.log(`hubs ${hubs.size}`)
  return hubs
}

async function fetchJsonText(url: string): Promise<string> {
  let last = ""
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "eatrealfoodnyc-research" },
        signal: AbortSignal.timeout(60_000),
      })
      if (response.ok) return await response.text()
      last = `${response.status}`
    } catch (error) {
      last = error instanceof Error ? error.message : String(error)
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt))
  }
  throw new Error(`hub sitemap ${url} ${last}`)
}

interface GeoFeature {
  properties: { nta2020: string; ntaname: string; boroname: string }
  geometry: { type: string; coordinates: Multi }
}

async function main() {
  mkdirSync(CACHE, { recursive: true })
  const view = (await cached("view.json", () => fetchJson(VIEW))) as { rowsUpdatedAt: number }
  const rowsUpdatedAt = new Date(view.rowsUpdatedAt * 1000).toISOString()
  const meta = (await cached("meta.json", () =>
    soda({ $select: "max(record_date) as record_date, max(inspection_date) as inspection_date, count(*) as rows" })
  )) as Row[]
  const recordDate = meta[0].record_date
  const inspectionMax = meta[0].inspection_date
  const fileRows = Number(meta[0].rows)
  console.log("record_date", recordDate, "inspection_max", inspectionMax, "rows", fileRows, "rowsUpdatedAt", rowsUpdatedAt)

  console.log("restaurants")
  const restaurantRows = await cached("restaurants.json", () =>
    sodaAll({
      $select: "camis,boro,count(*) as n",
      $where: WINDOW,
      $group: "camis,boro",
      $order: "camis",
    })
  )
  const boroughByCamis = new Map<string, { borough: string | null; n: number }>()
  for (const row of restaurantRows) {
    const camis = String(row.camis)
    const n = Number(row.n)
    const current = boroughByCamis.get(camis)
    if (!current || n > current.n) boroughByCamis.set(camis, { borough: boroughName(row.boro), n })
  }
  console.log("camis", boroughByCamis.size)

  console.log("pests")
  const pestSets = new Map<string, Set<string>>()
  for (const [name, code] of PESTS) {
    const rows = await cached(`pest-${code}.json`, () =>
      sodaAll({
        $select: "camis",
        $where: `${WINDOW} AND violation_code='${code}'`,
        $group: "camis",
        $order: "camis",
      })
    )
    pestSets.set(name, new Set(rows.map((row) => String(row.camis))))
    console.log(`  ${code} ${name} ${pestSets.get(name)!.size}`)
  }

  console.log("closures")
  const closureRows = await cached("closures.json", () =>
    sodaAll({
      $select: "camis",
      $where: `${WINDOW} AND (action='${CLOSED_ACTION.replace(/'/g, "''")}' OR action='${RECLOSED_ACTION.replace(/'/g, "''")}')`,
      $group: "camis",
      $order: "camis",
    })
  )
  const closed = new Set(closureRows.map((row) => String(row.camis)))
  console.log("  closed camis", closed.size)

  console.log("grades")
  const gradeRows = await cached("grades.json", () =>
    sodaAll({
      $select: "camis,inspection_date,grade,count(*) as n",
      $where: `${WINDOW} AND grade in ('A','B','C')`,
      $group: "camis,inspection_date,grade",
      $order: "camis,inspection_date",
    })
  )
  const latestLetter = new Map<string, "A" | "B" | "C">()
  const latestDay = new Map<string, string>()
  const sameDay = new Map<string, Map<string, number>>()
  for (const row of gradeRows) {
    const camis = String(row.camis)
    const day = String(row.inspection_date).slice(0, 10)
    const grade = String(row.grade).trim().toUpperCase()
    if (grade !== "A" && grade !== "B" && grade !== "C") continue
    const prior = latestDay.get(camis)
    if (!prior || day > prior) {
      latestDay.set(camis, day)
      sameDay.set(camis, new Map([[grade, Number(row.n)]]))
      latestLetter.set(camis, grade)
      continue
    }
    if (day < prior) continue
    const counts = sameDay.get(camis)!
    counts.set(grade, (counts.get(grade) ?? 0) + Number(row.n))
  }
  let conflicts = 0
  for (const [camis, counts] of sameDay) {
    if (counts.size < 2) continue
    conflicts += 1
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))
    latestLetter.set(camis, ranked[0][0] as "A" | "B" | "C")
  }
  console.log("  lettered", latestLetter.size, "same-day conflicts", conflicts)

  console.log("coordinates")
  const coordRows = await cached("coords.json", () =>
    sodaAll({
      $select: "camis,latitude,longitude,count(*) as n",
      $where: `${WINDOW} AND latitude IS NOT NULL AND longitude IS NOT NULL`,
      $group: "camis,latitude,longitude",
      $order: "camis",
    })
  )
  const coordByCamis = new Map<string, { lon: number; lat: number; n: number }>()
  for (const row of coordRows) {
    const camis = String(row.camis)
    const lat = Number(row.latitude)
    const lon = Number(row.longitude)
    const n = Number(row.n)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue
    if (lat < 40.4 || lat > 41 || lon < -74.3 || lon > -73.6) continue
    const current = coordByCamis.get(camis)
    if (!current || n > current.n) coordByCamis.set(camis, { lon, lat, n })
  }
  console.log("  usable coordinate camis", coordByCamis.size, "raw pairs", coordRows.length)

  console.log("ntas")
  const geo = (await cached("nta.geojson", () => fetchJson(`${NTA_GEOJSON}?$limit=300`))) as {
    features: GeoFeature[]
  }
  const areas: NtaFeature[] = geo.features.map((feature) => {
    const polygons = feature.geometry.coordinates
    return {
      code: feature.properties.nta2020,
      name: feature.properties.ntaname,
      borough: feature.properties.boroname,
      polygons,
      bbox: bboxOf(polygons),
    }
  })
  console.log("  features", areas.length)

  const hubs = await cached("hubs.json", async () => [...(await loadHubs())]).then((list) => new Set(list))

  const byNta = new Map<string, PlaceCounts>()
  for (const area of areas) byNta.set(area.code, emptyCounts())
  const byBorough = new Map<string, PlaceCounts>()
  for (const name of BOROUGH_ORDER) byBorough.set(name, emptyCounts())
  const city = emptyCounts()
  const gradeCounts = new Map<string, PlaceCounts>()
  for (const letter of LETTERS) gradeCounts.set(letter, emptyCounts())
  let unplaced = 0
  let missingBorough = 0
  let closedWithPest = 0

  for (const [camis, place] of boroughByCamis) {
    const flags = {
      rats: pestSets.get("rats")!.has(camis),
      mice: pestSets.get("mice")!.has(camis),
      roaches: pestSets.get("roaches")!.has(camis),
      flies: pestSets.get("flies")!.has(camis),
      anyPest: false,
    }
    flags.anyPest = flags.rats || flags.mice || flags.roaches || flags.flies
    addCounts(city, flags)
    if (!place.borough) missingBorough += 1
    else addCounts(byBorough.get(place.borough)!, flags)
    const letter = latestLetter.get(camis)
    if (letter) addCounts(gradeCounts.get(letter)!, flags)
    if (closed.has(camis) && flags.anyPest) closedWithPest += 1
    const coord = coordByCamis.get(camis)
    if (!coord) {
      unplaced += 1
      continue
    }
    const area = locate(coord.lon, coord.lat, areas)
    if (!area) {
      unplaced += 1
      continue
    }
    addCounts(byNta.get(area.code)!, flags)
  }

  const qualifying = areas
    .map((area) => ({ area, counts: byNta.get(area.code)! }))
    .filter((row) => row.counts.inspected >= MIN_NTA)
    .sort((a, b) => {
      const share = b.counts.anyPest / b.counts.inspected - a.counts.anyPest / a.counts.inspected
      if (share !== 0) return share
      if (b.counts.anyPest !== a.counts.anyPest) return b.counts.anyPest - a.counts.anyPest
      return a.area.name.localeCompare(b.area.name)
    })

  console.log("city", city)
  console.log("unplaced", unplaced, "missing borough", missingBorough, "qualifying", qualifying.length)
  console.log("grades", Object.fromEntries([...gradeCounts].map(([k, v]) => [k, v])))
  console.log("closures", closed.size, "with pest", closedWithPest)
  for (const name of BOROUGH_ORDER) {
    const row = byBorough.get(name)!
    console.log(
      name,
      row.inspected,
      percent1(row.anyPest, row.inspected),
      "rats",
      percent1(row.rats, row.inspected),
      "mice",
      percent1(row.mice, row.inspected)
    )
  }
  const show = (row: (typeof qualifying)[number]) =>
    `${row.area.name} ${row.area.borough} ${row.counts.anyPest}/${row.counts.inspected} ${percent1(row.counts.anyPest, row.counts.inspected)} rats ${row.counts.rats} mice ${row.counts.mice}`
  console.log("top", show(qualifying[0]))
  console.log("bottom", show(qualifying[qualifying.length - 1]))
  const byRats = [...qualifying].sort(
    (a, b) => b.counts.rats / b.counts.inspected - a.counts.rats / a.counts.inspected || b.counts.rats - a.counts.rats
  )
  const byMice = [...qualifying].sort(
    (a, b) => b.counts.mice / b.counts.inspected - a.counts.mice / a.counts.inspected || b.counts.mice - a.counts.mice
  )
  console.log("top rats", show(byRats[0]))
  console.log("top mice", show(byMice[0]))

  const cos = Math.cos((40.7 * Math.PI) / 180)
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity
  for (const area of areas) {
    minLon = Math.min(minLon, area.bbox[0])
    minLat = Math.min(minLat, area.bbox[1])
    maxLon = Math.max(maxLon, area.bbox[2])
    maxLat = Math.max(maxLat, area.bbox[3])
  }
  const innerWidth = 760
  const xScale = innerWidth / (maxLon - minLon)
  const yScale = xScale / cos
  const pad = 12
  const width = Math.round(innerWidth + pad * 2)
  const height = Math.round((maxLat - minLat) * yScale + pad * 2)
  const project = (lon: number, lat: number): LonLat => [
    pad + (lon - minLon) * xScale,
    pad + (maxLat - lat) * yScale,
  ]
  const epsilon = 0.8

  let pathPoints = 0
  const mapPaths = areas.map((area) => {
    const counts = byNta.get(area.code)!
    const share = counts.inspected > 0 ? Number(percent1(counts.anyPest, counts.inspected)) : 0
    const bucket =
      counts.inspected < MIN_NTA
        ? "muted"
        : share < 20
          ? "lt20"
          : share < 30
            ? "p20"
            : share < 40
              ? "p30"
              : share < 50
                ? "p40"
                : "p50"
    const commands: string[] = []
    for (const polygon of area.polygons) {
      for (const ring of polygon) {
        const projected = ring.map(([lon, lat]) => project(lon, lat))
        const simple = simplify(projected, epsilon)
        if (simple.length < 4) continue
        pathPoints += simple.length
        const fmt = (n: number) => (Math.round(n * 10) / 10).toString()
        let d = `M${fmt(simple[0][0])} ${fmt(simple[0][1])}`
        for (let i = 1; i < simple.length; i += 1) d += `L${fmt(simple[i][0])} ${fmt(simple[i][1])}`
        commands.push(`${d}Z`)
      }
    }
    const hub = hubPath(area.borough, area.name, hubs)
    return {
      nta2020: area.code,
      ntaname: area.name,
      borough: area.borough,
      d: commands.join(""),
      inspected: counts.inspected,
      anyPest: counts.anyPest,
      share: counts.inspected > 0 ? percent1(counts.anyPest, counts.inspected) : "0.0",
      bucket,
      hubPath: hub,
    }
  })
  console.log("svg points", pathPoints, "view", width, height)

  const neighborhoodRows = qualifying.map(({ area, counts }) => ({
    nta2020: area.code,
    ntaname: area.name,
    borough: area.borough,
    inspected: counts.inspected,
    anyPest: counts.anyPest,
    share: percent1(counts.anyPest, counts.inspected),
    rats: counts.rats,
    mice: counts.mice,
    roaches: counts.roaches,
    flies: counts.flies,
    hubPath: hubPath(area.borough, area.name, hubs),
  }))

  const gradeRowsOut = LETTERS.map((grade) => {
    const counts = gradeCounts.get(grade)!
    return {
      grade,
      restaurants: counts.inspected,
      anyPest: counts.anyPest,
      share: percent1(counts.anyPest, counts.inspected),
      mice: counts.mice,
      rats: counts.rats,
      roaches: counts.roaches,
      flies: counts.flies,
    }
  })

  const boroughRows = BOROUGH_ORDER.map((name) => {
    const counts = byBorough.get(name)!
    return {
      name,
      inspected: counts.inspected,
      anyPest: counts.anyPest,
      share: percent1(counts.anyPest, counts.inspected),
      rats: counts.rats,
      ratsShare: percent1(counts.rats, counts.inspected),
      mice: counts.mice,
      miceShare: percent1(counts.mice, counts.inspected),
      roaches: counts.roaches,
      flies: counts.flies,
    }
  })

  const report = {
    datasetId: "43nn-pn8j",
    ntaDatasetId: "9nt8-h7nd",
    datasetUrl: DATASET_URL,
    ntaDatasetUrl: NTA_URL,
    recordDate,
    recordDateLabel: label(recordDate),
    recordDay: recordDate.slice(0, 10),
    inspectionMax,
    inspectionMaxLabel: label(inspectionMax),
    windowStart: "2025-12-01",
    windowEnd: "2026-11-30",
    windowLabel: "December 1, 2025 through November 30, 2026",
    computedOn: nycToday(),
    fileRows,
    rowsUpdatedAt,
    minNta: MIN_NTA,
    citywide: {
      inspected: city.inspected,
      anyPest: city.anyPest,
      share: percent1(city.anyPest, city.inspected),
      rats: city.rats,
      ratsShare: percent1(city.rats, city.inspected),
      mice: city.mice,
      miceShare: percent1(city.mice, city.inspected),
      roaches: city.roaches,
      roachesShare: percent1(city.roaches, city.inspected),
      flies: city.flies,
      fliesShare: percent1(city.flies, city.inspected),
      unplaced,
      missingBorough,
      qualifyingNtas: qualifying.length,
    },
    grades: gradeRowsOut,
    closures: {
      restaurants: closed.size,
      withPest: closedWithPest,
      share: percent1(closedWithPest, closed.size),
    },
    boroughs: boroughRows,
    neighborhoods: neighborhoodRows,
    topRats: byRats.slice(0, 10).map(({ area, counts }) => ({
      nta2020: area.code,
      ntaname: area.name,
      borough: area.borough,
      inspected: counts.inspected,
      count: counts.rats,
      share: percent1(counts.rats, counts.inspected),
      hubPath: hubPath(area.borough, area.name, hubs),
    })),
    topMice: byMice.slice(0, 10).map(({ area, counts }) => ({
      nta2020: area.code,
      ntaname: area.name,
      borough: area.borough,
      inspected: counts.inspected,
      count: counts.mice,
      share: percent1(counts.mice, counts.inspected),
      hubPath: hubPath(area.borough, area.name, hubs),
    })),
    map: {
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      paths: mapPaths,
    },
  }

  const jsonPath = resolve(ROOT, "src/data/nyc-restaurant-pest-report.json")
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`)
  const csvHeader = "nta2020,ntaname,borough,inspected,any_pest,share,rats,mice,roaches,flies"
  const csvBody = neighborhoodRows
    .map((row) =>
      [row.nta2020, row.ntaname, row.borough, row.inspected, row.anyPest, row.share, row.rats, row.mice, row.roaches, row.flies]
        .map(csvCell)
        .join(",")
    )
    .join("\n")
  const csvPath = resolve(ROOT, "public/data/nyc-restaurant-pest-report.csv")
  mkdirSync(resolve(ROOT, "public/data"), { recursive: true })
  writeFileSync(csvPath, `${csvHeader}\n${csvBody}\n`)
  console.log("wrote", jsonPath, "bytes", JSON.stringify(report).length)
  console.log("wrote", csvPath, "rows", neighborhoodRows.length)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
