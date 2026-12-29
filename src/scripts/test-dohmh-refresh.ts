import { readFileSync } from "node:fs"
import { join } from "node:path"
import { latestInspectionDate, parseInspectionDate } from "../lib/inspection-dates"
import {
  addressKeyFromListing,
  planInspectionUpdates,
  type GradeSnapshot,
  type InspectionTarget,
} from "../lib/dohmh-grade"
import {
  DOHMH_FETCH_BACKOFF_MS,
  DOHMH_FETCH_RETRY_AFTER_CAP_MS,
  dohmhInspectionWhere,
  dohmhInspectionsUrl,
  dohmhPinnedCamisUrl,
  dohmhPinnedCamisWhere,
  dohmhRetryDelayMs,
  dohmhWindowStart,
  fetchDohmhInspections,
  newestInspectionIso,
  runDohmhRefresh,
  snapshotsFromInspections,
  type DohmhRefreshResult,
} from "../lib/dohmh-refresh"
import {
  dohmhRefreshMarkerTtlSeconds,
  dohmhRefreshUtcDate,
  runtimeDohmhRefreshMarker,
  type DohmhRefreshMarker,
} from "../lib/dohmh-refresh-marker"
import { buildNewsletterIssue, type NewsletterSourceRow } from "../lib/newsletter-issue"
import { handleDohmhRefreshCron } from "../app/api/cron/refresh-dohmh/route"
import { pinnedCamisForSlug, pinnedCamisIds } from "../config/dohmh-camis-pins"
import { inspectionRefreshPaths } from "../lib/inspection-revalidate"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
  console.log("ok: " + message)
}

async function main() {

function listing(overrides: Partial<InspectionTarget> & Pick<InspectionTarget, "id" | "name">): InspectionTarget {
  return {
    borough: "Manhattan",
    address: "10 Main St, New York, NY 10001",
    inspection_grade: "A",
    inspection_score: 8,
    inspection_date: "9/9/2026",
    ...overrides,
  }
}

function snapshot(overrides: Partial<GradeSnapshot> & Pick<GradeSnapshot, "camis" | "inspectionDate">): GradeSnapshot {
  return {
    name: "Alpha",
    borough: "manhattan",
    grade: "A",
    score: 8,
    addressKey: addressKeyFromListing("10 Main St, New York, NY 10001"),
    ...overrides,
  }
}

function newsletterRow(overrides: Partial<NewsletterSourceRow> & Pick<NewsletterSourceRow, "name" | "slug">): NewsletterSourceRow {
  return {
    borough: "Manhattan",
    neighborhood: "East Village",
    inspection_grade: "A",
    inspection_date: "11/18/2026",
    is_published: true,
    ...overrides,
  }
}

const storedOrder = ["9/30/2026", "9/9/2026", "10/2/2026", "11/10/2026"]
assert(
  [...storedOrder].sort().reverse()[0] === "9/9/2026",
  "M/D/YYYY text sort treats September 9 as the newest of this set"
)
assert(parseInspectionDate("9/9/2026")?.toISOString().slice(0, 10) === "2026-09-09", "9/9/2026 parses to September 9")
assert(parseInspectionDate("11/10/2026")?.toISOString().slice(0, 10) === "2026-11-10", "11/10/2026 parses to November 10")
assert(
  latestInspectionDate(storedOrder)?.toISOString().slice(0, 10) === "2026-11-10",
  "the newest inspection date is November 10, not the string-sorted September date"
)
assert(parseInspectionDate("2/31/2026") === null, "February 31 does not roll into March")
assert(parseInspectionDate("2/29/2026") === null, "February 29 is rejected in a non-leap year")
assert(parseInspectionDate("2/29/2024")?.toISOString().slice(0, 10) === "2024-02-29", "February 29 is kept in a leap year")
assert(parseInspectionDate("13/1/2026") === null, "month 13 is rejected")
assert(parseInspectionDate("11/19/1999") === null, "years before 2000 are rejected")
assert(parseInspectionDate(" 11/18/2026 ")?.toISOString().slice(0, 10) === "2026-11-18", "surrounding spaces are ignored")
assert(parseInspectionDate("2026-11-18T00:00:00.000")?.toISOString().slice(0, 10) === "2026-11-18", "a SODA timestamp keeps its calendar day")
assert(parseInspectionDate("2026-02-31") === null, "an overflowing ISO date is rejected")
assert(
  latestInspectionDate(["2/31/2026", "9/9/2026"])?.toISOString().slice(0, 10) === "2026-09-09",
  "an impossible day cannot become the newest date"
)

const septemberHeavy = [...Array.from({ length: 40 }, (_, index) => `9/${(index % 28) + 1}/2025`), "11/18/2026", "10/2/2026"]
const stringPage = [...septemberHeavy].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, 40)
assert(
  latestInspectionDate(stringPage)?.toISOString().slice(0, 10) !== "2026-11-18",
  "the first 40 string-sorted dates hide November behind September"
)
assert(
  latestInspectionDate(septemberHeavy)?.toISOString().slice(0, 10) === "2026-11-18",
  "parsing every distinct date keeps November"
)

