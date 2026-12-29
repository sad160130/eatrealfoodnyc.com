import { revalidatePath, revalidateTag } from "next/cache"
import { pinnedCamisIds } from "@/config/dohmh-camis-pins"
import { cronAuthorized } from "@/lib/compliance-weekly"
import { prisma } from "@/lib/db"
import { applyInspectionWrites, applyLatestInspectionWrites } from "@/lib/dohmh-refresh-db"
import {
  dohmhRefreshUtcDate,
  runtimeDohmhRefreshMarker,
  type DohmhRefreshMarker,
} from "@/lib/dohmh-refresh-marker"
import { inspectionRefreshPaths } from "@/lib/inspection-revalidate"
import { CLOSURES_CACHE_TAG, CLOSURES_CSV_PATH, closurePagePaths } from "@/lib/restaurant-closures"
import { CLOSURE_STATUS_CACHE_TAG } from "@/lib/closure-status"
import {
  DOHMH_CRON_MAX_ROWS,
  DOHMH_CRON_PAGE_SIZE,
  dohmhPinnedCamisWhere,
  fetchDohmhInspections,
  runDohmhRefresh,
  type DohmhRefreshResult,
} from "@/lib/dohmh-refresh"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
/**
 * Hobby and Pro both allow 300 seconds. The pull is the last 14 days, paged,
 * plus one query for reviewed CAMIS pins, and writes go out in batches of 50.
 */
export const maxDuration = 300

const RESTAURANT_SELECT = {
  id: true,
  slug: true,
  name: true,
  borough: true,
  address: true,
  inspection_grade: true,
  inspection_score: true,
  inspection_date: true,
  inspection_camis: true,
  inspection_attribution: true,
  latest_inspection_date: true,
  latest_inspection_score: true,
  latest_inspection_type: true,
} as const

async function defaultRun(options: { dry: boolean }): Promise<DohmhRefreshResult> {
  const token = process.env.DOHMH_APP_TOKEN
  const pins = pinnedCamisIds()
  return runDohmhRefresh({
    dry: options.dry,
    fetchInspections: (since) =>
      fetchDohmhInspections({
        since,
        token: token || undefined,
        pageSize: DOHMH_CRON_PAGE_SIZE,
        maxRows: DOHMH_CRON_MAX_ROWS,
        recordDate: true,
        includeUngraded: true,
      }),
    fetchPinnedInspections: pins.length === 0
      ? undefined
      : () =>
          fetchDohmhInspections({
            where: dohmhPinnedCamisWhere(pins),
            token: token || undefined,
            pageSize: DOHMH_CRON_PAGE_SIZE,
            maxRows: DOHMH_CRON_MAX_ROWS,
          }),
    loadRestaurants: () => prisma.restaurant.findMany({ select: RESTAURANT_SELECT }),
    applyWrites: applyInspectionWrites,
    applyLatestWrites: applyLatestInspectionWrites,
  })
}

function revalidateInspectionPages(result: DohmhRefreshResult) {
  for (const path of inspectionRefreshPaths(result)) {
    revalidatePath(path, "page")
  }
  for (const path of closurePagePaths(result.dryRun)) {
    revalidatePath(path, "page")
  }
  if (!result.dryRun) {
    revalidatePath(CLOSURES_CSV_PATH)
    revalidateTag(CLOSURES_CACHE_TAG, "max")
    revalidateTag(CLOSURE_STATUS_CACHE_TAG, "max")
  }
}

export async function handleDohmhRefreshCron(
  request: Request,
  run: (options: { dry: boolean }) => Promise<DohmhRefreshResult> = defaultRun,
  revalidate: (result: DohmhRefreshResult) => void | Promise<void> = revalidateInspectionPages,
  marker: DohmhRefreshMarker = runtimeDohmhRefreshMarker
): Promise<Response> {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 })
  }
  const url = new URL(request.url)
  const dry = url.searchParams.get("dry") === "1"
  const catchup = url.searchParams.get("catchup") === "1"
  const utcDate = dohmhRefreshUtcDate()
  if (catchup && !dry) {
    let alreadyRan = false
    try {
      alreadyRan = await marker.alreadyRan(utcDate)
    } catch {
      alreadyRan = false
    }
    if (alreadyRan) {
      console.info(JSON.stringify({ event: "dohmh_refresh_skip", reason: "already_ran_today" }))
      return Response.json({ ok: true, skipped: true, reason: "already_ran_today" })
    }
  }
  try {
    const result = await run({ dry })
    try {
      await revalidate(result)
    } catch (error) {
      const name = error instanceof Error ? error.name : "Error"
      const raw = error instanceof Error ? error.message : ""
      const message = raw.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[redacted]").slice(0, 160)
      console.error(`DOHMH page revalidation failed (${name}${message ? `: ${message}` : ""})`)
    }
    if (!dry) {
      try {
        await marker.markRan(utcDate)
      } catch (error) {
        const raw = error instanceof Error ? error.message : "marker failed"
        const message = raw.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[redacted]").slice(0, 160)
        console.error(JSON.stringify({ event: "dohmh_refresh_marker_failed", message }))
      }
    }
    console.info(JSON.stringify({ event: "dohmh_refresh", ...(catchup ? { catchup: true } : {}), ...result }))
    return Response.json({ ok: true, ...result })
  } catch (error) {
    const message = error instanceof Error ? error.message : "refresh failed"
    console.error(JSON.stringify({ event: "dohmh_refresh_failed", message }))
    return Response.json({ error: "refresh failed" }, { status: 500 })
  }
}

export async function GET(request: Request) {
  return handleDohmhRefreshCron(request)
}
