import assert from "node:assert/strict"
import { latestInspection, planInspectionUpdates, type DohmhInspection } from "../lib/dohmh-grade"
import { snapshotsFromInspections } from "../lib/dohmh-refresh"
import { currentInspectionStatus, displayedGradeCode } from "../lib/current-inspection-status"
import { isCurrentGradeA } from "../lib/latest-city-inspection"
import { camisAddressMatchesListing, resolveListingCamis } from "../lib/listing-inspection"
import { latestCityInspection } from "../lib/latest-city-file"

function row(partial: Partial<DohmhInspection> & Pick<DohmhInspection, "camis" | "inspectionDate">): DohmhInspection {
  return {
    name: "ALPHA",
    borough: "Manhattan",
    grade: null,
    score: null,
    building: "10",
    street: "Main Street",
    zip: "10001",
    ...partial,
  }
}

const laterBlank = latestInspection([
  row({ camis: "1", inspectionDate: "2026-11-20", grade: null, score: 16 }),
  row({ camis: "1", inspectionDate: "2026-11-18", grade: "A", score: 9 }),
])
assert.equal(laterBlank?.inspectionDate, "2026-11-20")
assert.equal(laterBlank?.grade, null)
assert.equal(laterBlank?.score, 16)

const snapshots = snapshotsFromInspections([
  row({ camis: "1", inspectionDate: "2026-11-20", grade: null, score: 16 }),
  row({ camis: "1", inspectionDate: "2026-11-18", grade: "A", score: 9 }),
])
assert.equal(snapshots[0]?.grade, null)
assert.equal(snapshots[0]?.inspectionDate, "2026-11-20")

const plan = planInspectionUpdates(
  [{
    id: 1,
    slug: "alpha",
    name: "Alpha",
    borough: "Manhattan",
    address: "10 Main St, New York, NY 10001",
    inspection_grade: "A",
    inspection_score: 9,
    inspection_date: "11/18/2026",
    inspection_camis: "1",
  }],
  snapshots,
  { replaceOlder: true }
)
assert.equal(plan.writes.length, 1)
assert.equal(plan.writes[0].toGrade, null)
assert.equal(plan.writes[0].toScore, 16)
assert.equal(plan.writes[0].toDate, "11/20/2026")

const fuel = {
  slug: "fuel-health-food-ii",
  name: "Fuel Health Food II",
  borough: "Brooklyn",
  address: "7004 3rd Ave, Brooklyn, NY 11209",
  inspection_grade: "A",
  inspection_score: 2,
  inspection_date: "7/15/2025",
  inspection_camis: null,
}
assert.equal(resolveListingCamis(fuel), "50080112")
assert.equal(resolveListingCamis({
  slug: "dos-toros-burritos-bowls-and-tacos-upper-mn",
  name: "Dos Toros - Burritos, Bowls, and Tacos",
  borough: "Manhattan",
  address: "1115 Lexington Ave, New York, NY 10075",
  inspection_grade: "A",
  inspection_score: 12,
}), "50145734")
assert.equal(currentInspectionStatus({
  slug: "dos-toros-burritos-bowls-and-tacos-upper-mn",
  name: "Dos Toros - Burritos, Bowls, and Tacos",
  borough: "Manhattan",
  address: "1115 Lexington Ave, New York, NY 10075",
  inspection_grade: "A",
  inspection_score: 12,
  inspection_date: "11/26/2024",
}).score, 13)
assert.equal(resolveListingCamis({
  slug: "gyro-king-staten-island-forest-ave",
  name: "Gyro King (Staten Island ) FOREST AVE",
  borough: "Staten Island",
  address: "1267 Forest Ave, Staten Island, NY 10302",
  inspection_grade: "A",
  inspection_score: 12,
}), "50006350")
const fuelStatus = currentInspectionStatus({ ...fuel, visits: undefined })
assert.equal(fuelStatus.status, "grade pending")
assert.equal(fuelStatus.score, 18)
assert.equal(fuelStatus.dateIso, "2026-07-16")
assert.equal(displayedGradeCode(fuel), "Z")
assert.equal(isCurrentGradeA(fuel), false)

const bakery = {
  slug: "51st-bakery-cafe",
  name: "51st Bakery & Cafe",
  borough: "Queens",
  address: "5-33 51st Ave, Long Island City, NY 11101",
  inspection_grade: "A",
  inspection_score: 12,
  inspection_date: "1/8/2026",
  inspection_camis: null,
}
assert.equal(resolveListingCamis(bakery), "50131296")
assert.equal(currentInspectionStatus(bakery).score, 42)
assert.equal(currentInspectionStatus(bakery).dateIso, "2026-12-11")
assert.equal(isCurrentGradeA(bakery), false)

const oyishi = {
  slug: "oyishi-sushi-80-st",
  name: "Oyishi Sushi 80 ST",
  borough: "Manhattan",
  address: "230 E 80th St, New York, NY 10075",
  inspection_grade: null,
  inspection_score: 29,
  inspection_date: "10/19/2026",
  inspection_camis: "50189485",
}
assert.equal(resolveListingCamis(oyishi), "50184479")
assert.equal(camisAddressMatchesListing(oyishi.address, latestCityInspection("50189485")), false)
assert.equal(currentInspectionStatus(oyishi).score, 24)
assert.equal(currentInspectionStatus(oyishi).dateIso, "2026-10-19")
assert.equal(currentInspectionStatus({
  ...oyishi,
  inspection_camis: "50189485",
  visits: [{ dateIso: "2026-09-01", score: 29, letter: "A" }],
}).score, 24)

const mismatchedStored = {
  slug: "unpinned-mismatch",
  name: "Unpinned Mismatch",
  borough: "Manhattan",
  address: "230 E 80th St, New York, NY 10075",
  inspection_grade: "A",
  inspection_score: 9,
  inspection_date: "1/1/2025",
  inspection_camis: "50189485",
}
assert.equal(camisAddressMatchesListing(mismatchedStored.address, latestCityInspection("50189485")), false)
assert.notEqual(resolveListingCamis(mismatchedStored), "50189485")

const chopt = {
  slug: "chopt-battery",
  name: "Chopt",
  borough: "Manhattan",
  address: "225 Liberty St, New York, NY 10281",
  inspection_grade: null,
  inspection_score: null,
  inspection_date: null,
  inspection_camis: null,
}
assert.equal(resolveListingCamis(chopt), "50008140")
assert.equal(isCurrentGradeA(chopt), true)
assert.equal(currentInspectionStatus(chopt).score, 10)

const wrongCamis = planInspectionUpdates(
  [{
    id: 2,
    slug: "oyishi-sushi-80-st",
    name: "Oyishi Sushi 80 ST",
    borough: "Manhattan",
    address: "230 E 80th St, New York, NY 10075",
    inspection_grade: null,
    inspection_score: 29,
    inspection_date: "10/19/2026",
    inspection_camis: "50189485",
  }],
  [
    {
      camis: "50189485",
      name: "OYISHI SUSHI",
      borough: "manhattan",
      grade: "N",
      score: 29,
      inspectionDate: "2026-12-21",
      addressKey: "172|e 91 st|10128",
    },
    {
      camis: "50184479",
      name: "OYISHI SUSHI",
      borough: "manhattan",
      grade: "N",
      score: 24,
      inspectionDate: "2026-10-19",
      addressKey: "230|e 80 st|10075",
    },
  ],
  { replaceOlder: true }
)
assert.equal(wrongCamis.writes[0]?.camis, "50184479")
assert.equal(wrongCamis.writes[0]?.toScore, 24)

console.log("latest inspection wins tests passed")