const issueDate = "2026-11-19"
const week = buildNewsletterIssue(
  [
    newsletterRow({ name: "September", slug: "september", inspection_date: "9/30/2026" }),
    newsletterRow({ name: "Day Before", slug: "day-before", inspection_date: "11/12/2026" }),
    newsletterRow({ name: "Window Start", slug: "window-start", inspection_date: "11/13/2026" }),
    newsletterRow({ name: "Middle", slug: "middle", inspection_date: "11/18/2026", inspection_score: 6 }),
    newsletterRow({ name: "Issue Day", slug: "issue-day", inspection_date: "11/19/2026" }),
    newsletterRow({ name: "Day After", slug: "day-after", inspection_date: "11/20/2026" }),
    newsletterRow({ name: "Grade B", slug: "grade-b", inspection_grade: "B", inspection_date: "11/18/2026" }),
    newsletterRow({ name: "Hidden", slug: "hidden", is_published: false, inspection_date: "11/18/2026" }),
    newsletterRow({ name: "Overflow", slug: "overflow", inspection_date: "2/31/2026" }),
    newsletterRow({ name: "Single Digit", slug: "single-digit", inspection_date: "11/9/2026" }),
  ],
  issueDate
)
assert(
  week.gradeA.map((item) => item.slug).join("|") === "issue-day|middle|window-start",
  "new Grade A this week is chosen by parsed date, newest first"
)
assert(week.windowStart === "2026-11-13" && week.windowEnd === "2026-11-19", "the newsletter window is seven days ending on the issue date")
assert(!week.gradeA.some((item) => item.slug === "september"), "a September date is outside the week even though its text sorts later")
assert(!week.gradeA.some((item) => item.slug === "single-digit"), "November 9 is before the seven-day window")
assert(!week.gradeA.some((item) => item.slug === "grade-b"), "grade B is not a new Grade A")
assert(!week.gradeA.some((item) => item.slug === "hidden"), "unpublished listings are not new Grade A")
assert(!week.gradeA.some((item) => item.slug === "overflow"), "an impossible inspection date is not new Grade A")
assert(week.gradeA.length === 3, "three Grade A listings fall in the week")

const newerSameGrade = planInspectionUpdates(
  [listing({ id: 1, name: "Alpha" })],
  [snapshot({ camis: "100", inspectionDate: "2026-11-18" })]
)
assert(newerSameGrade.writes.length === 1, "a newer Grade A date is written even when the letter stays A")
assert(newerSameGrade.writes[0].toDate === "11/18/2026", "the stored date stays M/D/YYYY")
assert(newerSameGrade.writes[0].toGrade === "A", "the grade letter is unchanged")
assert(
  "9/9/2026" > "11/18/2026",
  "the stored September string still sorts after the November string"
)

const alreadyCurrent = planInspectionUpdates(
  [listing({ id: 1, name: "Alpha", inspection_date: "11/18/2026", inspection_score: 8, inspection_grade: "A", inspection_camis: "100" })],
  [snapshot({ camis: "100", inspectionDate: "2026-11-18", score: 8 })]
)
assert(alreadyCurrent.writes.length === 0 && alreadyCurrent.unchanged === 1, "a second pass with the same grade, score, and date writes nothing")

const olderGrade = planInspectionUpdates(
  [listing({ id: 1, name: "Alpha", inspection_date: "11/18/2026", inspection_grade: "A" })],
  [snapshot({ camis: "100", inspectionDate: "2026-11-01", grade: "B", score: 20 })]
)
assert(olderGrade.writes.length === 0 && olderGrade.skippedOlder === 1, "an older inspection does not replace a newer stored date")

const fullLookback = planInspectionUpdates(
  [listing({ id: 1, name: "Alpha", inspection_date: "11/18/2026", inspection_grade: "A" })],
  [snapshot({ camis: "100", inspectionDate: "2026-11-01", grade: "B", score: 20 })],
  { replaceOlder: true }
)
assert(fullLookback.writes.length === 1 && fullLookback.writes[0].toGrade === "B", "the manual full lookback trusts the fetched latest")

const nameOnly = planInspectionUpdates(
  [listing({ id: 2, name: "Alpha", address: "99 Other St, New York, NY 10002" })],
  [snapshot({ camis: "200", inspectionDate: "2026-11-18", addressKey: "10|main st|10001" })]
)
assert(nameOnly.writes.length === 0 && nameOnly.skippedNameOnly === 1, "a name-only match is not written")

const zeroScore = planInspectionUpdates(
  [listing({ id: 3, name: "Alpha", inspection_score: null, inspection_date: "11/18/2026" })],
  [snapshot({ camis: "300", inspectionDate: "2026-11-18", score: 0 })]
)
assert(zeroScore.writes.length === 1 && zeroScore.writes[0].toScore === 0, "an inspection score of 0 is a real score")

const notYetGraded = planInspectionUpdates(
  [listing({ id: 4, name: "Alpha", inspection_grade: "A", inspection_date: "11/10/2026" })],
  [snapshot({ camis: "400", inspectionDate: "2026-11-18", grade: "N", score: null })]
)
assert(notYetGraded.writes.length === 1 && notYetGraded.writes[0].toGrade === null, "a newer N code clears the letter instead of painting a badge")

const heavyPlateAddress = "800 Third Avenue, New York, NY 10022"
const wonderAddressKey = "800|3 ave|10022"
assert(
  addressKeyFromListing(heavyPlateAddress) === wonderAddressKey,
  "Third Avenue and 3 AVENUE share an address key"
)
const hostKitchenWrite = planInspectionUpdates(
  [
    listing({
      id: 50,
      name: "The Heavy Plate",
      address: heavyPlateAddress,
      borough: "Manhattan",
      inspection_grade: "A",
      inspection_score: 11,
      inspection_date: "10/2/2025",
      inspection_camis: "50156850",
    }),
  ],
  [
    snapshot({
      camis: "50156850",
      name: "WONDER",
      inspectionDate: "2026-12-01",
      grade: "B",
      score: 20,
      addressKey: wonderAddressKey,
    }),
    snapshot({
      camis: "40403657",
      name: "J.F. SEAGRAM & SONS, INC (BFS)",
      inspectionDate: "2026-12-01",
      grade: "A",
      score: 2,
      addressKey: wonderAddressKey,
    }),
  ]
)
assert(
  hostKitchenWrite.writes.length === 1 && hostKitchenWrite.writes[0].matchedBy === "camis" && hostKitchenWrite.writes[0].camis === "50156850" && hostKitchenWrite.writes[0].toGrade === "B",
  "a stored CAMIS updates the host-kitchen listing when another permit shares the address"
)
const camisMissing = planInspectionUpdates(
  [listing({ id: 51, name: "Wonder", address: "1 Other St, New York, NY 10001", inspection_camis: "50156850" })],
  [snapshot({ camis: "999", name: "Wonder", inspectionDate: "2026-12-01", addressKey: "1|other st|10001" })]
)
assert(camisMissing.writes.length === 0 && camisMissing.unmatched === 1, "a stored CAMIS does not fall through to a name or address match")
const sharedCamis = planInspectionUpdates(
  [
    listing({ id: 52, name: "The Heavy Plate", address: heavyPlateAddress, inspection_camis: "50156850", inspection_date: "10/2/2025" }),
    listing({ id: 53, name: "Wonder Midtown East", address: "800 3 Avenue, New York, NY 10022", inspection_camis: "50156850", inspection_date: "10/2/2025" }),
  ],
  [snapshot({ camis: "50156850", name: "WONDER", inspectionDate: "2026-12-02", grade: "A", score: 9, addressKey: wonderAddressKey })]
)
assert(sharedCamis.writes.length === 2 && sharedCamis.writes.every((write) => write.camis === "50156850"), "two listings can share one host CAMIS")

