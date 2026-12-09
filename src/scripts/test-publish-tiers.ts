import assert from "node:assert/strict"
import { classifyTiers, isStaleInspection, type TierSourceRow } from "../lib/publish-tiers"

function row(partial: Partial<TierSourceRow> & Pick<TierSourceRow, "id" | "slug" | "name">): TierSourceRow {
  return {
    type: "Restaurant",
    borough: "Manhattan",
    neighborhood: "SoHo",
    city: "New York",
    state: "NY",
    address: "1 Spring St, New York, NY 10012",
    description: "A restaurant description.",
    photo: "https://example.com/photo.jpg",
    dietary_tags: "vegan",
    inspection_grade: "A",
    inspection_date: "12/1/2025",
    inspection_score: 10,
    latitude: 40.72,
    longitude: -74,
    reviews: 10,
    is_published: false,
    business_status: "OPERATIONAL",
    ...partial,
  }
}

assert.equal(isStaleInspection("6/7/2025"), true)
assert.equal(isStaleInspection("6/8/2025"), false)
assert.equal(isStaleInspection("12/1/2026"), false)
assert.equal(isStaleInspection(null), true)
assert.equal(isStaleInspection("not-a-date"), true)

const classified = classifyTiers([
  row({ id: 1, slug: "fresh-a", name: "Fresh A", reviews: 50, inspection_grade: "A" }),
  row({ id: 2, slug: "older-a", name: "Older A", reviews: 80, inspection_grade: "A", inspection_date: "1/1/2024" }),
  row({ id: 3, slug: "grade-b", name: "Grade B", reviews: 40, inspection_grade: "B" }),
  row({ id: 4, slug: "grade-c", name: "Grade C", reviews: 30, inspection_grade: "C" }),
  row({ id: 5, slug: "pending-z", name: "Pending Z", reviews: 20, inspection_grade: "Z" }),
  row({ id: 6, slug: "pending-n", name: "Pending N", reviews: 15, inspection_grade: "N" }),
  row({ id: 7, slug: "blank-grade", name: "Blank Grade", reviews: 12, inspection_grade: "" }),
  row({ id: 8, slug: "no-geo", name: "No Geo", latitude: null, longitude: null }),
  row({ id: 9, slug: "shake-one", name: "Shake Shack SoHo" }),
  row({ id: 10, slug: "twin-a", name: "Twin Cafe SoHo", reviews: 5 }),
  row({ id: 11, slug: "twin-b", name: "Twin Cafe Brooklyn", borough: "Brooklyn", address: "2 Court St, Brooklyn, NY 11201", reviews: 4 }),
  row({ id: 12, slug: "mcdonalds", name: "McDonald's", reviews: 100 }),
  row({ id: 13, slug: "already-live", name: "Already Live", is_published: true }),
])

assert.deepEqual(classified.tiers.A1.rows.map((item) => item.slug), ["fresh-a"])
assert.deepEqual(classified.tiers.A2.rows.map((item) => item.slug), ["grade-b"])
assert.deepEqual(classified.tiers.A3.rows.map((item) => item.slug), ["grade-c"])
assert.deepEqual(classified.tiers.A4.rows.map((item) => item.slug), ["pending-z", "pending-n", "blank-grade"])
assert.equal(classified.excluded.byReason.stale, 1)
assert.equal(classified.excluded.byReason["multi-location"], 3)
assert.equal(classified.excluded.byReason["missing-geo"], 1)
assert.equal(classified.excluded.byReason.ineligible, 1)
assert.equal(classified.excluded.ineligibilityCodes.chain, 1)
assert.equal(classified.published, 1)
assert.equal(classified.publishBatchEligible, 6)
assert.deepEqual(classified.pilot.slugs, ["fresh-a", "grade-b", "grade-c", "pending-z", "pending-n", "blank-grade"])

console.log("publish tier tests passed")
