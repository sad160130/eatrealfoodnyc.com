import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { CTR_TEST_PATHS } from "../lib/page-freshness"
import {
  newsletterCountryCode,
  newsletterJunkEmail,
  newsletterSignupEmailOk,
} from "../lib/newsletter-email"
import {
  NEWSLETTER_PROMPT_HEADLINE,
  NEWSLETTER_PROMPT_MIN_VIEWS,
  NEWSLETTER_PROMPT_SUBHEAD,
  isNewsletterContentPath,
  newsletterPromptAllowedOnPath,
  newsletterPromptCopyHasDash,
  parseNewsletterPromptViews,
  recordNewsletterContentView,
  shouldShowNewsletterPrompt,
} from "../lib/newsletter-prompt"
import {
  NEWSLETTER_RECONFIRM_MAX_SENDS,
  newsletterReconfirmLiveEnabled,
  runNewsletterReconfirm,
  selectNewsletterReconfirm,
  type NewsletterReconfirmRow,
} from "../lib/newsletter-reconfirm"
import { newsletterSignupLog } from "../lib/newsletter-signup"
import { inspectNewsletterTrap, NEWSLETTER_HONEYPOT_FIELD, NEWSLETTER_MIN_SUBMIT_MS } from "../lib/newsletter-trap"
import { isNewsletterEmail } from "../lib/newsletter-token"
import { newsletterWeeklyMailingEmails, runNewsletterWeekly } from "../lib/newsletter-weekly"

const EM = "\u2014"
const EN = "\u2013"

assert.equal(NEWSLETTER_MIN_SUBMIT_MS >= 1500, true)
assert.equal(NEWSLETTER_MIN_SUBMIT_MS <= 2500, true)

const now = 1_700_000_000_000
const instant = inspectNewsletterTrap({ honeypot: "", startedAt: String(now), now })
assert.equal(instant.ok, false)
assert.equal(instant.ok ? "" : instant.reason, "too_fast")
const underTwoSeconds = inspectNewsletterTrap({ honeypot: "", startedAt: String(now - 1999), now })
assert.equal(underTwoSeconds.ok, false)
assert.equal(underTwoSeconds.ok ? "" : underTwoSeconds.reason, "too_fast")
const filled = inspectNewsletterTrap({ honeypot: "bot", startedAt: String(now - 10_000), now })
assert.equal(filled.ok, false)
assert.equal(filled.ok ? "" : filled.reason, "honeypot")
assert.equal(NEWSLETTER_HONEYPOT_FIELD, "nl_hp_field")

assert.equal(isNewsletterEmail("ada@example.com"), true)
assert.equal(isNewsletterEmail("a..b@example.com"), false)
assert.equal(isNewsletterEmail("a@example..com"), false)
assert.equal(newsletterSignupEmailOk("a..b@example.com"), false)
assert.equal(newsletterSignupEmailOk("ada@example.com"), true)
assert.equal(newsletterSignupEmailOk("a.b.c.d@gmail.com"), false)
assert.equal(newsletterSignupEmailOk("a.b.c@gmail.com"), true)
assert.equal(newsletterSignupEmailOk("firstname.lastname@gmail.com"), true)
assert.equal(newsletterJunkEmail("test@mailinator.com"), true)
assert.equal(newsletterSignupEmailOk("test@mailinator.com"), false)
assert.equal(newsletterSignupEmailOk("12345@gmail.com"), false)
assert.equal(newsletterSignupEmailOk("asdf@gmail.com"), false)
assert.equal(newsletterSignupEmailOk("reader@eatrealfoodnyc.com"), true)
assert.equal(newsletterCountryCode("us"), "US")
assert.equal(newsletterCountryCode("USA"), null)
assert.equal(newsletterCountryCode(""), null)
assert.equal(newsletterCountryCode(null), null)

const logged = newsletterSignupLog("created_sent", "/restaurants/ Superiority".replace(" Superiority", "lilia-williamsburg"), null, "US")
assert.equal(logged.source, "/restaurants/lilia-williamsburg")
assert.equal(logged.country, "US")
assert.equal(newsletterSignupLog("created_sent", "/restaurants/lilia", null, "usa").country, null)

assert.equal(CTR_TEST_PATHS.length, 12)
for (const path of CTR_TEST_PATHS) {
  assert.equal(isNewsletterContentPath(path) || path === "/nyc/manhattan/healthy-restaurants", true, path)
  assert.equal(newsletterPromptAllowedOnPath(path), false, path)
  assert.equal(
    shouldShowNewsletterPrompt({ path, views: 4, dismissed: false, signedUp: false }),
    false,
    path
  )
}