const franklin = "159|franklin st|11222"
assert(
  addressKeyFromListing("159 Franklin St, Brooklyn, NY 11222") === franklin,
  "159 Franklin St shares an address key with FRANKLIN STREET"
)
const vergeListing = listing({
  id: 60,
  name: "Verge",
  borough: "Brooklyn",
  address: "159 Franklin St, Brooklyn, NY 11222",
  inspection_grade: "A",
  inspection_score: 12,
  inspection_date: "11/16/2026",
})
const vergeOwn = snapshot({
  camis: "50132840",
  name: "VERGE",
  borough: "brooklyn",
  grade: "A",
  score: 11,
  inspectionDate: "2025-08-13",
  addressKey: franklin,
})
const dumplings = snapshot({
  camis: "50132759",
  name: "OH! DUMPLINGS",
  borough: "brooklyn",
  grade: "A",
  score: 12,
  inspectionDate: "2026-11-16",
  addressKey: franklin,
})
const sharedWindow = planInspectionUpdates(
  [vergeListing],
  [dumplings]
)
assert(
  sharedWindow.writes.length === 0 && sharedWindow.unmatched === 1,
  "a 14-day window does not copy the only inspection at a shared address onto the other listing"
)
const sharedFull = planInspectionUpdates(
  [vergeListing],
  [dumplings, vergeOwn],
  { replaceOlder: true, loneAddress: true }
)
assert(
  sharedFull.writes.length === 1 &&
    sharedFull.writes[0].camis === "50132840" &&
    sharedFull.writes[0].matchedBy === "camis" &&
    sharedFull.writes[0].toGrade === "A" &&
    sharedFull.writes[0].toScore === 11 &&
    sharedFull.writes[0].toDate === "8/13/2025",
  "Verge keeps its own older CAMIS inspection when a neighbor at the same address is newer"
)
const loneDifferentName = planInspectionUpdates(
  [listing({ id: 61, name: "TAP Brazilian Café", address: "33-07 Ditmars Blvd, Queens, NY 11105", borough: "Queens" })],
  [snapshot({ camis: "50142142", name: "TAP NYC", borough: "queens", inspectionDate: "2025-07-22", grade: "B", score: 24, addressKey: "33-07|ditmars blvd|11105" })]
)
assert(loneDifferentName.writes.length === 0, "a different DBA is not copied from address when the pull may be a short window")
const loneKnown = planInspectionUpdates(
  [listing({ id: 61, name: "TAP Brazilian Café", address: "33-07 Ditmars Blvd, Queens, NY 11105", borough: "Queens", inspection_grade: "A", inspection_date: "1/1/2024" })],
  [snapshot({ camis: "50142142", name: "TAP NYC", borough: "queens", inspectionDate: "2025-07-22", grade: "B", score: 24, addressKey: "33-07|ditmars blvd|11105" })],
  { replaceOlder: true, loneAddress: true }
)
assert(
  loneKnown.writes.length === 1 && loneKnown.writes[0].matchedBy === "address" && loneKnown.writes[0].camis === "50142142",
  "a full lookback may use the only CAMIS at an address"
)

const snapshots = snapshotsFromInspections([
  {
    camis: "1",
    name: "ALPHA",
    borough: "Manhattan",
    grade: null,
    score: 16,
    inspectionDate: "2026-11-20T00:00:00.000",
    building: "10",
    street: "Main St",
    zip: "10001",
  },
  {
    camis: "1",
    name: "ALPHA",
    borough: "Manhattan",
    grade: "A",
    score: 9,
    inspectionDate: "2026-11-18T00:00:00.000",
    building: "10",
    street: "Main Street",
    zip: "10001",
  },
  {
    camis: "1",
    name: "ALPHA",
    borough: "Manhattan",
    grade: "B",
    score: 22,
    inspectionDate: "2026-09-30T00:00:00.000",
    building: "10",
    street: "Main St",
    zip: "10001",
  },
])
assert(snapshots.length === 1 && snapshots[0].grade == null && snapshots[0].inspectionDate === "2026-11-20" && snapshots[0].score === 16, "a later blank grade is the current inspection")
assert(
  newestInspectionIso([
    { inspectionDate: "2026-09-30T00:00:00.000" },
    { inspectionDate: "2026-11-18T00:00:00.000" },
    { inspectionDate: "not-a-date" },
  ]) === "2026-11-18",
  "the newest fetched inspection date is parsed"
)

assert(dohmhWindowStart(new Date("2026-11-20T15:00:00.000Z"), 14) === "2026-11-06", "a 14-day lookback from November 20 starts November 6")
const where = dohmhInspectionWhere("2026-11-06", true)
assert(
  where.startsWith("(inspection_date >=") &&
    where.includes("OR record_date >=") &&
    where.includes("AND inspection_date >=") &&
    where.includes("AND grade in("),
  "the SODA filter checks both dates, floors inspection_date, and still requires a grade code"
)
assert(
  dohmhInspectionWhere("2026-11-06") === "inspection_date >= '2026-11-06T00:00:00.000' AND grade in('A','B','C','Z','P','N')",
  "the manual lookback filters on inspection_date"
)
let rejectedSince = false
try {
  dohmhInspectionWhere("2026-11-06' OR 1=1 --")
} catch {
  rejectedSince = true
}
assert(rejectedSince, "a since value that is not a calendar day is rejected")

