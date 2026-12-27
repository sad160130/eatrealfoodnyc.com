import { claimedFeaturedPanelAllowed } from "@/lib/owner-conversion"

/**
 * Approving a claim is a person's decision. src/scripts/approve-claim.ts and
 * POST /api/admin/approve-claim use this file. The route requires the cron
 * bearer secret. Do not call it from a public route, a server action, or a
 * component.
 */
export type ClaimQuery = <Row>(text: string, values: unknown[]) => Promise<{ rows: Row[] }>

export interface ClaimRow {
  id: number
  restaurant_slug: string
  restaurant_name: string
  content: string
  status: string
  created_at: Date | string
  is_published: boolean | null
  is_verified: boolean | null
  other_approved_id: number | null
}

const CLAIM_SELECT = `
  SELECT s.id, s.restaurant_slug, s.restaurant_name, s.content, s.status, s.created_at,
    r.is_published, r.is_verified,
    (SELECT MIN(o.id) FROM user_submissions o
      WHERE o.restaurant_slug = s.restaurant_slug
        AND o.submission_type = 'claim' AND o.status = 'approved' AND o.id <> s.id
    ) AS other_approved_id
  FROM user_submissions s
  LEFT JOIN restaurants r ON r.slug = s.restaurant_slug
  WHERE s.submission_type = 'claim'`

/**
 * One statement, so the claim and the listing change together or not at all.
 * Every rule in claimProblem() is checked again here.
 * Leaves restaurants.updated_at alone: that column is the publish clock.
 */
export const APPROVE_CLAIM_SQL = `
  WITH claim AS (
    SELECT s.id, r.id AS restaurant_id
    FROM user_submissions s
    JOIN restaurants r ON r.slug = s.restaurant_slug AND r.is_published
    WHERE s.id = $1 AND s.submission_type = 'claim' AND s.status = 'pending'
      AND NOT EXISTS (
        SELECT 1 FROM user_submissions o
        WHERE o.restaurant_slug = s.restaurant_slug
          AND o.submission_type = 'claim' AND o.status = 'approved'
      )
    FOR UPDATE
  ), listing AS (
    UPDATE restaurants r SET is_verified = true
    FROM claim WHERE r.id = claim.restaurant_id
    RETURNING r.slug
  ), approved AS (
    UPDATE user_submissions s SET status = 'approved'
    FROM claim WHERE s.id = claim.id
    RETURNING s.id
  )
  SELECT approved.id, listing.slug FROM approved, listing`

export async function listPendingClaims(query: ClaimQuery): Promise<ClaimRow[]> {
  return (await query<ClaimRow>(`${CLAIM_SELECT} AND s.status = 'pending' ORDER BY s.created_at, s.id`, [])).rows
}

export async function findClaim(query: ClaimQuery, id: number): Promise<ClaimRow | null> {
  return (await query<ClaimRow>(`${CLAIM_SELECT} AND s.id = $1`, [id])).rows[0] ?? null
}

/** Why a claim cannot be approved, or null when it can. */
export function claimProblem(claim: ClaimRow | null): string | null {
  if (!claim) return "No claim has that id."
  if (claim.status !== "pending") return `This claim is already ${claim.status}.`
  if (!claim.is_published) return "The listing is missing or not published."
  if (claim.other_approved_id !== null) {
    return `Claim ${claim.other_approved_id} is already approved for this listing.`
  }
  return null
}

/** Returns the listing slug, or null when nothing was changed. */
export async function approveClaim(query: ClaimQuery, id: number): Promise<string | null> {
  return (await query<{ slug: string }>(APPROVE_CLAIM_SQL, [id])).rows[0]?.slug ?? null
}

/** `--id 12` or `--id=12`. Undefined when absent, null when it is not a whole number. */
export function claimIdFromArgs(args: string[]): number | null | undefined {
  const at = args.findIndex((arg) => arg === "--id" || arg.startsWith("--id="))
  if (at === -1) return undefined
  const raw = args[at] === "--id" ? args[at + 1] ?? "" : args[at].slice("--id=".length)
  const id = /^\d+$/.test(raw) ? Number(raw) : 0
  return id > 0 && id <= 2_147_483_647 ? id : null
}

/** Claim text comes from the public form, so drop terminal control characters. */
export function printableClaim(claim: ClaimRow): string {
  const content = claim.content.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, " ")
  return [
    `Claim ${claim.id} | ${claim.restaurant_name} | /restaurants/${claim.restaurant_slug}`,
    `Received: ${new Date(claim.created_at).toISOString()}`,
    ...content.split("\n").map((line) => `  ${line}`),
  ].join("\n")
}

export function featuredPanelNote(slug: string): string {
  return claimedFeaturedPanelAllowed({ path: `/restaurants/${slug}`, claimed: true })
    ? "The Verified mark and the Featured offer appear when the page next refreshes, within 24 hours."
    : "The Verified mark appears within 24 hours. The Featured offer stays hidden on this page while its CTR test is on."
}
