/**
 * Approve a listing claim after a person has checked it.
 *
 * With no arguments, prints the pending claims. With --id, prints one claim.
 * Dry-run by default. Nothing is written unless --apply is passed.
 * --apply marks the claim approved and sets restaurants.is_verified, which
 * shows the Verified mark and the Featured offer on that listing.
 * After the write it emails the claimant when an address is on the claim.
 * It does not change a grade, a ranking, or a partner label.
 *
 *   npx tsx src/scripts/approve-claim.ts
 *   npx tsx src/scripts/approve-claim.ts --id 12
 *   npx tsx src/scripts/approve-claim.ts --id 12 --apply
 *
 * Before --apply, confirm the person works there. Call the phone number on the
 * listing, not the number in the claim.
 */
import * as path from "path"
import dotenv from "dotenv"
import pg from "pg"
import {
  approveClaim,
  claimIdFromArgs,
  claimProblem,
  featuredPanelNote,
  findClaim,
  listPendingClaims,
  printableClaim,
  type ClaimQuery,
} from "../lib/claim-approval"
import { claimantEmailFromContent, notifyClaimApproved } from "../lib/claim-approval-mail"

dotenv.config({ path: path.join(process.cwd(), ".env.local") })
dotenv.config({ path: path.join(process.cwd(), ".env") })

async function run(query: ClaimQuery, args: string[]) {
  const apply = args.includes("--apply")
  const id = claimIdFromArgs(args)
  if (id === null) throw new Error("--id needs a claim number.")

  if (id === undefined) {
    if (apply) throw new Error("--apply needs --id. Claims are approved one at a time.")
    const claims = await listPendingClaims(query)
    console.log(`Pending claims: ${claims.length}`)
    for (const claim of claims) console.log(`\n${printableClaim(claim)}`)
    return
  }

  const claim = await findClaim(query, id)
  if (claim) console.log(`${printableClaim(claim)}\n`)
  const problem = claimProblem(claim)
  if (problem || !claim) throw new Error(problem ?? "No claim has that id.")

  if (!apply) {
    console.log("Dry run only. Re-run with --apply to approve this claim.")
    return
  }
  const slug = await approveClaim(query, id)
  if (!slug) throw new Error("Nothing was changed. The claim or listing changed while this ran.")
  console.log(`Approved claim ${id}. /restaurants/${slug} is now verified.`)
  console.log(featuredPanelNote(slug))
  const to = claimantEmailFromContent(claim.content)
  if (!to) {
    console.log("No claimant email on this claim. Approval mail was not sent.")
    return
  }
  const email = await notifyClaimApproved({
    to,
    restaurantName: claim.restaurant_name,
    restaurantSlug: slug,
  })
  console.log(`Approval email: ${email}`)
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.")
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    ssl: { rejectUnauthorized: false },
  })
  try {
    await run((text, values) => pool.query(text, values), process.argv.slice(2))
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "approve claim failed")
  process.exit(1)
})