assert.equal(isNewsletterContentPath("/restaurants/lilia-williamsburg"), true)
assert.equal(isNewsletterContentPath("/guides/vegan-nyc-borough-guide"), true)
assert.equal(isNewsletterContentPath("/guides"), false)
assert.equal(isNewsletterContentPath("/nyc/manhattan/healthy-restaurants"), false)
assert.equal(newsletterPromptAllowedOnPath("/restaurants/lilia-williamsburg"), true)
assert.equal(NEWSLETTER_PROMPT_MIN_VIEWS, 2)

let views = parseNewsletterPromptViews(null)
views = recordNewsletterContentView(views, "/restaurants/lilia-williamsburg")
assert.equal(views.count, 1)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/restaurants/lilia-williamsburg",
    views: views.count,
    dismissed: false,
    signedUp: false,
  }),
  false
)
views = recordNewsletterContentView(views, "/restaurants/lilia-williamsburg")
assert.equal(views.count, 1)
views = recordNewsletterContentView(views, "/guides/vegan-nyc-borough-guide")
assert.equal(views.count, 2)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/guides/vegan-nyc-borough-guide",
    views: views.count,
    dismissed: false,
    signedUp: false,
  }),
  true
)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/guides/vegan-nyc-borough-guide",
    views: views.count,
    dismissed: true,
    signedUp: false,
  }),
  false
)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/guides/vegan-nyc-borough-guide",
    views: views.count,
    dismissed: false,
    signedUp: true,
  }),
  false
)
views = recordNewsletterContentView(views, "/restaurants/annapurna-bhavan")
assert.equal(views.count, 3)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/restaurants/annapurna-bhavan",
    views: views.count,
    dismissed: false,
    signedUp: false,
  }),
  false
)
assert.equal(
  shouldShowNewsletterPrompt({
    path: "/nyc/manhattan/healthy-restaurants",
    views: 3,
    dismissed: false,
    signedUp: false,
  }),
  false
)

assert.equal(newsletterPromptCopyHasDash(NEWSLETTER_PROMPT_HEADLINE), false)
assert.equal(newsletterPromptCopyHasDash(NEWSLETTER_PROMPT_SUBHEAD), false)
assert.equal(NEWSLETTER_PROMPT_HEADLINE.includes(EM) || NEWSLETTER_PROMPT_HEADLINE.includes(EN), false)
assert.equal(NEWSLETTER_PROMPT_SUBHEAD.toLowerCase().includes("best"), false)
assert.equal(NEWSLETTER_PROMPT_SUBHEAD.toLowerCase().includes("safe"), false)
assert.match(NEWSLETTER_PROMPT_SUBHEAD, /NYC DOHMH/)
assert.match(NEWSLETTER_PROMPT_HEADLINE, /Weekly Newly Graded A in NYC/)

assert.equal(newsletterReconfirmLiveEnabled({}), false)
assert.equal(newsletterReconfirmLiveEnabled({ NEWSLETTER_RECONFIRM_LIVE: "1" }), true)
assert.equal(NEWSLETTER_RECONFIRM_MAX_SENDS, 20)

function row(email: string, createdAt: string): NewsletterReconfirmRow {
  return { email, confirmed: false, createdAt: new Date(createdAt) }
}

const reminderNow = new Date("2026-12-06T14:00:00.000Z")
const signedUp = "2026-12-05T13:00:00.000Z"
assert.equal(selectNewsletterReconfirm([row("a..b@example.com", signedUp)], reminderNow).length, 0)
assert.equal(selectNewsletterReconfirm([row("test@mailinator.com", signedUp)], reminderNow).length, 0)
assert.equal(selectNewsletterReconfirm([row("sales@example.com", signedUp)], reminderNow).length, 0)
assert.equal(selectNewsletterReconfirm([row("reader@example.com", signedUp)], reminderNow).length, 1)
assert.equal(
  selectNewsletterReconfirm([{ ...row("reader@example.com", signedUp), confirmed: true }], reminderNow).length,
  0
)

const many = Array.from({ length: 25 }, (_, index) => row(`reader-${index}@example.com`, signedUp))
assert.equal(selectNewsletterReconfirm(many, reminderNow).length, NEWSLETTER_RECONFIRM_MAX_SENDS)

assert.deepEqual(newsletterWeeklyMailingEmails(["reader@example.com", "a..b@example.com", "test@mailinator.com"]), [
  "reader@example.com",
])
assert.deepEqual(newsletterWeeklyMailingEmails([]), [])

