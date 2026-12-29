import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { Prisma } from "@prisma/client"
import {
  GRADE_ALERT_ANALYTICS_EVENT,
  GRADE_ALERT_BUTTON,
  GRADE_ALERT_CTR_RESTAURANT_SLUGS,
  GRADE_ALERT_EVENT,
  GRADE_ALERT_HEADLINE,
  GRADE_ALERT_HONEYPOT_FIELD,
  GRADE_ALERT_LINE,
  GRADE_ALERT_OUTCOMES,
  GRADE_ALERT_SUCCESS,
  GRADE_ALERT_UNAVAILABLE,
  cleanGradeAlertCamis,
  cleanGradeAtSignup,
  gradeAlertFormVisible,
  gradeAlertGradeCode,
  gradeAlertLog,
  gradeAlertResult,
  isMissingGradeAlertsTable,
  runGradeAlert,
  type GradeAlertFields,
  type GradeAlertPublic,
  type GradeAlertRow,
} from "../lib/grade-alerts"
import { WEEKLY_PICKS_EXCLUDED_SLUGS, weeklyPicksExcluded } from "../lib/weekly-grade-a-picks"

const EM = "\u2014"
const EN = "\u2013"
const AUTOFILL_TOKENS = ["company", "name", "email", "url", "website", "org", "address", "phone"]

const CTR_RESTAURANTS = [
  "annapurna-bhavan",
  "charcoal-grill-modern-buffet",
  "tonys-di-napoli",
  "bonys-fidi-deli",
  "boon-dee-moo-ka-ta-thai-bbq",
  "overthrow-hospitality",
  "akino",
  "nomad",
  "astro",
]

assert.equal(CTR_RESTAURANTS.length, 9)
assert.deepEqual([...GRADE_ALERT_CTR_RESTAURANT_SLUGS], CTR_RESTAURANTS)
assert.equal(WEEKLY_PICKS_EXCLUDED_SLUGS.length, 11)
for (const slug of CTR_RESTAURANTS) {
  assert.equal(weeklyPicksExcluded(slug), true, slug)
  assert.equal(gradeAlertFormVisible(slug), false, slug)
}
for (const slug of ["nyc-health-grades-explained", "healthy-breakfast-nyc"]) {
  assert.equal(weeklyPicksExcluded(slug), true, slug)
  assert.equal(gradeAlertFormVisible(slug), false, slug)
  assert.equal(GRADE_ALERT_CTR_RESTAURANT_SLUGS.includes(slug as (typeof GRADE_ALERT_CTR_RESTAURANT_SLUGS)[number]), false)
}
assert.equal(gradeAlertFormVisible("sweetgreen"), true)
assert.equal(gradeAlertFormVisible(undefined), true)

assert.equal(gradeAlertGradeCode("A", "A"), "A")
assert.equal(gradeAlertGradeCode("B", "B"), "B")
assert.equal(gradeAlertGradeCode("", "grade pending"), "pending")
assert.equal(gradeAlertGradeCode("", "none"), "")
assert.equal(cleanGradeAtSignup("A"), "A")
assert.equal(cleanGradeAtSignup("pending"), "pending")
assert.equal(cleanGradeAtSignup("Grade A"), null)
assert.equal(cleanGradeAtSignup(""), null)
assert.equal(cleanGradeAlertCamis("50012345"), "50012345")
assert.equal(cleanGradeAlertCamis("abc"), null)
assert.equal(cleanGradeAlertCamis(""), null)

for (const token of AUTOFILL_TOKENS) {
  assert.equal(GRADE_ALERT_HONEYPOT_FIELD.toLowerCase().includes(token), false, token)
}

const copy = [GRADE_ALERT_HEADLINE, GRADE_ALERT_LINE, GRADE_ALERT_BUTTON, GRADE_ALERT_SUCCESS, GRADE_ALERT_UNAVAILABLE]
for (const line of copy) {
  assert.equal(line.includes(EM), false, line)
  assert.equal(line.includes(EN), false, line)
}

