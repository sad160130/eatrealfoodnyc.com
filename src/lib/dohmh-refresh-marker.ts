import { getCache } from "@vercel/functions"

export interface DohmhRefreshMarker {
  alreadyRan(utcDate: string): Promise<boolean>
  markRan(utcDate: string): Promise<void>
}

/** UTC calendar day the cron uses to decide "already ran today". */
export function dohmhRefreshUtcDate(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/**
 * Seconds from `now` until the next UTC midnight.
 * The catch-up at 16:00 UTC must still see a marker written at 12:00 UTC,
 * and tomorrow's catch-up must not see it.
 */
export function dohmhRefreshMarkerTtlSeconds(now = new Date()): number {
  const nextMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  const seconds = Math.ceil((nextMidnight - now.getTime()) / 1000)
  if (!Number.isFinite(seconds)) return 60
  return Math.min(86_400, Math.max(60, seconds))
}

const NAMESPACE = "dohmh-refresh"

function markerKey(utcDate: string): string {
  return `ok:${utcDate}`
}

/**
 * Same-day success flag for the 16:00 UTC catch-up.
 *
 * There is no row in the database for this. Inspection writes leave
 * `updated_at` alone (that column is the publish clock), so the newest
 * restaurant timestamp is not a refresh marker.
 *
 * Vercel Runtime Cache is regional and can miss or be evicted. A miss runs
 * the refresh again. The grade and latest-inspection updates are idempotent:
 * a replay changes zero rows when the values already match.
 * Outside Vercel there is no shared cache, so the catch-up runs.
 */
export const runtimeDohmhRefreshMarker: DohmhRefreshMarker = {
  async alreadyRan(utcDate) {
    if (process.env.VERCEL !== "1") return false
    try {
      const value = await getCache({ namespace: NAMESPACE }).get(markerKey(utcDate))
      return value === utcDate
    } catch {
      return false
    }
  },
  async markRan(utcDate) {
    if (process.env.VERCEL !== "1") return
    await getCache({ namespace: NAMESPACE }).set(markerKey(utcDate), utcDate, {
      ttl: dohmhRefreshMarkerTtlSeconds(),
      name: "dohmh-refresh-ok",
    })
  },
}
