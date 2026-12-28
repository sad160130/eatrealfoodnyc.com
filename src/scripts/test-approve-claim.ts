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
import {
  CLAIM_APPROVED_SUBJECT,
  CLAIM_BADGE_URL,
  CLAIM_PARTNER_URL,
  claimApprovedEmailText,
  claimantEmailFromContent,
} from "../lib/claim-approval-mail"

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
assert.equal(
  claimedFeaturedPanelAllowed({ path: "/restaurants/dirt-candy", claimed: true, partnerStatus: "partner" }),
  false
)
assert.equal(
  claimedFeaturedPanelAllowed({ path: "/restaurants/dirt-candy", claimed: true, partnerStatus: "sponsored" }),
  false
)
assert.match(featuredPanelNote("dirt-candy"), /Featured offer appear/)

assert.equal(claimantEmailFromContent(pending.content), "ada@example.com")
assert.equal(claimantEmailFromContent("Claim\nName: Ada"), null)
assert.equal(claimantEmailFromContent("Email: not-an-email"), null)
const approvedMail = claimApprovedEmailText({ restaurantName: "Dirt Candy", restaurantSlug: "dirt-candy" })
assert.match(approvedMail, /listing is verified|now verified/)
assert.match(approvedMail, /Claiming is free/)
assert.match(approvedMail, /does not change your NYC Department of Health grade or your place in the directory/)
assert.equal(approvedMail.includes(CLAIM_BADGE_URL), true)
assert.equal(approvedMail.includes(CLAIM_PARTNER_URL), true)
assert.match(approvedMail, /\$49\/month/)
assert.match(approvedMail, /First 10/)
assert.equal(/[\u2013\u2014]/.test(approvedMail), false, "approval email has no em or en dash")
assert.equal(/[\u2013\u2014]/.test(CLAIM_APPROVED_SUBJECT), false)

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
  // The admin route is the one exception, and it stays behind the cron bearer secret.
  for (const folder of ["../app/", "../components/", "../lib/"]) {
    const files = readdirSync(new URL(folder, import.meta.url), { recursive: true }) as string[]
    for (const file of files.filter((name) => /\.tsx?$/.test(name) && name !== "claim-approval.ts")) {
      const source = read(folder + file.split("/").map(encodeURIComponent).join("/"))
      const adminRoute = file === "api/admin/approve-claim/route.ts" || file.endsWith("api/admin/approve-claim/route.ts")
      if (!adminRoute) {
        assert.equal(source.includes("claim-approval"), false, `${file} must not import claim approval`)
      }
      assert.equal(/isVerified:\s*true|is_verified\s*=\s*true/.test(source), false, `${file} must not verify a listing`)
    }
  }
  const route = read("../app/api/claim-listing/route.ts")
  assert.match(route, /submission_type: "claim",\s+content,\s+status: "pending"/)

  const adminRoute = read("../app/api/admin/approve-claim/route.ts")
  assert.match(adminRoute, /cronAuthorized/)
  assert.match(adminRoute, /CRON_SECRET/)
  assert.match(adminRoute, /approveClaim/)
  assert.match(adminRoute, /notifyClaimApproved/)
  assert.equal(adminRoute.includes("partner-checkout"), false)
  assert.equal(/[\u2013\u2014]/.test(adminRoute), false, "admin route has no em or en dash")

  const listingPage = read("../app/restaurants/[slug]/page.tsx")
  assert.match(listingPage, /restaurant\.isVerified \? null :/)
  assert.match(listingPage, /partnerStatus=\{partnerStatus\}/)

  const previousSecret = process.env.CRON_SECRET
  process.env.CRON_SECRET = "cron-secret"
  const { POST } = await import("../app/api/admin/approve-claim/route")
  const denied = await POST(
    new Request("https://www.eatrealfoodnyc.com/api/admin/approve-claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: 12 }),
    }) as never
  )
  assert.equal(denied.status, 401, "the admin route rejects a request without the bearer secret")
  const wrong = await POST(
    new Request("https://www.eatrealfoodnyc.com/api/admin/approve-claim", {
      method: "POST",
      headers: { authorization: "Bearer no", "content-type": "application/json" },
      body: JSON.stringify({ id: 12 }),
    }) as never
  )
  assert.equal(wrong.status, 401, "the admin route rejects a wrong bearer secret")
  if (previousSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = previousSecret

  const script = read("./approve-claim.ts")
  assert.ok(script.indexOf("if (!apply)") < script.indexOf("await approveClaim("), "a dry run stops before the write")
  assert.match(script, /notifyClaimApproved/)
  assert.ok(script.indexOf("await approveClaim(") < script.indexOf("await notifyClaimApproved("), "approval mail runs after the write")
  for (const file of ["../lib/claim-approval.ts", "../lib/claim-approval-mail.ts", "./approve-claim.ts"]) {
    assert.equal(/[\u2013\u2014]/.test(read(file)), false, file)
  }

  console.log("approve claim tests passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