const newFiles = [
  "../lib/grade-alerts.ts",
  "../lib/grade-alert-copy.ts",
  "../app/actions/grade-alert.ts",
  "../components/grade-change-alert-form.tsx",
  "../scripts/test-grade-alert.ts",
  "../../prisma/migrations/20261217160000_grade_change_alerts/migration.sql",
  "../../docs/grade-change-alerts-migration-2026-12-17.sql",
]
for (const file of newFiles) {
  const text = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(text.includes(EM), false, file)
  assert.equal(text.includes(EN), false, file)
}

const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8")
const model = schema.slice(schema.indexOf("model GradeChangeAlert"))
assert.ok(model.startsWith("model GradeChangeAlert"))
assert.equal(model.includes(EM), false)
assert.equal(model.includes(EN), false)
assert.match(model, /@@map\("grade_change_alerts"\)/)
assert.match(model, /@@unique\(\[email, restaurant_slug\]/)
assert.match(model, /@@index\(\[restaurant_slug\]/)
assert.match(model, /restaurant_camis\s+String\?/)
assert.match(model, /grade_at_signup\s+String\?/)
assert.match(model, /unsubscribed_at\s+DateTime\?/)

const migration = readFileSync(new URL("../../prisma/migrations/20261217160000_grade_change_alerts/migration.sql", import.meta.url), "utf8")
const docsSql = readFileSync(new URL("../../docs/grade-change-alerts-migration-2026-12-17.sql", import.meta.url), "utf8")
assert.match(migration, /CREATE TABLE IF NOT EXISTS "grade_change_alerts"/)
assert.match(migration, /ON "grade_change_alerts"\("email", "restaurant_slug"\)/)
assert.match(docsSql, /CREATE TABLE IF NOT EXISTS "grade_change_alerts"/)
assert.match(docsSql, /"unsubscribed_at" TIMESTAMP\(3\)/)

const page = readFileSync(new URL("../app/restaurants/[slug]/page.tsx", import.meta.url), "utf8")
const formAt = page.indexOf("<GradeChangeAlertForm")
const glanceAt = page.indexOf("<InspectionGlanceBlock")
const gradeAt = page.indexOf('<dt className="eyebrow">Grade</dt>')
const bottomAt = page.indexOf("<NewsletterSignup sourcePath={`/restaurants/${restaurant.slug}`} />")
assert.ok(glanceAt >= 0 && formAt > glanceAt && gradeAt > formAt)
assert.ok(bottomAt > gradeAt)
assert.match(page, /\{!weeklyPicksExcluded\(restaurant\.slug\) && \(/)
assert.equal(page.split("<GradeChangeAlertForm").length - 1, 1)
assert.match(page, /weeklyPicksExcluded\(restaurant\.slug\) \|\| closedNoReopen \? \(/)
assert.match(page, /<NewsletterSignup sourcePath=\{`\/restaurants\/\$\{restaurant\.slug\}`\} \/>/)
assert.match(page, /<WeeklyGradeAPicks placement="restaurant"/)
const inserted = page.slice(page.indexOf("{!weeklyPicksExcluded(restaurant.slug) && ("), gradeAt)
assert.equal(inserted.includes(EM), false)
assert.equal(inserted.includes(EN), false)

const form = readFileSync(new URL("../components/grade-change-alert-form.tsx", import.meta.url), "utf8")
assert.match(form, /name="restaurant_slug"/)
assert.match(form, /name="restaurant_camis"/)
assert.match(form, /name="grade_at_signup"/)
assert.match(form, /name="started_at"/)
assert.match(form, /GRADE_ALERT_HONEYPOT_FIELD/)
assert.match(form, /display:\s*"none"/)
assert.match(form, /tabIndex=\{-1\}/)
assert.match(form, /autoComplete="off"/)
assert.match(form, /NewsletterTurnstile/)
assert.match(form, /@\/lib\/grade-alert-copy/)
assert.equal(form.includes("@/lib/grade-alerts"), false)
assert.equal(form.includes("from \"@/lib/db\""), false)
assert.match(form, /name="email"/)
assert.match(form, new RegExp(`track\\(${GRADE_ALERT_ANALYTICS_EVENT}|track\\(GRADE_ALERT_ANALYTICS_EVENT`))
assert.match(form, /if \(result\.delivery\)/)
assert.match(form, /delivery: result\.delivery/)
assert.equal(form.includes('result.status === "saved") track'), false)

const action = readFileSync(new URL("../app/actions/grade-alert.ts", import.meta.url), "utf8")
assert.match(action, /verifyNewsletterTurnstile/)
assert.match(action, /newsletterDomainHasMx/)
assert.match(action, /allowNewsletterSignup/)
assert.match(action, /newsletterTurnstileMode/)
assert.match(action, /isMissingGradeAlertsTable/)
assert.match(action, /runGradeAlert/)
assert.match(action, /gradeAlertResult\("unavailable"\)/)

const lib = readFileSync(new URL("../lib/grade-alerts.ts", import.meta.url), "utf8")
assert.match(lib, /newsletterRoleLocal/)
assert.match(lib, /newsletterGmailDotBomb/)
assert.match(lib, /inspectNewsletterTrap/)
assert.match(lib, /isNewsletterEmail/)
assert.match(lib, /ON CONFLICT \("email", "restaurant_slug"\) DO NOTHING/)
assert.match(lib, /mode\.mode !== "enforced" && trap\.detail === "empty"/)
assert.match(lib, /P2021/)
assert.match(lib, /42P01/)

const pkg = readFileSync(new URL("../../package.json", import.meta.url), "utf8")
assert.match(pkg, /tsx src\/scripts\/test-grade-alert\.ts/)

const now = 1_700_000_000_000

function fields(overrides: Partial<GradeAlertFields> = {}): GradeAlertFields {
  return {
    email: "diner@example.com",
    restaurantSlug: "sweetgreen",
    restaurantCamis: "50012345",
    gradeAtSignup: "A",
    sourcePath: "/restaurants/sweetgreen",
    honeypot: "",
    startedAt: String(now - 10_000),
    turnstileToken: "",
    ...overrides,
  }
}

type Calls = { turnstile: number; mx: number; rate: number; write: number; row: GradeAlertRow | null }

function harness(overrides: {
  turnstileMode?: { mode: "disabled" } | { mode: "enforced" }
  turnstile?: "passed" | "failed" | "skipped"
  mx?: boolean
  rate?: boolean
  write?: () => Promise<"created" | "duplicate">
} = {}) {
  const calls: Calls = { turnstile: 0, mx: 0, rate: 0, write: 0, row: null }
  const options = {
    now,
    turnstileMode: overrides.turnstileMode ?? { mode: "disabled" as const },
    verifyTurnstile: async () => {
      calls.turnstile += 1
      return overrides.turnstile ?? "skipped"
    },
    domainHasMx: async () => {
      calls.mx += 1
      return overrides.mx ?? true
    },
    allowSignup: () => {
      calls.rate += 1
      return overrides.rate ?? true
    },
    write: async (row: GradeAlertRow) => {
      calls.write += 1
      calls.row = row
      if (overrides.write) return overrides.write()
      return "created" as const
    },
  }
  return { calls, options }
}

async function run(input: Partial<GradeAlertFields>, overrides: Parameters<typeof harness>[0] = {}) {
  const { calls, options } = harness(overrides)
  const decision = await runGradeAlert(fields(input), "203.0.113.8", options)
  return { decision, calls }
}

function assertError(decision: GradeAlertPublic, outcome: GradeAlertPublic["outcome"], error: string) {
  assert.equal(decision.outcome, outcome)
  assert.equal(decision.result.ok, false)
  assert.equal(decision.result.ok ? "" : decision.result.error, error)
  assert.equal(JSON.stringify(decision.result).includes(outcome) && outcome !== "unavailable", false)
}

async function main() {
const created = await run({})
assert.equal(created.decision.outcome, "created")
assert.equal(created.decision.result.ok, true)
assert.equal(created.decision.result.ok && created.decision.result.delivery, "created")
assert.equal(created.calls.turnstile, 1)
assert.equal(created.calls.mx, 1)
assert.equal(created.calls.rate, 1)
assert.equal(created.calls.write, 1)
assert.equal(created.calls.row?.email, "diner@example.com")
assert.equal(created.calls.row?.restaurantSlug, "sweetgreen")
assert.equal(created.calls.row?.restaurantCamis, "50012345")
assert.equal(created.calls.row?.gradeAtSignup, "A")
assert.equal(created.calls.row?.sourcePath, "/restaurants/sweetgreen")
const createdLog = gradeAlertLog(created.decision)
assert.equal(createdLog.event, GRADE_ALERT_EVENT)
assert.equal(createdLog.restaurant_slug, "sweetgreen")
assert.equal("email" in createdLog, false)

const duplicate = await run({}, { write: async () => "duplicate" })
assert.equal(duplicate.decision.outcome, "duplicate")
assert.equal(duplicate.decision.result.ok, true)
assert.equal(duplicate.decision.result.ok && duplicate.decision.result.delivery, "duplicate")
assert.equal(gradeAlertResult("duplicate").ok && gradeAlertResult("created").ok, true)
assert.equal(
  (gradeAlertResult("duplicate").ok ? gradeAlertResult("duplicate") : null)?.ok,
  true
)
assert.equal(GRADE_ALERT_SUCCESS.includes(EM), false)

const honeypot = await run({ honeypot: "filled" })
assert.equal(honeypot.decision.outcome, "honeypot")
assert.equal(honeypot.decision.result.ok, true)
assert.equal(honeypot.decision.result.ok && "delivery" in honeypot.decision.result, false)
assert.equal(honeypot.calls.turnstile, 0)
assert.equal(honeypot.calls.mx, 0)
assert.equal(honeypot.calls.rate, 0)
assert.equal(honeypot.calls.write, 0)
assert.equal(JSON.stringify(honeypot.decision.result).includes("honeypot"), false)

const role = await run({ email: "info@example.com" })
assertError(role.decision, "invalid_email", "Enter a valid email address.")
assert.equal(role.calls.write, 0)

const dots = await run({ email: "a.b.c.d.e@gmail.com" })
assertError(dots.decision, "invalid_email", "Enter a valid email address.")
const threeDots = await run({ email: "a.b.c.d@gmail.com" })
assert.equal(threeDots.decision.outcome, "created")

const fast = await run({ startedAt: String(now) })
assertError(fast.decision, "too_fast", "Please wait a moment and try the form again.")
assert.equal(fast.calls.turnstile, 0)

const malformed = await run({ startedAt: "12.5" })
assertError(malformed.decision, "invalid_trap", "That signup could not be saved. Refresh the page and try again.")

const emptyOff = await run({ startedAt: "" })
assertError(emptyOff.decision, "invalid_trap", "That signup could not be saved. Refresh the page and try again.")
assert.equal(emptyOff.decision.detail, "empty")
assert.equal(emptyOff.calls.turnstile, 1)
assert.equal(emptyOff.calls.mx, 0)

const emptyOn = await run(
  { startedAt: "", turnstileToken: "token" },
  { turnstileMode: { mode: "enforced" }, turnstile: "passed" }
)
assert.equal(emptyOn.decision.outcome, "created")
assert.equal(emptyOn.calls.write, 1)

const blocked = await run(
  { turnstileToken: "token" },
  { turnstileMode: { mode: "enforced" }, turnstile: "failed" }
)
assertError(blocked.decision, "turnstile_failed", "Please complete the verification and try again.")
assert.equal(blocked.calls.mx, 0)

const noMx = await run({}, { mx: false })
assertError(noMx.decision, "invalid_email", "Enter a valid email address.")
assert.equal(noMx.calls.rate, 0)
assert.equal(noMx.calls.write, 0)

const limited = await run({}, { rate: false })
assertError(limited.decision, "rate_limited", "Too many signups from this network. Try again in a few minutes.")
assert.equal(limited.calls.write, 0)

const badSlug = await run({ restaurantSlug: "not a slug", sourcePath: "/restaurants/not a slug" })
assertError(badSlug.decision, "invalid_restaurant", "That signup could not be saved. Refresh the page and try again.")
assert.equal(badSlug.calls.turnstile, 0)

const badSource = await run({ sourcePath: "/restaurants/other" })
assertError(badSource.decision, "invalid_restaurant", "That signup could not be saved. Refresh the page and try again.")

const cleaned = await run({ restaurantCamis: "nope", gradeAtSignup: "Grade A", email: "  Diner@Example.com " })
assert.equal(cleaned.decision.outcome, "created")
assert.equal(cleaned.calls.row?.email, "diner@example.com")
assert.equal(cleaned.calls.row?.restaurantCamis, null)
assert.equal(cleaned.calls.row?.gradeAtSignup, null)

const pending = await run({ gradeAtSignup: "pending", restaurantCamis: "" })
assert.equal(pending.calls.row?.gradeAtSignup, "pending")
assert.equal(pending.calls.row?.restaurantCamis, null)

const missing = await run({}, {
  write: async () => {
    throw new Prisma.PrismaClientKnownRequestError("The table grade_change_alerts does not exist in the current database.", {
      code: "P2021",
      clientVersion: "test",
    })
  },
})
assertError(missing.decision, "unavailable", GRADE_ALERT_UNAVAILABLE)
assert.equal(missing.calls.write, 1)

const missingSql = await run({}, {
  write: async () => {
    throw new Error('Raw query failed. Code: `42P01`. Message: relation "grade_change_alerts" does not exist')
  },
})
assertError(missingSql.decision, "unavailable", GRADE_ALERT_UNAVAILABLE)

const namedMissing = await run({}, {
  write: async () => {
    throw new Error('relation "grade_change_alerts" does not exist')
  },
})
assert.equal(namedMissing.decision.outcome, "unavailable")

const other = await run({}, { write: async () => { throw new Error("timeout") } })
assertError(other.decision, "insert_failed", "We couldn't save that signup. Please try again.")

assert.equal(isMissingGradeAlertsTable(new Prisma.PrismaClientKnownRequestError("missing", { code: "P2021", clientVersion: "test" })), true)
assert.equal(isMissingGradeAlertsTable(new Error("42P01")), true)
assert.equal(isMissingGradeAlertsTable(new Error('relation "grade_change_alerts" does not exist')), true)
assert.equal(isMissingGradeAlertsTable(new Prisma.PrismaClientKnownRequestError("column missing", { code: "P2022", clientVersion: "test" })), false)
assert.equal(isMissingGradeAlertsTable(new Error("connection reset")), false)

for (const outcome of GRADE_ALERT_OUTCOMES) {
  const result = gradeAlertResult(outcome)
  if (outcome === "honeypot") {
    assert.equal(result.ok, true)
    assert.equal(result.ok && "delivery" in result, false)
  } else if (outcome === "created" || outcome === "duplicate") {
    assert.equal(result.ok && result.delivery, outcome)
  } else {
    assert.equal(result.ok, false)
    if (outcome === "unavailable") assert.equal(result.ok ? "" : result.error, GRADE_ALERT_UNAVAILABLE)
  }
  const logged = gradeAlertLog({
    result,
    outcome,
    source: outcome === "honeypot" ? "/ada@example.com" : "/restaurants/sweetgreen",
    restaurantSlug: "sweetgreen",
    detail: null,
  })
  assert.equal(logged.event, GRADE_ALERT_EVENT)
  assert.equal("email" in logged, false)
  if (outcome === "honeypot") assert.equal(logged.source, null)
}

console.log("grade change alert tests passed")
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
