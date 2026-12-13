/** Supplier attribution on /claim. Any slug matching the pattern is stored. */

export const CLAIM_REF_STORAGE_KEY = "erf_claim_ref"
export const CLAIM_REF_COOKIE = "erf_claim_ref"
export const CLAIM_REF_MAX_AGE_DAYS = 90
export const CLAIM_REF_MAX_AGE_MS = CLAIM_REF_MAX_AGE_DAYS * 24 * 60 * 60 * 1000
export const CLAIM_REF_MAX_AGE_SECONDS = CLAIM_REF_MAX_AGE_DAYS * 24 * 60 * 60

/** Lowercase slug, 1 to 40 characters. Trim only. Uppercase is not folded. */
export const CLAIM_REF_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/

export function normalizeClaimRef(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!CLAIM_REF_PATTERN.test(trimmed)) return null
  return trimmed
}

export function encodeClaimRef(ref: string, at: number): string | null {
  const clean = normalizeClaimRef(ref)
  if (!clean || !Number.isFinite(at)) return null
  return JSON.stringify({ ref: clean, at })
}

export function claimRefCookie(ref: string): string | null {
  const clean = normalizeClaimRef(ref)
  if (!clean) return null
  return `${CLAIM_REF_COOKIE}=${clean}; Max-Age=${CLAIM_REF_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`
}

export function clearClaimRefCookie(): string {
  return `${CLAIM_REF_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
}

export type ResolvedClaimRef = { ref: string | null; clear: boolean }

/**
 * Last-touch ref. A localStorage record older than 90 days is dropped, and the
 * cookie is cleared with it. A missing record falls back to a still-valid cookie.
 */
export function resolveClaimRef(input: {
  storageRaw: string | null
  cookieRaw: string | null
  now: number
}): ResolvedClaimRef {
  if (input.storageRaw) {
    let parsed: unknown
    try {
      parsed = JSON.parse(input.storageRaw)
    } catch {
      parsed = null
    }
    if (parsed && typeof parsed === "object") {
      const record = parsed as { ref?: unknown; at?: unknown }
      const ref = normalizeClaimRef(typeof record.ref === "string" ? record.ref : "")
      const at = typeof record.at === "number" && Number.isFinite(record.at) ? record.at : null
      if (ref && at != null) {
        if (input.now - at >= CLAIM_REF_MAX_AGE_MS) return { ref: null, clear: true }
        return { ref, clear: false }
      }
    }
  }
  return { ref: normalizeClaimRef(input.cookieRaw), clear: false }
}