const whereUrl = new URL(dohmhInspectionsUrl("2026-11-06", 5000, 5000, true))
assert(whereUrl.searchParams.get("$where") === where, "the request URL carries the parenthesized filter")
assert(whereUrl.searchParams.get("$offset") === "5000", "pages advance by offset")
assert(!whereUrl.toString().includes("X-App-Token"), "the app token is not placed in the URL")

let fetchedPages = 0
const fetched = await fetchDohmhInspections({
  since: "2026-11-06",
  token: "secret-token",
  recordDate: true,
  pageSize: 2,
  maxRows: 10,
  fetchImpl: async (input, init) => {
    fetchedPages += 1
    const header = new Headers(init?.headers).get("X-App-Token")
    assert(header === "secret-token", "the optional app token is sent as a header")
    const offset = new URL(String(input)).searchParams.get("$offset")
    const page = offset === "0"
      ? [
          { camis: "1", dba: "Alpha", boro: "Manhattan", grade: "A", score: "4", inspection_date: "2026-11-18T00:00:00.000", building: "10", street: "Main St", zipcode: "10001" },
          { camis: "", dba: "Skipped", grade: "A", inspection_date: "2026-11-18T00:00:00.000" },
        ]
      : [
          { camis: "2", dba: "Beta", boro: "Brooklyn", grade: "B", score: 18, inspection_date: "2026-09-09T00:00:00.000", building: "5", street: "Berry St", zipcode: "11211" },
        ]
    return new Response(JSON.stringify(page), { status: 200 })
  },
})
assert(fetchedPages === 2, "a short page ends the pull")
assert(fetched.map((row) => row.camis).join("|") === "1|2", "rows without a CAMIS are skipped and later pages are kept")
assert(fetched[1].score === 18, "a numeric SODA score is kept")

let tokenLeaked = false
let exhaustedCalls = 0
try {
  await fetchDohmhInspections({
    since: "2026-11-06",
    token: "secret-token",
    sleep: async () => {},
    fetchImpl: async () => {
      exhaustedCalls += 1
      return new Response("secret-token", { status: 503 })
    },
  })
} catch (error) {
  tokenLeaked = error instanceof Error && error.message.includes("secret-token")
  assert(
    error instanceof Error && error.message === "DOHMH request failed (503) at offset 0",
    "a failed SODA response reports the status"
  )
}
assert(exhaustedCalls === 4, "a 503 is tried four times before the original error is thrown")
assert(!tokenLeaked, "a SODA failure does not include the app token")

const retrySleeps: number[] = []
const retryLogs: Array<{ event?: string; status?: number | null; offset?: number; attempt?: number }> = []
const originalRetryInfo = console.info
console.info = (message?: unknown) => {
  try {
    retryLogs.push(JSON.parse(String(message)) as { event?: string; status?: number | null; offset?: number; attempt?: number })
  } catch {
    retryLogs.push({})
  }
}
let recoveredCalls = 0
const recovered = await fetchDohmhInspections({
  since: "2026-11-06",
  pageSize: 2,
  maxRows: 4,
  sleep: async (ms) => {
    retrySleeps.push(ms)
  },
  fetchImpl: async () => {
    recoveredCalls += 1
    if (recoveredCalls === 1) return new Response("unavailable", { status: 503 })
    return new Response(
      JSON.stringify([{ camis: "1", dba: "Alpha", grade: "A", score: "4", inspection_date: "2026-11-18T00:00:00.000" }]),
      { status: 200 }
    )
  },
})
console.info = originalRetryInfo
assert(recoveredCalls === 2 && recovered.length === 1 && recovered[0].camis === "1", "a 503 followed by 200 succeeds")
assert(retrySleeps.length === 1 && retrySleeps[0] === DOHMH_FETCH_BACKOFF_MS[0], "the first retry waits about 2 seconds")
const recoveredRetry = retryLogs.filter((line) => line.event === "dohmh_fetch_retry")
assert(
  recoveredRetry.length === 1 && recoveredRetry[0].status === 503 && recoveredRetry[0].offset === 0 && recoveredRetry[0].attempt === 1,
  "a retry logs the status, offset, and attempt"
)

const failingLogs: Array<{ event?: string; status?: number | null; offset?: number; attempt?: number }> = []
const failingSleeps: number[] = []
const originalFailingInfo = console.info
console.info = (message?: unknown) => {
  try {
    failingLogs.push(JSON.parse(String(message)) as { event?: string; status?: number | null; offset?: number; attempt?: number })
  } catch {
    failingLogs.push({})
  }
}
let failingCalls = 0
let failingMessage = ""
try {
  await fetchDohmhInspections({
    since: "2026-11-06",
    sleep: async (ms) => {
      failingSleeps.push(ms)
    },
    fetchImpl: async () => {
      failingCalls += 1
      return new Response("unavailable", { status: 503 })
    },
  })
} catch (error) {
  failingMessage = error instanceof Error ? error.message : ""
}
console.info = originalFailingInfo
assert(failingCalls === 4, "four 503 responses are the whole attempt budget")
assert(failingMessage === "DOHMH request failed (503) at offset 0", "four 503 responses fail with the same error")
assert(
  failingSleeps.join(",") === DOHMH_FETCH_BACKOFF_MS.join(","),
  "the waits before the later attempts are about 2s, 6s, and 15s"
)
const failingRetries = failingLogs.filter((line) => line.event === "dohmh_fetch_retry")
assert(
  failingRetries.length === 3 && failingRetries.every((line, index) => line.status === 503 && line.offset === 0 && line.attempt === index + 1),
  "each retry before the final 503 is logged"
)

let missingCalls = 0
let missingSleeps = 0
let missingMessage = ""
try {
  await fetchDohmhInspections({
    since: "2026-11-06",
    sleep: async () => {
      missingSleeps += 1
    },
    fetchImpl: async () => {
      missingCalls += 1
      return new Response("missing", { status: 404 })
    },
  })
} catch (error) {
  missingMessage = error instanceof Error ? error.message : ""
}
assert(missingCalls === 1 && missingSleeps === 0, "a 404 does not retry")
assert(missingMessage === "DOHMH request failed (404) at offset 0", "a 404 still reports the status")

