import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { verifyNewsletterToken } from "@/lib/newsletter-token"

export type NewsletterConfirmView =
  | { kind: "invalid" }
  | { kind: "expired" }
  | { kind: "missing" }
  | { kind: "error" }
  | { kind: "confirmed" }
  | { kind: "pending"; token: string }

export type NewsletterSubscriberRow = {
  status: "row"
  confirmed: boolean
  unsubscribedAt: Date | null
}

export type NewsletterSubscriberRead =
  | NewsletterSubscriberRow
  | { status: "missing" }
  | { status: "error" }

let loggedColumnsMissing = false

export function resetNewsletterColumnLogForTests(): void {
  loggedColumnsMissing = false
}

export function isNewsletterColumnMissing(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2022"
}

export function logNewsletterColumnsMissing(): void {
  if (loggedColumnsMissing) return
  loggedColumnsMissing = true
  console.info(JSON.stringify({ event: "newsletter_columns_missing" }))
}

function isDuplicateEmail(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false
  if (error.code === "P2002") return true
  if (error.code !== "P2010") return false
  const meta = error.meta
  if (meta && typeof meta === "object" && "code" in meta && (meta as { code?: unknown }).code === "23505") return true
  return error.message.includes("23505") || error.message.includes("newsletter_subscribers_email_key")
}

async function withNewsletterColumns<T>(run: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    if (!isNewsletterColumnMissing(error)) throw error
    logNewsletterColumnsMissing()
    return fallback()
  }
}

/** Addresses that must never receive the weekly issue. */
export const NEWSLETTER_NEVER_MAIL_IDS = [
  4, 5, 14, 15, 17, 18, 20, 21, 23, 24, 25, 27, 28, 32, 33, 39, 40, 41, 43, 44, 47, 48, 50, 54, 55, 56, 57, 58, 61, 62, 65, 67, 68,
] as const

/** Held for review. They are also left out of the weekly send. */
export const NEWSLETTER_HOLD_IDS = [34, 42, 52] as const

const NEWSLETTER_SUPPRESSED_IDS = new Set<number>([...NEWSLETTER_NEVER_MAIL_IDS, ...NEWSLETTER_HOLD_IDS])

export function newsletterMailingEmails(rows: Array<{ id: number; email: string }>): string[] {
  return rows.filter((row) => !NEWSLETTER_SUPPRESSED_IDS.has(row.id)).map((row) => row.email)
}

/**
 * Confirmed readers who have not unsubscribed, minus the never-mail and hold ids.
 * Before the timestamp columns exist, this is every confirmed row except those ids.
 */
export async function loadMailingNewsletterEmails(orderBy: "id" | "created_at" = "id"): Promise<string[]> {
  const order = orderBy === "id" ? { id: "asc" as const } : { created_at: "asc" as const }
  return withNewsletterColumns(
    async () => {
      const rows = await prisma.newsletterSubscriber.findMany({
        where: { confirmed: true, unsubscribed_at: null },
        select: { id: true, email: true },
        orderBy: order,
      })
      return newsletterMailingEmails(rows)
    },
    async () => {
      const rows = await prisma.newsletterSubscriber.findMany({
        where: { confirmed: true },
        select: { id: true, email: true },
        orderBy: order,
      })
      return newsletterMailingEmails(rows)
    }
  )
}

export async function loadUnconfirmedNewsletterRows(): Promise<
  Array<{ email: string; confirmed: boolean; createdAt: Date; unsubscribedAt: Date | null }>
> {
  return withNewsletterColumns(
    async () => {
      const rows = await prisma.newsletterSubscriber.findMany({
        where: { confirmed: false, unsubscribed_at: null },
        select: { email: true, confirmed: true, created_at: true, unsubscribed_at: true },
        orderBy: { created_at: "asc" },
      })
      return rows.map((row) => ({
        email: row.email,
        confirmed: row.confirmed,
        createdAt: row.created_at,
        unsubscribedAt: row.unsubscribed_at,
      }))
    },
    async () => {
      const rows = await prisma.newsletterSubscriber.findMany({
        where: { confirmed: false },
        select: { email: true, confirmed: true, created_at: true },
        orderBy: { created_at: "asc" },
      })
      return rows.map((row) => ({
        email: row.email,
        confirmed: row.confirmed,
        createdAt: row.created_at,
        unsubscribedAt: null,
      }))
    }
  )
}

/** Read only. A GET confirm must not call the write below. */
export async function readNewsletterSubscriber(email: string): Promise<NewsletterSubscriberRead> {
  try {
    return await withNewsletterColumns(
      async () => {
        const row = await prisma.newsletterSubscriber.findUnique({
          where: { email },
          select: { confirmed: true, unsubscribed_at: true },
        })
        if (!row) return { status: "missing" }
        return { status: "row", confirmed: row.confirmed, unsubscribedAt: row.unsubscribed_at }
      },
      async () => {
        const row = await prisma.newsletterSubscriber.findUnique({
          where: { email },
          select: { confirmed: true },
        })
        if (!row) return { status: "missing" }
        return { status: "row", confirmed: row.confirmed, unsubscribedAt: null }
      }
    )
  } catch {
    console.error("newsletter confirm lookup failed")
    return { status: "error" }
  }
}

