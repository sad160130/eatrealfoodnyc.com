import {
  latestGradedInspection,
  matchLatestGrades,
  addressKeyFromListing,
  type DohmhInspection,
} from "../lib/dohmh-grade"
import { presentGrade } from "../lib/grade-display"

function row(partial: Partial<DohmhInspection> & Pick<DohmhInspection, "camis" | "name" | "inspectionDate">): DohmhInspection {
  return {
    borough: "Manhattan",
    grade: null,
    score: null,
    building: null,
    street: null,
    zip: null,
    ...partial,
  }
}

const chamoun = latestGradedInspection([
  row({ camis: "1", name: "CHAMOUN'S WAY", inspectionDate: "2026-03-26", grade: null, score: 16 }),
  row({ camis: "1", name: "CHAMOUN'S WAY", inspectionDate: "2025-09-16", grade: "B", score: 16 }),
  row({ camis: "1", name: "CHAMOUN'S WAY", inspectionDate: "2023-05-23", grade: "A", score: 9 }),
])
if (chamoun?.grade !== "B" || chamoun.inspectionDate !== "2025-09-16") {
  console.error("expected Chamoun's latest graded inspection to be B on 2025-09-16", chamoun)
  process.exit(1)
}

const loaded = latestGradedInspection([
  row({ camis: "2", name: "LOADED", inspectionDate: "2026-05-28", grade: "Z", score: 61 }),
])
if (loaded?.grade !== "Z") {
  console.error("expected LOADED to stay Z", loaded)
  process.exit(1)
}

if (addressKeyFromListing("33-07 Ditmars Blvd, Queens, NY 11105") !== "33-07|ditmars blvd|11105") {
  console.error("address key failed", addressKeyFromListing("33-07 Ditmars Blvd, Queens, NY 11105"))
  process.exit(1)
}

const tapTarget = {
  id: 9,
  name: "TAP Brazilian Café – 100% Gluten-Free | Tapioca Sandwiches & Açaí | Astoria – NYC",
  borough: "Queens",
  address: "33-07 Ditmars Blvd, Queens, NY 11105",
  inspection_grade: "A",
}
const tapSnapshot = {
  camis: "50142142",
  name: "TAP NYC",
  borough: "queens" as const,
  grade: "B" as const,
  score: 24,
  inspectionDate: "2025-07-22",
  addressKey: "33-07|ditmars blvd|11105",
}
const tapBlocked = matchLatestGrades([tapTarget], [tapSnapshot])
if (tapBlocked.changes.length !== 0) {
  console.error("a different DBA must not match from address alone", tapBlocked)
  process.exit(1)
}
const tap = matchLatestGrades([tapTarget], [tapSnapshot], { loneAddress: true })
if (tap.changes.length !== 1 || tap.changes[0].toGrade !== "B" || tap.changes[0].matchedBy !== "address") {
  console.error("expected TAP NYC to match by address and replace A with B", tap)
  process.exit(1)
}

for (const code of ["Z", "P", "N", ""] as const) {
  const view = presentGrade(code)
  if (view.plaque === "Z" || view.plaque === "P" || view.plaque === "N" || view.plaque === code && code !== "") {
    console.error("placard must not show a non-letter code", code, view)
    process.exit(1)
  }
}
if (presentGrade("Z").title !== "Grade Pending" || presentGrade("P").title !== "Grade Pending") {
  console.error("Z and P must read as Grade Pending")
  process.exit(1)
}
if (presentGrade("N").title !== "Not Yet Graded" || presentGrade(null).title !== "Not Yet Graded") {
  console.error("N and blank must read as Not Yet Graded")
  process.exit(1)
}
if (presentGrade("A").plaque !== "A") {
  console.error("A stays a letter")
  process.exit(1)
}

console.log("DOHMH grade selection checks passed")
