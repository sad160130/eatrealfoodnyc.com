/**
 * Official sites that do not resolve to a restaurant page.
 * Checked 13 December 2026: eggsinbusinessnyc.com (http and https, with and
 * without www) returns a Wix "ConnectYourDomain" 404. No other official URL
 * was found. The listing must not link to that address.
 * Applied on read and on ingest so a CSV reload cannot put the dead URL back.
 */
const DEAD_OFFICIAL_HOSTS: Record<string, readonly string[]> = {
  "eggs-in-business": ["eggsinbusinessnyc.com"],
}

function hostOf(website: string): string | null {
  const trimmed = website.trim()
  if (!trimmed) return null
  try {
    return new URL(trimmed).hostname.replace(/^www\./, "").toLowerCase()
  } catch {
    return null
  }
}

/** Null when this listing's stored site is a known dead official URL. */
export function clearedOfficialWebsite(
  slug: string,
  website: string | null | undefined,
): string | null {
  if (!website) return null
  const dead = DEAD_OFFICIAL_HOSTS[slug]
  if (!dead) return website
  const host = hostOf(website)
  if (host && dead.includes(host)) return null
  return website
}