const limitedSleeps: number[] = []
let limitedCalls = 0
const limited = await fetchDohmhInspections({
  since: "2026-11-06",
  pageSize: 2,
  maxRows: 4,
  sleep: async (ms) => {
    limitedSleeps.push(ms)
  },
  fetchImpl: async () => {
    limitedCalls += 1
    if (limitedCalls === 1) return new Response("slow down", { status: 429, headers: { "retry-after": "120" } })
    return new Response(JSON.stringify([{ camis: "9", dba: "Gamma", grade: "A", inspection_date: "2026-11-18T00:00:00.000" }]), { status: 200 })
  },
})
assert(limitedCalls === 2 && limited.length === 1, "a 429 is retried")
assert(limitedSleeps[0] === DOHMH_FETCH_RETRY_AFTER_CAP_MS, "Retry-After is honored and capped at 30 seconds")
assert(
  dohmhRetryDelayMs(1, "Wed, 21 Oct 2015 07:28:00 GMT", Date.parse("Wed, 21 Oct 2015 07:28:00 GMT")) === 0,
  "a Retry-After date in the past does not wait"
)

let thrownCalls = 0
const thrownLogs: Array<{ event?: string; status?: number | null }> = []
const originalThrownInfo = console.info
console.info = (message?: unknown) => {
  try {
    thrownLogs.push(JSON.parse(String(message)) as { event?: string; status?: number | null })
  } catch {
    thrownLogs.push({})
  }
}
const afterThrow = await fetchDohmhInspections({
  since: "2026-11-06",
  pageSize: 2,
  maxRows: 4,
  sleep: async () => {},
  fetchImpl: async () => {
    thrownCalls += 1
    if (thrownCalls === 1) throw new Error("socket hang up")
    return new Response(JSON.stringify([{ camis: "3", dba: "Delta", grade: "B", inspection_date: "2026-11-18T00:00:00.000" }]), { status: 200 })
  },
})
console.info = originalThrownInfo
assert(thrownCalls === 2 && afterThrow[0].camis === "3", "a thrown fetch is retried")
assert(
  thrownLogs.some((line) => line.event === "dohmh_fetch_retry" && line.status === null),
  "a network error retry logs a null status"
)
assert(
  dohmhRefreshMarkerTtlSeconds(new Date("2026-12-03T12:00:00.000Z")) === 12 * 60 * 60,
  "a marker written at 12:00 UTC lasts until the next UTC midnight"
)
assert(
  dohmhRefreshMarkerTtlSeconds(new Date("2026-12-03T23:59:50.000Z")) === 60,
  "a marker near midnight still has a short TTL"
)
const previousVercel = process.env.VERCEL
delete process.env.VERCEL
assert((await runtimeDohmhRefreshMarker.alreadyRan("2026-12-03")) === false, "outside Vercel the catch-up does not see a stored run")
await runtimeDohmhRefreshMarker.markRan("2026-12-03")
assert((await runtimeDohmhRefreshMarker.alreadyRan("2026-12-03")) === false, "outside Vercel a success flag is not stored")
if (previousVercel === undefined) delete process.env.VERCEL
else process.env.VERCEL = previousVercel

const writes: unknown[] = []
const first = await runDohmhRefresh({
  dry: false,
  now: new Date("2026-11-20T12:00:00.000Z"),
  fetchInspections: async (since) => {
    assert(since === "2026-11-06", "the refresh asks for the 14-day window")
    return [
      {
        camis: "1",
        name: "ALPHA",
        borough: "Manhattan",
        grade: "B",
        score: 20,
        inspectionDate: "2026-11-02T00:00:00.000",
        building: "10",
        street: "Main St",
        zip: "10001",
      },
      {
        camis: "1",
        name: "ALPHA",
        borough: "Manhattan",
        grade: "A",
        score: 4,
        inspectionDate: "2026-11-18T00:00:00.000",
        building: "10",
        street: "Main St",
        zip: "10001",
      },
      {
        camis: "9",
        name: "OTHER",
        borough: "Queens",
        grade: "A",
        score: 3,
        inspectionDate: "2026-09-30T00:00:00.000",
        building: "1",
        street: "Broadway",
        zip: "11101",
      },
    ]
  },
  loadRestaurants: async () => [listing({ id: 7, name: "Alpha", inspection_date: "9/9/2026", inspection_score: 12 })],
  applyWrites: async (batch) => {
    writes.push(...batch)
    return batch.length
  },
})
assert(first.rowsFetched === 3, "the summary counts fetched rows")
assert(first.restaurantsUpdated === 1, "the summary counts restaurants updated")
assert(first.newestInspectionDate === "2026-11-18", "the summary reports the newest parsed inspection date")
assert(first.plannedUpdates === 1 && writes.length === 1, "the newer Grade A row is the one written")
assert((writes[0] as { toDate: string; toGrade: string }).toDate === "11/18/2026", "the written date is the November inspection")
assert((writes[0] as { toGrade: string }).toGrade === "A", "the earlier B in the window does not win")

const second = await runDohmhRefresh({
  dry: false,
  now: new Date("2026-11-20T12:00:00.000Z"),
  fetchInspections: async () => [
    {
      camis: "1",
      name: "ALPHA",
      borough: "Manhattan",
      grade: "A",
      score: 4,
      inspectionDate: "2026-11-18T00:00:00.000",
      building: "10",
      street: "Main St",
      zip: "10001",
    },
  ],
  loadRestaurants: async () => [
    listing({ id: 7, name: "Alpha", inspection_grade: "A", inspection_score: 4, inspection_date: "11/18/2026", inspection_camis: "1" }),
  ],
  applyWrites: async () => {
    throw new Error("apply should not run when nothing changed")
  },
})
assert(second.restaurantsUpdated === 0 && second.plannedUpdates === 0, "running the refresh again updates nothing")

