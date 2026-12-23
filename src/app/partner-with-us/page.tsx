import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { getCanonicalUrl } from "@/config/seo"
import { getPublishedDirectoryCounts, getPublishedHubNeighborhoodNames } from "@/lib/directory-stats"
import { getDirectorySnapshot } from "@/lib/directory-snapshot"
import { dataAsOfSentence } from "@/lib/site-stats"
import { partnerFaqs, PARTNER_TITLE } from "@/lib/money-pages"
import FAQSchema from "@/components/faq-schema"
import { PARTNER_INQUIRY_EMAIL, PARTNER_INQUIRY_PATH } from "@/config/contact"
import PartnerLabel from "@/components/partner-label"
import PartnerTierCards, { FirstTenOffer, GroupAgencyPlanCards, PartnerInquiryCards } from "@/components/partner-tier-cards"
import { groupAndAgencyPriceSentence, groupPackSavingsNote, PARTNER_CANCEL_SENTENCE, partnerTierPriceSentence, SPOTLIGHT_INQUIRY_LINE } from "@/config/partner-tiers"
import { ClaimListingCta } from "@/components/product-ctas"
import { PartnerCta } from "@/components/tracked-external-link"
import { PartnerPurchaseNotice, PartnerReferralLine } from "@/components/partner-query-notes"
import BreadcrumbJsonLd from "@/components/breadcrumb-jsonld"
import { UpdatedWebPage } from "@/components/updated-webpage"

export const metadata: Metadata = {
  title: { absolute: PARTNER_TITLE },
  description:
    "A listing, a claim, and a Grade A badge are free. Paid Partner placements are optional and never change a grade or a ranking.",
  alternates: { canonical: getCanonicalUrl("/partner-with-us") },
  openGraph: {
    title: PARTNER_TITLE,
    description:
      "A listing, a claim, and a Grade A badge are free. Paid Partner placements are optional and never change a grade or a ranking.",
    url: getCanonicalUrl("/partner-with-us"),
    type: "website",
  },
  robots: { index: true, follow: true },
}

export const revalidate = 3600

/**
 * One Search Console window for this block. Replace the whole object when a
 * newer export is the one we show. Do not add figures from anywhere else.
 */
const GOOGLE_SEARCH_AUDIENCE = {
  label: "Google Search, whole site, Nov 13 to Dec 11, 2026",
  impressions: 116038,
  clicks: 638,
} as const

const FAQ = [
  {
    q: "Is this advertising?",
    a: "Yes. It is a paid, labeled placement. It is not an editorial endorsement and it is not a health-grade endorsement.",
  },
  {
    q: "Can I pay to be listed?",
    a: "No. Listing is free if you meet the directory’s inclusion rules. You can only pay for a labeled Partner or sponsor placement on top of an eligible listing.",
  },
  {
    q: "Can I pay to raise my grade, Health Score, or organic rank?",
    a: "No. Those are never for sale. If a sales conversation starts to sound like that, the answer is no.",
  },
  {
    q: "Who is eligible?",
    a: "You need a current Grade A, or no current grade and no current violations, and you need to fit a healthy-restaurant directory under our tagging and inclusion rules. If your grade later drops, the Partner placement is paused until you are eligible again. The official grade stays on the page either way.",
  },
  {
    q: "Will diners know I paid?",
    a: "Yes. That is required. We use the words Partner or Sponsored (or Presented by on a sponsor unit), on the placement itself.",
  },
  {
    q: "Do you guarantee traffic, bookings, or search rankings?",
    a: `No. Site analytics went live in November 2026. We share a current traffic report on request at ${PARTNER_INQUIRY_EMAIL}. We do not guarantee traffic, bookings, or rankings. What we do guarantee is the placement, the label, and that your official data will be treated like everyone else’s.`,
  },
  {
    q: "How is this different from a Yelp ad?",
    a: "Yelp sells promoted results in a general review marketplace. We sell a labeled placement in a narrower directory: official NYC grades, dietary filters, and neighborhood pages, with a public rule that grades and default rankings cannot be bought.",
  },
  {
    q: "How long does setup take?",
    a: "After we confirm eligibility and you send photos and a short description, the aim is a few business days, not a long creative process.",
  },
  {
    q: "Can I cancel?",
    a: `Yes. Partner Listings are month to month and billed from day one. There is no free first month. Exclusive page sponsorships may have a minimum term. Cancel before the next bill and the label comes off when the paid period ends. ${PARTNER_CANCEL_SENTENCE} The first 10 paying accounts can also ask for a refund of their first month within 30 days.`,
  },
  {
    q: "What if you decline or end the partnership?",
    a: "If we decline because of eligibility or policy, or we end a live partnership for a policy reason, we refund unused prepaid time.",
  },
  {
    q: "Who is this for?",
    a: "Independent NYC restaurants that already take food quality and food safety seriously, and a small number of category or homepage sponsors that fit the same standard. It is not a mass display-ad network.",
  },
]

