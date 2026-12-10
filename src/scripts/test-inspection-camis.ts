import assert from "node:assert/strict"
import {
  addressKeyFromDohmh,
  addressKeyFromListing,
  addressWithCityZip,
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

const oreganoKey = addressKeyFromListing("102 Berry St, Brooklyn, NY 11211")
assert.equal(oreganoKey, "102|berry st|11211")
assert.equal(
  addressKeyFromDohmh({ building: "102", street: "BERRY STREET", zip: "11249" }),
  oreganoKey
)
assert.equal(
  addressWithCityZip("102 Berry St, Brooklyn, NY 11211", "11249"),
  "102 Berry St, Brooklyn, NY 11249"
)
assert.equal(addressWithCityZip("102 Berry St, Brooklyn, NY 11211", "11211"), null)
assert.equal(addressWithCityZip("10 Main St, New York, NY 10001", "10011"), null)

assert.equal(
  addressKeyFromListing("60 W 48th St, New York, NY 10036"),
  addressKeyFromDohmh({ building: "60", street: "WEST   48 STREET", zip: "10036" })
)
assert.equal(
  addressKeyFromListing("352 7th Ave, New York, NY 10001"),
  addressKeyFromDohmh({ building: "352", street: "SEVENTH AVENUE", zip: "10001" })
)
assert.equal(
  addressKeyFromListing("37-02 Main St 2nd floor, Flushing, NY 11354"),
  addressKeyFromDohmh({ building: "37-02", street: "MAIN STREET", zip: "11354" })
)

const oregano = listing({
  id: 5597,
  name: "Oregano",
  slug: "oregano",
  borough: "Brooklyn",
  address: "102 Berry St, Brooklyn, NY 11211",
  inspection_grade: "A",
  inspection_score: 13,
  inspection_date: "3/18/2024",
})
const oreganoCity = snap({
  camis: "41686481",
  name: "OREGANO",
  borough: "brooklyn",
  grade: "A",
  score: 7,
  inspectionDate: "2026-11-23",
  addressKey: addressKeyFromDohmh({ building: "102", street: "BERRY STREET", zip: "11249" }),
})
const oreganoPlan = planInspectionUpdates([oregano], [oreganoCity], { replaceOlder: true })
assert.equal(oreganoPlan.writes.length, 1)
assert.equal(oreganoPlan.writes[0].camis, "41686481")
assert.equal(oreganoPlan.writes[0].toGrade, "A")
assert.equal(oreganoPlan.writes[0].toScore, 7)
assert.equal(oreganoPlan.writes[0].toDate, "11/23/2026")
assert.equal(oreganoPlan.unmatched, 0)

const secondPermit = snap({
  camis: "99999999",
  name: "OREGANO",
  borough: "brooklyn",
  grade: "B",
  score: 20,
  inspectionDate: "2026-01-01",
  addressKey: oreganoKey,
})
const ambiguousOregano = planInspectionUpdates([oregano], [oreganoCity, secondPermit], { replaceOlder: true })
assert.equal(ambiguousOregano.writes.length, 0)
assert.equal(ambiguousOregano.unmatched, 1)

const bonyKey = addressKeyFromListing("40 Exchange Pl, New York, NY 10005")
const bonyPlan = planInspectionUpdates(
  [listing({
    id: 540,
    name: "BONY's fidi deli",
    slug: "bonys-fidi-deli",
    borough: "Manhattan",
    address: "40 Exchange Pl, New York, NY 10005",
    inspection_grade: "A",
    inspection_score: 8,
    inspection_date: "12/10/2024",
    inspection_camis: "50102700",
  })],
  [snap({
    camis: "50102700",
    name: "SPLIT EIGHTS",
    borough: "manhattan",
    grade: "A",
    score: 9,
    inspectionDate: "2026-11-01",
    addressKey: bonyKey,
  })],
  { replaceOlder: true }
)
assert.equal(bonyPlan.writes.length, 0)
assert.equal(bonyPlan.unmatched, 1)

console.log("inspection camis tests passed")