let dryApplied = false
const dry = await runDohmhRefresh({
  dry: true,
  now: new Date("2026-11-20T12:00:00.000Z"),
  fetchInspections: async () => [
    {
      camis: "1",
      name: "ALPHA",
      borough: "Manhattan",
      grade: "A",
      score: 4,
      inspectionDate: "2026-11-18T00:00:00.000",
      building: "10",
      street: "Main St",
      zip: "10001",
    },
  ],
  loadRestaurants: async () => [listing({ id: 7, name: "Alpha", inspection_date: "9/9/2026" })],
  applyWrites: async () => {
    dryApplied = true
    return 1
  },
})
assert(dry.dryRun && dry.restaurantsUpdated === 0 && dry.plannedUpdates === 1 && !dryApplied, "a dry run plans the write and does not apply it")

assert(
  pinnedCamisIds().join("|") === "40373113|41577301|50035115|50153941|50100184|50107414|50073822|50144424|50105429|50126944|50002692|50093238|50091553|50166155|50184479|50008140|40397676",
  "the reviewed pin list is the verified CAMIS ids"
)
assert(pinnedCamisForSlug("astro") === "40373113", "astro stays pinned to 40373113")
assert(pinnedCamisForSlug("coppelia") === "41577301", "coppelia is pinned to 41577301")
assert(pinnedCamisForSlug("cross-bay-deli-grill") === "50035115", "cross bay deli is pinned to 50035115")
assert(pinnedCamisForSlug("broad-nosh-bagels-deli-catering-42nd-street") === "50153941", "broad nosh 42nd street is pinned to 50153941")
assert(pinnedCamisForSlug("crab-house-nyc") === "50100184", "crab house nyc is pinned to 50100184")
assert(pinnedCamisForSlug("au-zaatar-midtown-east") === "50107414", "au zaatar midtown east is pinned to 50107414")
assert(pinnedCamisForSlug("alimama-tea") === "50073822", "alimama tea is pinned to 50073822")
assert(pinnedCamisForSlug("fogo-de-cho-brazilian-steakhouse-downtown") === "50144424", "fogo de chao downtown is pinned to 50144424")
assert(pinnedCamisForSlug("the-good-good") === "50105429", "the good good is pinned to 50105429")
assert(pinnedCamisForSlug("mitr-thai-restaurant") === "50126944", "mitr thai is pinned to 50126944")
assert(pinnedCamisForSlug("tao-downtown-restaurant") === "50002692", "tao downtown is pinned to 50002692")
assert(pinnedCamisForSlug("cheli-flushing") === "50093238", "cheli flushing is pinned to 50093238")
assert(pinnedCamisForSlug("el-campeon-de-los-pollos-1") === "50091553", "el campeon de los pollos is pinned to 50091553")
assert(pinnedCamisForSlug("figo-pizza-halal") === "50166155", "figo pizza halal is pinned to 50166155")
assert(pinnedCamisForSlug("oyishi-sushi-80-st") === "50184479", "oyishi 80 st is pinned to 50184479")
assert(pinnedCamisForSlug("chopt-battery") === "50008140", "chopt battery is pinned to 50008140")
assert(pinnedCamisForSlug("mortons-the-steakhouse-midtown") === "40397676", "mortons midtown is pinned to 40397676")
const pinWhere = dohmhPinnedCamisWhere(["40373113"])
assert(pinWhere === "camis in('40373113')", "a pinned CAMIS filter lists that id")
assert(!pinWhere.includes("inspection_date"), "the pinned CAMIS filter has no inspection date floor")
assert(new URL(dohmhPinnedCamisUrl(["40373113"], 0, 5000)).searchParams.get("$where") === pinWhere, "the pin URL carries the camis filter")
let rejectedCamis = false
try {
  dohmhPinnedCamisWhere(["40373113' OR 1=1"])
} catch {
  rejectedCamis = true
}
assert(rejectedCamis, "a CAMIS that is not digits is rejected")

let pinFetchWhere = ""
const pinFetched = await fetchDohmhInspections({
  where: dohmhPinnedCamisWhere(pinnedCamisIds()),
  pageSize: 2,
  maxRows: 4,
  fetchImpl: async (input) => {
    pinFetchWhere = new URL(String(input)).searchParams.get("$where") ?? ""
    return new Response(JSON.stringify([
      { camis: "40373113", dba: "ASTRO RESTAURANT", boro: "Manhattan", grade: "A", score: "12", inspection_date: "2026-01-27T00:00:00.000", building: "101", street: "WEST 55 STREET", zipcode: "10019" },
    ]), { status: 200 })
  },
})
assert(
  pinFetchWhere === "camis in('40373113','41577301','50035115','50153941','50100184','50107414','50073822','50144424','50105429','50126944','50002692','50093238','50091553','50166155','50184479','50008140','40397676')" && !pinFetchWhere.includes("inspection_date"),
  "the pin pull requests camis in (...) and no date window"
)
assert(pinFetched.length === 1 && pinFetched[0].camis === "40373113" && pinFetched[0].score === 12 && pinFetched[0].grade === "A", "the pin pull keeps the grade and score from the city row")
assert(pinFetched[0].inspectionDate === "2026-01-27T00:00:00.000", "the pin pull keeps the inspection date from the city row")