export default async function PartnerWithUsPage() {
  const [counts, neighborhoodNames, snapshot] = await Promise.all([
    getPublishedDirectoryCounts(),
    getPublishedHubNeighborhoodNames(),
    getDirectorySnapshot(),
  ])
  const focusedFaqs = partnerFaqs()

  return (
    <div className="min-h-screen pt-16" style={{ backgroundColor: "var(--color-cream)" }}>
      <BreadcrumbJsonLd items={[{ name: "Partner with us", path: "/partner-with-us" }]} />
      <div className="bg-forest px-6 py-8 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
            <Link href="/" className="transition-colors hover:text-white">Home</Link>
            <span>/</span>
            <span className="text-white/80">Partner with us</span>
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sage">Partner with Eat Real Food NYC</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-5xl" style={{ fontFamily: "Georgia, serif" }}>
            Your Grade A is earned. Make sure diners see it.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
            Your listing is free. Claim it, add your free Grade A badge, then upgrade to a labeled placement only if you want more visibility.
          </p>
          {snapshot.latestInspectionAt ? (
            <>
              <p className="mt-4 text-sm text-white/80">{dataAsOfSentence(snapshot.latestInspectionLabel)}</p>
              <UpdatedWebPage date={snapshot.latestInspectionAt} urlPath="/partner-with-us" hideLabel />
            </>
          ) : null}
          <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <ClaimListingCta
              source="partner_hero"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-cream px-5 text-sm font-semibold text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
            >
              Claim my free listing
            </ClaimListingCta>
            <a
              href="#optional-paid-placement"
              className="text-sm font-semibold text-white underline underline-offset-4 hover:text-sage focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              See paid placements
            </a>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-sm text-white/70">Diners see</span>
            <PartnerLabel kind="partner" tone="on-dark" />
            <span className="text-sm text-white/50">or</span>
            <PartnerLabel kind="sponsored" tone="on-dark" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-6 py-10 sm:py-16">
        <Suspense fallback={null}>
          <PartnerPurchaseNotice />
        </Suspense>
        <section aria-labelledby="partner-value" className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">What you get</p>
          <h2 id="partner-value" className="text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Get seen next to Grade A listings.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-700">
            Your listing, your claim, and your Grade A badge are free. You get in with a current Grade A, or with no current grade and no current violations. A labeled monthly spot puts you in front of diners who already want a clean kitchen.
          </p>
          <ul className="mt-6 list-disc space-y-3 pl-5 text-base leading-relaxed text-gray-700">
            <li>
              <span className="font-semibold text-forest">Where it shows: </span>
              A Partner or Sponsored label sits beside the restaurant name in the page heading, with a paid-advertising disclosure line under it. The same label sits beside the name in lists, search, and the map, next to {counted(counts.gradeA, "Grade A listing")}. Neighborhood pages show an open sponsor slot. Diners browse {counted(counts.restaurants, "published listing")} in {counted(counts.neighborhoods, "neighborhood")}, the same public directory, not the full inspection dataset. Paying never changes your grade, score, dietary tags, or ranking.
            </li>
            <li>
              <span className="font-semibold text-forest">When it starts: </span>
              After we confirm eligibility and you send photos and a short description, the aim is a few business days, not a long creative process. Partner listings are month to month and billed from day one. There is no free first month. For the first 10 paying accounts, the first month is refundable on request (see <Link href="#first-10-paying-accounts" className="font-semibold text-jade hover:text-forest">First 10 paying accounts</Link>). Cancel before the next bill and the label comes off when the paid period ends. {PARTNER_CANCEL_SENTENCE} Exclusive page sponsorships may have a minimum term.
            </li>
            <li>
              <span className="font-semibold text-forest">Who sees it: </span>
              Health-conscious NYC diners. {GOOGLE_SEARCH_AUDIENCE.label}: {GOOGLE_SEARCH_AUDIENCE.impressions.toLocaleString("en-US")} impressions and {GOOGLE_SEARCH_AUDIENCE.clicks.toLocaleString("en-US")} clicks. These are Google Search impressions and clicks for the whole site, not traffic for one listing, and not a promise.
            </li>
          </ul>
          <PartnerCta
            tier="inquiry"
            source="what_you_get"
            href="#optional-paid-placement"
            className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-forest px-5 text-center text-sm font-semibold text-cream transition-colors hover:bg-jade focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:w-auto"
          >
            See monthly placements
          </PartnerCta>
        </section>
        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">START HERE</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Free before anything paid
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Free listing</h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-700">If the restaurant fits the directory, the listing is free. Payment is not how a restaurant gets in.</p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Claim it</h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-700">
                <Link href="/claim" className="font-semibold text-jade hover:text-forest">Claim the listing</Link> to correct hours, photos, the address, or diet tags. A person reviews it. The grade does not change.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>Grade A badge</h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-700">
                A restaurant that currently holds a Grade A can embed a{" "}
                <Link href="/badge" className="font-semibold text-jade hover:text-forest">free Grade A badge</Link>
                . It shows the official NYC grade and updates when the grade does.
              </p>
            </div>
          </div>
        </section>

        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">THE DIRECTORY</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Why this directory
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <p className="text-base leading-relaxed text-gray-700">
              Eat Real Food NYC helps health-conscious diners find restaurants in New York City using
              official NYC Department of Health and Mental Hygiene inspection grades, conservative dietary
              tags across 12 categories, and neighborhood-level pages in all five boroughs.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-700">
              Diners come to us when they need something other platforms are weak at: a current official
              grade, a serious dietary filter (vegan, halal, kosher, gluten-free, and eight others), or a
              neighborhood view that is not bought and paid for.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-700">
              We share a current traffic report on request at {PARTNER_INQUIRY_EMAIL}.
            </p>
          </div>
        </section>

        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">AUDIENCE</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Who we reach
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <p className="text-base leading-relaxed text-gray-700">
              People who are already trying to eat well in New York:
            </p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-gray-700">
              {[
                "Diners who want a Grade A kitchen, not just a good photo",
                "People searching by diet, including vegan, vegetarian, halal, kosher, and gluten-free",
                "Neighborhood-first visitors comparing options in a specific part of the city",
                "Readers and AI-assisted search tools looking for a source that cites official inspection data",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="flex-shrink-0 text-sage" aria-hidden="true">-</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-base leading-relaxed text-gray-700">
              This is a fit-and-trust pitch. If you need a guaranteed impression buy, this is not the right product yet.
            </p>
          </div>
        </section>

        <section className="mb-16" aria-label="Free first">
          <ol className="grid gap-4 md:grid-cols-3">
            {[
              { step: "1", href: "/claim", label: "Claim your free listing" },
              { step: "2", href: "/badge", label: "Add the free Grade A badge" },
              { step: "3", href: "#optional-paid-placement", label: "Optional labeled placement" },
            ].map((item, index, items) => (
              <li key={item.href} className="relative">
                <Link
                  href={item.href}
                  className="flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition-colors hover:border-jade focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade"
                >
                  <span className="text-xs font-semibold uppercase tracking-widest text-sage">{`Step ${item.step}`}</span>
                  <span className="mt-3 text-xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
                    {item.label}
                  </span>
                </Link>
                {index < items.length - 1 ? (
                  <span className="pointer-events-none absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-sage md:block" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        <section id="optional-paid-placement" className="mb-16 scroll-mt-24">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">THE OFFER</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Optional paid placement
          </h2>
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <p className="text-base leading-relaxed text-gray-700">
              {`Featured and Neighborhood Sponsor are for sale. ${SPOTLIGHT_INQUIRY_LINE} ${partnerTierPriceSentence()}. ${groupAndAgencyPriceSentence()}. Payment never changes an official grade, a Health Score, a dietary tag, or a ranking. Listing in the directory stays free.`}
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-700">
              On a diner-facing page the words are Partner or Sponsored. Featured and Spotlight are the names of these paid products. They are not an editorial pick. The{" "}
              <Link href="/about/editorial-standards#editorial-partnership-policy" className="font-semibold text-jade hover:text-forest">
                Editorial &amp; Partnership Policy
              </Link>{" "}
              is the rule. Eligibility is still required: current Grade A, or no current grade and no current violations, plus a genuine fit with this directory.
            </p>
          </div>
          <Suspense fallback={null}>
            <PartnerReferralLine neighborhoods={neighborhoodNames} />
          </Suspense>
          <FirstTenOffer />
          <PartnerTierCards />
          <p className="mt-6 text-sm leading-relaxed text-gray-700">
            Featured and Neighborhood Sponsor open Stripe checkout in this tab. Spotlight opens an email. After a Stripe payment, Stripe brings you back here. Questions still go to {PARTNER_INQUIRY_EMAIL}.
          </p>
        </section>

        <section id="group-and-agency" className="mb-16 scroll-mt-24">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">For groups and agencies</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Group Pack and agency plans
          </h2>
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <p className="text-base leading-relaxed text-gray-700">
              Own several restaurants, or manage listings for clients? These plans put a labeled Partner placement on each location. Paid placement is separate from health grades. Paying never changes a grade, a score, a dietary tag or an organic ranking.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-700">{groupPackSavingsNote()}</p>
          </div>
          <GroupAgencyPlanCards />
          <p className="mt-6 text-sm leading-relaxed text-gray-700">
            Paid placement is separate from DOHMH inspection grades. We never sell, change or hide an official grade, and every paid placement carries a Partner or Sponsored label.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-gray-700">
            <Link href="/agency-terms" className="font-semibold text-jade hover:text-forest">
              Agency terms
            </Link>
          </p>
        </section>

        <section id="more-ways" className="mb-16 scroll-mt-24">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">OTHER OFFERS</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            More ways to work with us
          </h2>
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
            <p className="text-base leading-relaxed text-gray-700">
              These three are inquiry-based. The button opens an email to {PARTNER_INQUIRY_EMAIL} with the subject line filled in. They are separate from the monthly Stripe tiers above.
            </p>
            <p className="mt-4 text-base leading-relaxed text-gray-700">
              Payment never changes an official grade, a Health Score, a dietary tag, or a ranking. Eligibility is still required: current Grade A, or no current grade and no current violations, plus a genuine fit with this directory.
            </p>
          </div>
          <PartnerInquiryCards />
        </section>

        <section className="mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">ON THE PAGE</p>
          <h2 className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            How a Partner appears to a diner
          </h2>
          <div className="space-y-3">
            {[
              "The diner still sees the official grade, score, and date exactly as the Health Department published them.",
              "If they sort or browse the ordinary neighborhood or diet list, the order is still the organic order.",
              "If the restaurant is in a list, in search, or on the map, a Partner or Sponsored label sits beside the name.",
              "On the listing page, that label sits beside the name in the heading, and a line under it says the placement is paid advertising. It does not change the grade, the score, dietary tags, or the ranking.",
            ].map((item, index) => (
              <div key={item} className="flex gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-forest text-sm font-bold text-white">
                  {index + 1}
                </span>
                <p className="text-sm leading-relaxed text-gray-700">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-16 scroll-mt-24">
          <FAQSchema faqs={focusedFaqs} />
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">FAQ</p>
          <h2 id="partner-faq" className="mb-6 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Questions restaurants ask
          </h2>
          <div className="space-y-4">
            {focusedFaqs.map((item) => (
              <div key={item.question} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>{item.question}</h3>
                <p className="mt-3 text-sm leading-relaxed text-gray-700">{item.answer}</p>
              </div>
            ))}
            {FAQ.filter((item) => !/pay to be listed|raise my grade|guarantee traffic|diners know I paid/i.test(item.q)).map((item) => (
              <div key={item.q} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>{item.q}</h3>
                <p className="mt-3 text-sm leading-relaxed text-gray-700">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-forest p-10 text-center">
          <h2 className="text-2xl font-bold text-white" style={{ fontFamily: "Georgia, serif" }}>
            Ask about eligibility
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base text-white/60">
            The prices are above. Partnership questions still go to {PARTNER_INQUIRY_EMAIL}. The full rules
            live in the Editorial &amp; Partnership Policy. This page does not override that policy.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <PartnerCta
              tier="inquiry"
              href={PARTNER_INQUIRY_PATH}
              className="rounded-xl bg-sage px-8 py-4 font-semibold text-white transition-all hover:bg-white hover:text-forest"
            >
              Ask about eligibility
            </PartnerCta>
            <PartnerCta
              tier="inquiry"
              href={`mailto:${PARTNER_INQUIRY_EMAIL}?subject=Partnership%20inquiry`}
              className="rounded-xl border border-white/20 bg-white/10 px-8 py-4 font-semibold text-white transition-all hover:bg-white/20"
            >
              {PARTNER_INQUIRY_EMAIL}
            </PartnerCta>
          </div>
          <p className="mt-6 text-sm text-white/50">
            <Link href="/agency-terms" className="underline decoration-white/30 underline-offset-4 hover:text-white">
              Agency terms
            </Link>
            <span className="mx-2">·</span>
            <Link href="/about/editorial-standards#editorial-partnership-policy" className="underline decoration-white/30 underline-offset-4 hover:text-white">
              Read the Editorial &amp; Partnership Policy
            </Link>
          </p>
        </section>
      </div>
    </div>
  )
}

function counted(count: number, singular: string) {
  const plural = singular.endsWith("y") ? `${singular.slice(0, -1)}ies` : `${singular}s`
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}
