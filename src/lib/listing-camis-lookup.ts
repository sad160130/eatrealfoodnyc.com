import { cache } from "react"
import { pinnedCamisForSlug } from "@/config/dohmh-camis-pins"
import {
  addressKeyFromDohmh,
  addressKeyFromListing,
  normalizePlaceName,
} from "@/lib/dohmh-grade"
import { fetchSodaJson } from "@/lib/soda-fetch"
import { listingDohmhFactsAllowed } from "@/lib/listing-dohmh-facts"

const LOOKUP_LIMIT = 200

function storedCamis(value: string | null | undefined): string | null {
  const id = value?.trim() ?? ""
  return /^\d{1,12}$/.test(id) ? id : null
}

function textField(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim()
    return trimmed ? trimmed : null
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

export function listingNamesAgree(listingName: string, dba: string): boolean {
  const left = normalizePlaceName(listingName)
  const right = normalizePlaceName(dba)
  if (!left || !right) return false
  if (left === right || left.includes(right) || right.includes(left)) return true
  const leftSquash = left.replace(/ /g, "")
  const rightSquash = right.replace(/ /g, "")
  if (leftSquash.length >= 4 && rightSquash.length >= 4 && (leftSquash === rightSquash || leftSquash.includes(rightSquash) || rightSquash.includes(leftSquash))) {
    return true
  }
  const leftTokens = new Set(left.split(" ").filter((token) => token.length > 2))
  const rightTokens = new Set(right.split(" ").filter((token) => token.length > 2))
  if (leftTokens.size === 0 || rightTokens.size === 0) return false
  let shared = 0
  for (const token of leftTokens) if (rightTokens.has(token)) shared += 1
  return shared / Math.min(leftTokens.size, rightTokens.size) >= 0.5
}

function uniqueCamis(ids: string[]): string | null {
  const unique = [...new Set(ids)]
  return unique.length === 1 ? unique[0] : null
}

async function sodaRows(where: string): Promise<unknown[]> {
  try {
    const json = await fetchSodaJson({
      params: {
        $select: "camis,dba,building,street,zipcode",
        $where: where,
        $group: "camis,dba,building,street,zipcode",
        $limit: String(LOOKUP_LIMIT),
      },
      revalidateSeconds: 86_400,
      timeoutMs: 20_000,
      label: "listing camis lookup",
      logEvent: "listing_camis_lookup_retry",
    })
    return Array.isArray(json) ? json : []
  } catch {
    return []
  }
}

function rowCamis(row: unknown): string | null {
  if (!row || typeof row !== "object") return null
  return storedCamis(textField((row as Record<string, unknown>).camis))
}

/**
 * Read-only CAMIS for a listing. Stored CAMIS and reviewed pins win.
 * Otherwise match NYC Open Data 43nn-pn8j by address key plus name, then
 * by ZIP plus a unique agreeing name. Nothing is written to Postgres.
 */
export const resolveListingCamis = cache(async (input: {
  slug?: string | null
  camis?: string | null
  name: string
  address?: string | null
}): Promise<string | null> => {
  const stored = storedCamis(input.camis)
  if (stored) return stored
  if (!listingDohmhFactsAllowed(input.slug)) return null
  const pinned = storedCamis(pinnedCamisForSlug(input.slug))
  if (pinned) return pinned

  const address = input.address ?? ""
  const zip = address.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1] ?? null
  const building = address.trim().match(/^(\d+[\w-]*)/)?.[1] ?? null
  const listingKey = addressKeyFromListing(address)
  if (zip && building) {
    const rows = await sodaRows(`zipcode='${zip}' AND building='${building.replace(/'/g, "''")}'`)
    const addressHits: string[] = []
    for (const row of rows) {
      if (!row || typeof row !== "object") continue
      const record = row as Record<string, unknown>
      const camis = rowCamis(row)
      const dba = textField(record.dba)
      if (!camis || !dba || !listingNamesAgree(input.name, dba)) continue
      const cityKey = addressKeyFromDohmh({
        building: textField(record.building),
        street: textField(record.street),
        zip: textField(record.zipcode),
      })
      if (listingKey && cityKey && listingKey === cityKey) addressHits.push(camis)
    }
    const matched = uniqueCamis(addressHits)
    if (matched) return matched
  }

  if (!zip) return null
  const token = normalizePlaceName(input.name).split(" ").find((part) => part.length > 2)
  if (!token) return null
  const rows = await sodaRows(`zipcode='${zip}' AND upper(dba) like '%${token.replace(/'/g, "''").toUpperCase()}%'`)
  const nameHits: string[] = []
  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const camis = rowCamis(row)
    const dba = textField((row as Record<string, unknown>).dba)
    if (camis && dba && listingNamesAgree(input.name, dba)) nameHits.push(camis)
  }
  return uniqueCamis(nameHits)
})
