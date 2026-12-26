import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import {
  APPROVE_CLAIM_SQL,
  approveClaim,
  claimIdFromArgs,
  claimProblem,
  featuredPanelNote,
  printableClaim,
  type ClaimRow,
} from "../lib/claim-approval"
import { claimedFeaturedPanelAllowed } from "../lib/owner-conversion"

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
}

const pending: ClaimRow = {
  id: 12,
  restaurant_slug: "dirt-candy",
  restaurant_name: "Dirt Candy",
  content: "Claim\nName: Ada\nEmail: ada@example.com",
  status: "pending",
  created_at: "2026-12-24T12:00:00.000Z",
  is_published: true,
  is_verified: false,
  other_approved_id: null,
}

assert.equal(claimProblem(pending), null)
assert.match(claimProblem(null) ?? "", /No claim/)
assert.match(claimProblem({ ...pending, status: "approved" }) ?? "", /already approved/)
assert.match(claimProblem({ ...pending, is_published: false }) ?? "", /not published/)
assert.match(claimProblem({ ...pending, is_published: null }) ?? "", /missing/)
assert.match(claimProblem({ ...pending, other_approved_id: 7 }) ?? "", /Claim 7/)

assert.equal(claimIdFromArgs([]), undefined)
assert.equal(claimIdFromArgs(["--id", "12", "--apply"]), 12)
assert.equal(claimIdFromArgs(["--id=12"]), 12)
for (const bad of [["--id"], ["--id", "--apply"], ["--id", "0"], ["--id=1.5"], ["--id", "12abc"], ["--id", "99999999999"]]) {
  assert.equal(claimIdFromArgs(bad), null, bad.join(" "))
}

const printed = printableClaim({ ...pending, content: "Name: Ada\u001b[2J\rEmail: x" })
assert.equal(/[\u0000-\u0009\u000b-\u001f]/.test(printed), false, "claim text cannot send control characters")

assert.equal(claimedFeaturedPanelAllowed({ path: "/restaurants/dirt-candy", claimed: true }), true)
assert.match(featuredPanelNote("dirt-candy"), /Featured offer appear/)

// The write itself: pending claims on published listings only, and the publish clock stays put.
assert.match(APPROVE_CLAIM_SQL, /submission_type = 'claim' AND s\.status = 'pending'/)
assert.match(APPROVE_CLAIM_SQL, /AND r\.is_published/)
assert.equal(APPROVE_CLAIM_SQL.includes("updated_at"), false)

async function main() {
  const calls: unknown[][] = []
  const slug = await approveClaim(async (_text, values) => {
    calls.push(values)
    return { rows: [{ slug: "dirt-candy" }] as never[] }
  }, 12)
  assert.equal(slug, "dirt-candy")
  assert.deepEqual(calls, [[12]])
  assert.equal(await approveClaim(async () => ({ rows: [] }), 12), null)

  // Nothing a visitor can reach may approve a claim or set the verified mark.
  for (const folder of ["../app/", "../components/", "../lib/"]) {
    const files = readdirSync(new URL(folder, import.meta.url), { recursive: true }) as string[]
    for (const file of files.filter((name) => /\.tsx?$/.test(name) && name !== "claim-approval.ts")) {
      const source = read(folder + file.split("/").map(encodeURIComponent).join("/"))
      assert.equal(source.includes("claim-approval"), false, `${file} must not import claim approval`)
      assert.equal(/isVerified:\s*true|is_verified\s*=\s*true/.test(source), false, `${file} must not verify a listing`)
    }
  }
  const route = read("../app/api/claim-listing/route.ts")
  assert.match(route, /submission_type: "claim",\s+content,\s+status: "pending"/)

  const script = read("./approve-claim.ts")
  assert.ok(script.indexOf("if (!apply)") < script.indexOf("await approveClaim("), "a dry run stops before the write")
  for (const file of ["../lib/claim-approval.ts", "./approve-claim.ts"]) {
    assert.equal(/[\u2013\u2014]/.test(read(file)), false, file)
  }

  console.log("approve claim tests passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