export async function loadNewsletterConfirmView(
  token: string,
  read: (email: string) => Promise<NewsletterSubscriberRead> = readNewsletterSubscriber
): Promise<NewsletterConfirmView> {
  const verified = verifyNewsletterToken(token, { purpose: "confirm" })
  if (!verified.ok) return { kind: verified.reason === "expired" ? "expired" : "invalid" }
  const row = await read(verified.email)
  if (row.status === "missing") return { kind: "missing" }
  if (row.status === "error") return { kind: "error" }
  if (row.confirmed && row.unsubscribedAt == null) return { kind: "confirmed" }
  return { kind: "pending", token: token.trim() }
}

export function newsletterConfirmWrite(
  row: { confirmedAt: Date | null; unsubscribedAt: Date | null },
  now: Date
): { confirmed: true; confirmed_at?: Date; unsubscribed_at?: null } {
  const data: { confirmed: true; confirmed_at?: Date; unsubscribed_at?: null } = { confirmed: true }
  if (row.confirmedAt == null) data.confirmed_at = now
  if (row.unsubscribedAt != null) data.unsubscribed_at = null
  return data
}

export function newsletterUnsubscribeWrite(now: Date): { unsubscribed_at: Date } {
  return { unsubscribed_at: now }
}

/**
 * Confirm POST. Sets confirmed and confirmed_at when it is still null.
 * A fresh confirmation after an unsubscribe clears unsubscribed_at.
 * If the new columns are missing, sets confirmed and leaves the row otherwise.
 */
export async function confirmNewsletterSubscriber(email: string): Promise<"confirmed" | "missing" | "error"> {
  try {
    const row = await prisma.newsletterSubscriber.findUnique({
      where: { email },
      select: { confirmed_at: true, unsubscribed_at: true },
    })
    if (!row) return "missing"
    await prisma.newsletterSubscriber.updateMany({
      where: { email },
      data: newsletterConfirmWrite(
        { confirmedAt: row.confirmed_at, unsubscribedAt: row.unsubscribed_at },
        new Date()
      ),
    })
    return "confirmed"
  } catch (error) {
    if (!isNewsletterColumnMissing(error)) {
      console.error("newsletter confirm failed")
      return "error"
    }
    logNewsletterColumnsMissing()
    try {
      const updated = await prisma.newsletterSubscriber.updateMany({
        where: { email },
        data: { confirmed: true },
      })
      return updated.count > 0 ? "confirmed" : "missing"
    } catch {
      console.error("newsletter confirm failed")
      return "error"
    }
  }
}

export async function confirmNewsletterFromToken(
  token: string,
  confirm: (email: string) => Promise<"confirmed" | "missing" | "error"> = confirmNewsletterSubscriber
): Promise<"confirmed" | "missing" | "error" | "invalid" | "expired"> {
  const verified = verifyNewsletterToken(token, { purpose: "confirm" })
  if (!verified.ok) return verified.reason === "expired" ? "expired" : "invalid"
  return confirm(verified.email)
}

/**
 * Record an unsubscribe without clearing confirmed.
 * If the column is missing, keep the previous confirmed=false behavior, and
 * delete only when that update also fails, so the address is still removed
 * from the next send. Any other failure does not delete the row.
 */
export async function unsubscribeNewsletterSubscriber(email: string): Promise<"removed" | "error"> {
  try {
    await prisma.newsletterSubscriber.updateMany({
      where: { email },
      data: newsletterUnsubscribeWrite(new Date()),
    })
    return "removed"
  } catch (error) {
    if (!isNewsletterColumnMissing(error)) {
      console.error("newsletter unsubscribe failed")
      return "error"
    }
    logNewsletterColumnsMissing()
    try {
      await prisma.newsletterSubscriber.updateMany({
        where: { email },
        data: { confirmed: false },
      })
      return "removed"
    } catch {
      try {
        await prisma.newsletterSubscriber.deleteMany({ where: { email } })
        return "removed"
      } catch {
        console.error("newsletter unsubscribe failed")
        return "error"
      }
    }
  }
}

export async function insertNewsletterSubscriber(input: {
  email: string
  sourcePath: string
  /** New signups are confirmed. A non-US/CA hold passes false. */
  confirmed?: boolean
}): Promise<"created" | "duplicate" | "failed"> {
  const confirmed = input.confirmed !== false
  try {
    await prisma.newsletterSubscriber.create({
      data: {
        email: input.email,
        source_path: input.sourcePath,
        confirmed,
      },
      select: { id: true },
    })
    return "created"
  } catch (error) {
    if (isDuplicateEmail(error)) return "duplicate"
    if (!isNewsletterColumnMissing(error)) {
      console.error(JSON.stringify({
        event: "newsletter_signup_failed",
        errorName: error instanceof Error ? error.name : "Error",
        code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null,
      }))
      return "failed"
    }
    logNewsletterColumnsMissing()
    try {
      await prisma.$executeRaw`
        INSERT INTO "newsletter_subscribers" ("email", "source_path", "confirmed")
        VALUES (${input.email}, ${input.sourcePath}, ${confirmed})
      `
      return "created"
    } catch (rawError) {
      if (isDuplicateEmail(rawError)) return "duplicate"
      console.error(JSON.stringify({
        event: "newsletter_signup_failed",
        errorName: rawError instanceof Error ? rawError.name : "Error",
        code: rawError instanceof Prisma.PrismaClientKnownRequestError ? rawError.code : null,
      }))
      return "failed"
    }
  }
}
