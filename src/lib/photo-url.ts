import { WEEKLY_PICKS_EXCLUDED_SLUGS, weeklyPicksExcluded } from "@/lib/weekly-grade-a-picks"

const GOOGLE_USER_CONTENT = "googleusercontent.com"

function isGoogleUserContentHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "")
  return host === GOOGLE_USER_CONTENT || host.endsWith(`.${GOOGLE_USER_CONTENT}`)
}

/**
 * Photo URL safe to put in HTML. Google user content hosts are dropped:
 * those Places URLs answer 400 and 403. Empty and unparseable values are
 * dropped. A root-relative owner photo and any other http(s) host are returned
 * unchanged.
 */
export function usablePhotoUrl(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed

  let parsed: URL
  try {
    parsed = trimmed.startsWith("//") ? new URL(`https:${trimmed}`) : new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null
  if (isGoogleUserContentHost(parsed.hostname)) return null
  return trimmed
}

/**
 * Head tags and JSON-LD on the CTR listings keep the stored photo.
 * Every other listing uses usablePhotoUrl.
 */
export function listingRecordPhoto(
  slug: string | null | undefined,
  photo: string | null | undefined,
): string | null {
  if (weeklyPicksExcluded(slug)) return photo ? photo : null
  return usablePhotoUrl(photo)
}

export function withUsablePhoto<T extends object>(restaurant: T): T {
  if (!("photo" in restaurant)) return restaurant
  const current = restaurant.photo
  const photo = usablePhotoUrl(typeof current === "string" ? current : null)
  if ((typeof current === "string" ? current : null) === photo) return restaurant
  return { ...restaurant, photo }
}

/**
 * The layout photo hint stays on the CTR listings and the two guides in
 * WEEKLY_PICKS_EXCLUDED_SLUGS. Other pages no longer request that host.
 */
export function keepsGooglePhotoHint(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  const path = pathname.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/"
  for (const slug of WEEKLY_PICKS_EXCLUDED_SLUGS) {
    if (path === `/restaurants/${slug}` || path === `/guides/${slug}`) return true
  }
  return false
}