const form = readFileSync(new URL("../components/newsletter-signup-form.tsx", import.meta.url), "utf8")
const prompt = readFileSync(new URL("../components/newsletter-page-prompt.tsx", import.meta.url), "utf8")
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")
const action = readFileSync(new URL("../app/actions/newsletter.ts", import.meta.url), "utf8")
const subscribers = readFileSync(new URL("../lib/newsletter-subscribers.ts", import.meta.url), "utf8")
const weeklyRoute = readFileSync(new URL("../app/api/cron/newsletter-weekly/route.ts", import.meta.url), "utf8")
const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
  crons: Array<{ path: string; schedule: string }>
}

assert.match(form, /NEWSLETTER_HONEYPOT_FIELD/)
assert.match(form, /name="started_at"/)
assert.match(form, /formData\.set\("started_at", stamp\)/)
assert.match(form, /useEffect/)
assert.match(form, /NEWSLETTER_PROMPT_SIGNED_UP_KEY/)
assert.match(prompt, /sessionStorage/)
assert.match(prompt, /localStorage/)
assert.match(prompt, /shouldShowNewsletterPrompt/)
assert.match(prompt, /NEWSLETTER_PROMPT_HEADLINE/)
assert.equal(prompt.includes(EM) || prompt.includes(EN), false)
assert.match(layout, /NewsletterPagePrompt/)
assert.match(action, /newsletterSignupEmailOk/)
assert.match(action, /source_path/)
assert.match(subscribers, /INSERT INTO "newsletter_subscribers" \("email", "source_path", "confirmed"\)/)
assert.equal(subscribers.includes("country:"), false)
assert.equal(vercel.crons.find((cron) => cron.path === "/api/cron/newsletter-reconfirm"), undefined)
assert.equal(vercel.crons.find((cron) => cron.path === "/api/cron/newsletter-weekly"), undefined)
assert.match(weeklyRoute, /no confirmed subscribers/)

const frozenSources = [
  "../app/restaurants/[slug]/page.tsx",
  "../app/guides/nyc-health-grades-explained/page.tsx",
  "../app/guides/healthy-breakfast-nyc/page.tsx",
  "../app/nyc/[borough]/healthy-restaurants/page.tsx",
]
for (const file of frozenSources) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
  assert.equal(source.includes("NewsletterPagePrompt"), false, file)
  assert.equal(source.includes("Weekly Newly Graded A in NYC"), false, file)
}

async function main() {
  let gatedSends = 0
  const gated = await runNewsletterReconfirm({
    now: reminderNow,
    load: async () => [row("reader@example.com", signedUp)],
    send: async () => {
      gatedSends += 1
      return "sent"
    },
  })
  assert.equal(gated.gated, true)
  assert.equal(gated.sent, 0)
  assert.equal(gated.skipped, 1)
  assert.equal(gatedSends, 0)

  let liveSends = 0
  const live = await runNewsletterReconfirm({
    now: reminderNow,
    allowLive: true,
    load: async () => [row("reader@example.com", signedUp), row("test@mailinator.com", signedUp)],
    send: async () => {
      liveSends += 1
      return "sent"
    },
    sleep: async () => {},
  })
  assert.equal(live.gated, false)
  assert.equal(live.selected, 1)
  assert.equal(live.sent, 1)
  assert.equal(liveSends, 1)

  let weeklyDelivered = false
  const emptyWeekly = await runNewsletterWeekly({
    now: new Date("2026-11-19T14:00:00.000Z"),
    loadRestaurants: async () => [],
    loadConfirmedEmails: async () => ["a..b@example.com", "test@mailinator.com"],
    deliver: async () => {
      weeklyDelivered = true
      return { sent: 1, failed: 0, skipped: 0, capped: false }
    },
  })
  assert.equal(emptyWeekly.noop, true)
  assert.equal(emptyWeekly.confirmed, 0)
  assert.equal(emptyWeekly.sent, 0)
  assert.equal(weeklyDelivered, false)

  let gatedWeekly = false
  const gatedSend = await runNewsletterWeekly({
    now: new Date("2026-11-19T14:00:00.000Z"),
    loadRestaurants: async () => [],
    loadConfirmedEmails: async () => ["reader@example.com"],
    deliver: async () => {
      gatedWeekly = true
      return { sent: 1, failed: 0, skipped: 0, capped: false }
    },
  })
  assert.equal(gatedSend.noop, true)
  assert.equal(gatedSend.sent, 0)
  assert.equal(gatedWeekly, false)

  const humanEmail = "reader@example.com"
  const humanStamp = inspectNewsletterTrap({
    honeypot: "",
    startedAt: String(now - 4000),
    now,
  })
  assert.equal(newsletterSignupEmailOk(humanEmail), true)
  assert.equal(humanStamp.ok, true)
  assert.equal(humanStamp.ok ? humanStamp.detail : "bad", null)

  console.log("newsletter funnel tests passed")
}

main()
