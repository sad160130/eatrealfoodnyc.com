import { cache } from "react"
import snapshot from "@/data/restaurant-closures.json"
import { prisma } from "@/lib/db"
import {
  CLOSED_ACTION,
  CLOSURES_CACHE_TAG,
  CLOSURES_REVALIDATE_SECONDS,
  DOHMH_SODA_URL,
  RECLOSED_ACTION,
  REOPENED_ACTION,
  applyListingLinks,
  buildClosuresReport,
  type ClosureSourceRow,
  type ClosuresReport,
  type ListingRef,
} from "@/lib/restaurant-closures"

function soqlQuote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

const ACTION_WHERE = `(action=${soqlQuote(CLOSED_ACTION)} OR action=${soqlQuote(RECLOSED_ACTION)} OR action=${soqlQuote(REOPENED_ACTION)})`

async function soda(params: Record<string, string>): Promise<Record<string, string>[]> {
  const url = new URL(DOHMH_SODA_URL)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN
  let lastStatus = ""
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const response = await fetch(url, {
      headers,
      next: { revalidate: CLOSURES_REVALIDATE_SECONDS, tags: [CLOSURES_CACHE_TAG] },
    })
    if (response.ok) return (await response.json()) as Record<string, string>[]
    lastStatus = String(response.status)
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
  }
  throw new Error(`DOHMH closures request failed (${lastStatus})`)
}

function sourceRow(row: Record<string, string>): ClosureSourceRow {
  return {
    camis: row.camis,
    dba: row.dba,
    boro: row.boro,
    inspectionDate: row.inspection_date,
    action: row.action,
    building: row.building,
    street: row.street,
    zipcode: row.zipcode,
    nta: row.nta,
  }
}

export async function fetchClosuresReport(): Promise<ClosuresReport> {
  const meta = await soda({
    $select: "max(record_date) as record_date, max(inspection_date) as inspection_date",
  })
  const recordDate = meta[0]?.record_date
  const inspectionMax = meta[0]?.inspection_date
  if (!recordDate || !inspectionMax) throw new Error("DOHMH closure file returned no record date")
  const rows: ClosureSourceRow[] = []
  const pageSize = 50000
  for (let offset = 0; ; offset += pageSize) {
    const page = await soda({
      $select: "camis,dba,boro,inspection_date,action,building,street,zipcode,max(nta) as nta",
      $group: "camis,dba,boro,inspection_date,action,building,street,zipcode",
      $where: ACTION_WHERE,
      $order: "inspection_date,camis",
      $limit: String(pageSize),
      $offset: String(offset),
    })
    rows.push(...page.map(sourceRow))
    if (page.length < pageSize) break
  }
  return buildClosuresReport(rows, { recordDate, inspectionMax })
}

async function loadPublishedListings(): Promise<ListingRef[]> {
  if (!process.env.DATABASE_URL) return []
  const rows = await prisma.restaurant.findMany({
    where: { is_published: true },
    select: {
      slug: true,
      name: true,
      borough: true,
      address: true,
      neighborhood: true,
      inspection_camis: true,
    },
  })
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    borough: row.borough,
    address: row.address,
    neighborhood: row.neighborhood,
    inspectionCamis: row.inspection_camis,
  }))
}

/** Calendar day of the city file's record_date. The snapshot is only the fallback. */
export async function getClosuresRecordDay(): Promise<string> {
  try {
    const meta = await soda({ $select: "max(record_date) as record_date" })
    const raw = meta[0]?.record_date ?? ""
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error(`Closures record date unavailable (${name})`)
  }
  return snapshot.recordDate.slice(0, 10)
}

/** One Socrata read per render, shared by the page and its metadata. */
export const getClosuresReport = cache(async (): Promise<ClosuresReport> => {
  const [report, listings] = await Promise.all([fetchClosuresReport(), loadPublishedListings()])
  return applyListingLinks(report, listings)
})