const astroAddress = "1361 6th Ave, New York, NY 10019"
const astroRow = {
  camis: "40373113",
  name: "ASTRO RESTAURANT",
  borough: "Manhattan",
  grade: "A" as const,
  score: 12,
  inspectionDate: "2026-01-27T00:00:00.000",
  building: "101",
  street: "WEST 55 STREET",
  zip: "10019",
}
const otherAstroPermit = snapshot({
  camis: "99999999",
  name: "Astro",
  inspectionDate: "2026-12-01",
  grade: "B",
  score: 20,
  addressKey: addressKeyFromListing(astroAddress),
})
const pinnedOld = planInspectionUpdates(
  [
    listing({
      id: 434,
      slug: "astro",
      name: "Astro",
      address: astroAddress,
      inspection_grade: null,
      inspection_score: null,
      inspection_date: null,
      inspection_camis: null,
    }),
    listing({
      id: 435,
      slug: "not-pinned",
      name: "Astro",
      address: astroAddress,
      inspection_grade: null,
      inspection_score: null,
      inspection_date: null,
      inspection_camis: null,
    }),
    listing({ id: 1, name: "Alpha", inspection_date: "9/9/2026", inspection_score: 12 }),
  ],
  [
    ...snapshotsFromInspections([astroRow]),
    snapshot({ camis: "100", name: "Alpha", inspectionDate: "2026-12-10" }),
  ]
)
const astroWrite = pinnedOld.writes.find((write) => write.id === 434)
assert(
  astroWrite?.matchedBy === "camis" && astroWrite.camis === "40373113" && astroWrite.toGrade === "A" && astroWrite.toScore === 12 && astroWrite.toDate === "1/27/2026",
  "a pinned slug matches its CAMIS even when the inspection is older than 14 days and the names differ"
)
assert(!pinnedOld.writes.some((write) => write.id === 435), "an unpinned Astro name does not take the ASTRO RESTAURANT CAMIS")
assert(
  pinnedOld.writes.some((write) => write.id === 1 && write.toDate === "12/10/2026" && write.toGrade === "A"),
  "an unpinned name and address match still writes"
)
const pinNoFallthrough = planInspectionUpdates(
  [listing({
    id: 434,
    slug: "astro",
    name: "Astro",
    address: astroAddress,
    inspection_grade: null,
    inspection_score: null,
    inspection_date: null,
  })],
  [otherAstroPermit]
)
assert(pinNoFallthrough.writes.length === 0 && pinNoFallthrough.unmatched === 1, "a pin does not fall through to a different CAMIS at the same name")
const unpinnedName = planInspectionUpdates(
  [listing({
    id: 435,
    slug: "not-pinned",
    name: "Astro",
    address: astroAddress,
    inspection_grade: null,
    inspection_score: null,
    inspection_date: null,
  })],
  [otherAstroPermit]
)
assert(
  unpinnedName.writes.length === 1 && unpinnedName.writes[0].camis === "99999999" && unpinnedName.writes[0].toGrade === "B",
  "without a pin, the same name and address still match"
)

const pinWrites: Array<{ id: number; camis: string; toGrade: string | null; toScore: number | null; toDate: string }> = []
let pinWindowSince = ""
let pinFetchCalls = 0
const pinnedRefresh = await runDohmhRefresh({
  dry: false,
  now: new Date("2026-12-15T12:00:00.000Z"),
  fetchInspections: async (since) => {
    pinWindowSince = since
    return []
  },
  fetchPinnedInspections: async () => {
    pinFetchCalls += 1
    return [astroRow]
  },
  loadRestaurants: async () => [
    listing({
      id: 434,
      slug: "astro",
      name: "Astro",
      address: astroAddress,
      inspection_grade: null,
      inspection_score: null,
      inspection_date: null,
      inspection_camis: null,
    }),
    listing({
      id: 435,
      slug: "not-pinned",
      name: "Astro",
      address: astroAddress,
      inspection_grade: null,
      inspection_score: null,
      inspection_date: null,
    }),
  ],
  applyWrites: async (batch) => {
    pinWrites.push(...batch)
    return batch.length
  },
  applyLatestWrites: async () => {
    throw new Error("a graded pin row should not write the pending inspection columns")
  },
})
assert(pinWindowSince === "2026-12-01", "the window fetch stays at 14 days on 15 December 2026")
assert(pinFetchCalls === 1 && pinnedRefresh.rowsFetched === 1, "pinned rows are fetched even when the 14-day window is empty")
assert(
  pinWrites.length === 1 && pinWrites[0].id === 434 && pinWrites[0].camis === astroRow.camis && pinWrites[0].toGrade === astroRow.grade && pinWrites[0].toScore === astroRow.score && pinWrites[0].toDate === "1/27/2026",
  "the refresh writes the pinned CAMIS grade, score, and date from the fetched row"
)
assert(pinnedRefresh.restaurantsUpdated === 1 && pinnedRefresh.plannedUpdates === 1, "the summary counts the pinned write")

const refreshRoute = readFileSync(join(process.cwd(), "src/app/api/cron/refresh-dohmh/route.ts"), "utf8")
assert(refreshRoute.includes("fetchPinnedInspections"), "the cron passes pinned CAMIS rows into the refresh")
assert(refreshRoute.includes("dohmhPinnedCamisWhere"), "the cron fetches pinned CAMIS rows with a camis filter")

const vercel = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as {
  crons: Array<{ path: string; schedule: string }>
}
const refreshCron = vercel.crons.find((cron) => cron.path === "/api/cron/refresh-dohmh")
const catchupCron = vercel.crons.find((cron) => cron.path === "/api/cron/refresh-dohmh?catchup=1")
const newsletterCron = vercel.crons.find((cron) => cron.path === "/api/cron/newsletter-weekly")
assert(refreshCron?.schedule === "0 12 * * *", "the refresh cron runs every day at 12:00 UTC")
assert(catchupCron?.schedule === "0 16 * * *", "the catch-up cron runs every day at 16:00 UTC")
assert(newsletterCron === undefined, "weekly newsletter sends stay off")

process.env.CRON_SECRET = "cron-secret"
let ranDry: boolean | null = null
const unauthorized = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?dry=1"),
  async () => {
    throw new Error("unauthorized calls must not run")
  }
)
assert(unauthorized.status === 401, "the cron route rejects a request without CRON_SECRET")

const dryResponse = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?dry=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async (options) => {
    ranDry = options.dry
    const body: DohmhRefreshResult = {
      dryRun: options.dry,
      since: "2026-11-06",
      rowsFetched: 4,
      restaurantsUpdated: options.dry ? 0 : 4,
      plannedUpdates: 4,
      newestInspectionDate: "2026-11-18",
      matched: 4,
      skippedNameOnly: 0,
      skippedOlder: 0,
      unchanged: 0,
    }
    return body
  }
)
const dryBody = await dryResponse.json()
assert(dryResponse.status === 200 && ranDry === true, "dry=1 runs the refresh as a dry run")
assert(dryBody.rowsFetched === 4 && dryBody.restaurantsUpdated === 0 && dryBody.newestInspectionDate === "2026-11-18", "the dry-run response includes the summary")

