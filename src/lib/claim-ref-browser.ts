import {
  CLAIM_REF_COOKIE,
  CLAIM_REF_STORAGE_KEY,
  claimRefCookie,
  clearClaimRefCookie,
  encodeClaimRef,
  normalizeClaimRef,
  resolveClaimRef,
} from "@/lib/claim-ref"

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null
  const parts = document.cookie ? document.cookie.split("; ") : []
  for (const part of parts) {
    const eq = part.indexOf("=")
    if (eq === -1) continue
    if (part.slice(0, eq) === name) return decodeURIComponent(part.slice(eq + 1))
  }
  return null
}

/** Last valid ref replaces the older one. Visitors with no ref write nothing. */
export function persistClaimRef(ref: string, now = Date.now()): string | null {
  const clean = normalizeClaimRef(ref)
  if (!clean) return null
  const encoded = encodeClaimRef(clean, now)
  if (!encoded) return null
  try {
    localStorage.setItem(CLAIM_REF_STORAGE_KEY, encoded)
  } catch {
    // Private mode can reject localStorage. The cookie still carries the ref.
  }
  const cookie = claimRefCookie(clean)
  if (cookie && typeof document !== "undefined") document.cookie = cookie
  return clean
}

export function clearClaimRef(): void {
  try {
    localStorage.removeItem(CLAIM_REF_STORAGE_KEY)
  } catch {
    // Ignore storage failures. The cookie clear below is the other copy.
  }
  if (typeof document !== "undefined") document.cookie = clearClaimRefCookie()
}

export function readClaimRef(now = Date.now()): string | null {
  let storageRaw: string | null = null
  try {
    storageRaw = localStorage.getItem(CLAIM_REF_STORAGE_KEY)
  } catch {
    storageRaw = null
  }
  const resolved = resolveClaimRef({
    storageRaw,
    cookieRaw: readCookie(CLAIM_REF_COOKIE),
    now,
  })
  if (resolved.clear) clearClaimRef()
  return resolved.ref
}
