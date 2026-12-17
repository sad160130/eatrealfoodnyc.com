import { Resolver } from "node:dns/promises"

export const NEWSLETTER_MX_TIMEOUT_MS = 2_000

export const NEWSLETTER_ROLE_LOCALS = [
  "sales",
  "admin",
  "info",
  "support",
  "contact",
  "noreply",
  "marketing",
  "office",
  "hello",
] as const

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"])

/** US and CA are subscribed. Any other country, including a missing header, is held. */
export function newsletterCountryConfirmed(country: string | null): boolean {
  const code = country?.trim().toUpperCase() ?? ""
  return code === "US" || code === "CA"
}

function localPart(email: string): string {
  return email.split("@")[0]?.split("+")[0]?.trim().toLowerCase() ?? ""
}

function domainPart(email: string): string {
  return email.split("@")[1]?.trim().toLowerCase() ?? ""
}

/** Role inboxes. The match is the local part, ignoring a plus tag. */
export function newsletterRoleLocal(email: string): boolean {
  const local = localPart(email)
  return (NEWSLETTER_ROLE_LOCALS as readonly string[]).includes(local)
}

/** Gmail addresses whose local part has four or more dots. */
export function newsletterGmailDotBomb(email: string): boolean {
  if (!GMAIL_DOMAINS.has(domainPart(email))) return false
  return localPart(email).split(".").length - 1 >= 4
}

/**
 * True when the domain can receive mail, or when the lookup does not answer
 * in time. An empty MX set is a reject. Timeouts and resolver errors fail open.
 */
export async function newsletterDomainHasMx(domain: string, timeoutMs = NEWSLETTER_MX_TIMEOUT_MS): Promise<boolean> {
  const host = domain.trim().toLowerCase()
  if (!host || host.includes(" ") || host.startsWith(".")) return true
  const resolver = new Resolver()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const records = await Promise.race([
      resolver.resolveMx(host),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs)
      }),
    ])
    return records.length > 0
  } catch {
    return true
  } finally {
    if (timer) clearTimeout(timer)
    resolver.cancel()
  }
}