const failed = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => {
    throw new Error("secret-token exploded")
  }
)
const failedBody = await failed.json()
assert(failed.status === 500 && failedBody.error === "refresh failed", "a failed refresh returns a generic error")
assert(!JSON.stringify(failedBody).includes("secret-token"), "the error response does not include the failure detail")

assert(inspectionRefreshPaths({ dryRun: true, restaurantsUpdated: 4 }).length === 0, "a dry run does not revalidate pages")
assert(inspectionRefreshPaths({ dryRun: false, restaurantsUpdated: 0 }).length === 0, "a refresh that writes nothing does not revalidate pages")
const refreshPaths = inspectionRefreshPaths({ dryRun: false, restaurantsUpdated: 3 })
assert(refreshPaths.includes("/restaurants/[slug]"), "a grade change marks listing pages stale")
assert(
  refreshPaths.includes("/nyc/[borough]/healthy-restaurants") &&
    refreshPaths.includes("/nyc/[borough]/[neighborhood]/healthy-restaurants"),
  "a grade change marks borough and neighbourhood hubs stale"
)

const updatedBody = {
  dryRun: false,
  since: "2026-11-06",
  rowsFetched: 4,
  restaurantsUpdated: 3,
  plannedUpdates: 3,
  newestInspectionDate: "2026-11-18",
  matched: 3,
  skippedNameOnly: 0,
  skippedOlder: 0,
  unchanged: 1,
}
let revalidated = 0
const updated = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => updatedBody,
  (result) => {
    revalidated = inspectionRefreshPaths(result).length
  }
)
assert(
  updated.status === 200 && revalidated === refreshPaths.length,
  "a successful refresh revalidates listing and hub paths"
)

const revalidateFailed = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => updatedBody,
  () => {
    throw new Error("revalidate exploded")
  }
)
const revalidateBody = await revalidateFailed.json()
assert(
  revalidateFailed.status === 200 && revalidateBody.restaurantsUpdated === 3,
  "a revalidation failure still reports the completed refresh"
)

function markerFor(already: boolean): { marker: DohmhRefreshMarker; marks: string[]; checks: number } {
  const marks: string[] = []
  const state = { checks: 0 }
  return {
    marks,
    get checks() {
      return state.checks
    },
    marker: {
      async alreadyRan() {
        state.checks += 1
        return already
      },
      async markRan(utcDate) {
        marks.push(utcDate)
      },
    },
  }
}

const skipMarker = markerFor(true)
const skipLogs: string[] = []
const originalSkipInfo = console.info
console.info = (message?: unknown) => {
  skipLogs.push(String(message))
}
const skipped = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?catchup=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => {
    throw new Error("a catch-up that already ran must not fetch")
  },
  () => {
    throw new Error("a skipped catch-up must not revalidate")
  },
  skipMarker.marker
)
console.info = originalSkipInfo
const skipBody = await skipped.json()
assert(skipped.status === 200 && skipBody.skipped === true && skipBody.reason === "already_ran_today", "a catch-up that already ran returns a skip")
assert(skipMarker.checks === 1 && skipMarker.marks.length === 0, "the skip reads the marker and does not write it")
assert(
  skipLogs.some((line) => line === JSON.stringify({ event: "dohmh_refresh_skip", reason: "already_ran_today" })),
  "a catch-up that already ran logs dohmh_refresh_skip"
)

const freshMarker = markerFor(false)
let catchupDry: boolean | null = null
const catchupRun = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?catchup=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async (options) => {
    catchupDry = options.dry
    return updatedBody
  },
  () => {},
  freshMarker.marker
)
const catchupBody = await catchupRun.json()
assert(catchupRun.status === 200 && catchupDry === false && catchupBody.restaurantsUpdated === 3, "a catch-up with no marker runs the refresh")
assert(
  freshMarker.checks === 1 && freshMarker.marks.length === 1 && freshMarker.marks[0] === dohmhRefreshUtcDate(),
  "a successful catch-up records today's UTC date"
)

const primaryMarker = markerFor(true)
let primaryRan = false
const primary = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => {
    primaryRan = true
    return updatedBody
  },
  () => {},
  primaryMarker.marker
)
assert(primary.status === 200 && primaryRan && primaryMarker.checks === 0, "the 12:00 run does not skip when today's marker is set")
assert(primaryMarker.marks.length === 1, "the 12:00 run records a successful refresh")

const dryMarker = markerFor(true)
let dryCatchupRan = false
const dryCatchup = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?catchup=1&dry=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async (options) => {
    dryCatchupRan = options.dry
    return { ...updatedBody, dryRun: true, restaurantsUpdated: 0 }
  },
  () => {},
  dryMarker.marker
)
assert(dryCatchup.status === 200 && dryCatchupRan && dryMarker.checks === 0 && dryMarker.marks.length === 0, "a dry catch-up does not read or write the success marker")

const failedMarker = markerFor(false)
const failedCatchup = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?catchup=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => {
    throw new Error("upstream down")
  },
  () => {},
  failedMarker.marker
)
assert(failedCatchup.status === 500 && failedMarker.marks.length === 0, "a failed catch-up does not record a success")

const brokenMarker: DohmhRefreshMarker = {
  async alreadyRan() {
    throw new Error("cache unavailable")
  },
  async markRan() {
    throw new Error("cache write failed")
  },
}
const brokenLogs: string[] = []
const originalBrokenError = console.error
console.error = (message?: unknown) => {
  brokenLogs.push(String(message))
}
const broken = await handleDohmhRefreshCron(
  new Request("https://www.eatrealfoodnyc.com/api/cron/refresh-dohmh?catchup=1", {
    headers: { authorization: "Bearer cron-secret" },
  }),
  async () => updatedBody,
  () => {},
  brokenMarker
)
console.error = originalBrokenError
assert(broken.status === 200, "a marker that cannot be read does not block the catch-up")
assert(
  brokenLogs.some((line) => {
    const parsed = JSON.parse(line) as { event?: string; message?: string }
    return parsed.event === "dohmh_refresh_marker_failed" && parsed.message === "cache write failed"
  }),
  "a marker write failure is logged and the refresh still succeeds"
)

console.log("\nDOHMH refresh tests passed")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
