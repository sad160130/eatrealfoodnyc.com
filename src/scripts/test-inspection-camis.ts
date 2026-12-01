import assert from "node:assert/strict"
import {
  addressKeyFromDohmh,
  addressKeyFromListing,
  inspectionCamisMismatches,
  planInspectionUpdates,
  type GradeSnapshot,
  type InspectionTarget,
} from "../lib/dohmh-grade"

const franklin = addressKeyFromListing("159 Franklin St, Brooklyn, NY 11222")
assert.equal(franklin, "159|franklin st|11222")
assert.equal(
  addressKeyFromDohmh({ building: "159", street: "FRANKLIN STREET", zip: "11222" }),
  franklin
)

function listing(overrides: Partial<InspectionTarget> & Pick<InspectionTarget, "id" | "name">): InspectionTarget & { slug: string } {
  return {
    slug: overrides.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    borough: "Brooklyn",
    address: "159 Franklin St, Brooklyn, NY 11222",
    inspection_grade: "A",
    inspection_score: 12,
    inspection_date: "11/16/2026",
    ...overrides,
  }
}

function snap(overrides: Partial<GradeSnapshot> & Pick<GradeSnapshot, "camis" | "name" | "inspectionDate">): GradeSnapshot {
  return {
    borough: "brooklyn",
    grade: "A",
    score: 12,
    addressKey: franklin,
    ...overrides,
  }
}

const dumplings = snap({ camis: "50132759", name: "OH! DUMPLINGS", inspectionDate: "2026-11-16", score: 12 })
const vergeOwn = snap({ camis: "50132840", name: "VERGE", inspectionDate: "2025-08-13", score: 11 })
const verge = listing({ id: 1, name: "Verge", slug: "verge" })

const before = inspectionCamisMismatches([verge], [dumplings, vergeOwn])
assert.equal(before.count, 1)
assert.deepEqual(before.examples, [{ slug: "verge", listingCamis: "50132840", displayedCamis: "50132759" }])

const corrected = listing({
  id: 1,
  name: "Verge",
  slug: "verge",
  inspection_score: 11,
  inspection_date: "8/13/2025",
  inspection_camis: "50132840",
})
const after = inspectionCamisMismatches([corrected], [dumplings, vergeOwn])
assert.equal(after.count, 0)

const windowOnly = planInspectionUpdates([verge], [dumplings])
assert.equal(windowOnly.writes.length, 0)

const full = planInspectionUpdates([verge], [dumplings, vergeOwn], { replaceOlder: true, loneAddress: true })
assert.equal(full.writes.length, 1)
assert.equal(full.writes[0].camis, "50132840")
assert.equal(full.writes[0].toScore, 11)
assert.equal(full.writes[0].toDate, "8/13/2025")

const fixed = inspectionCamisMismatches(
  [listing({
    id: 1,
    name: "Verge",
    slug: "verge",
    inspection_grade: full.writes[0].toGrade,
    inspection_score: full.writes[0].toScore,
    inspection_date: full.writes[0].toDate,
    inspection_camis: full.writes[0].camis,
  })],
  [dumplings, vergeOwn]
)
assert.equal(fixed.count, 0)

console.log("inspection camis tests passed")
