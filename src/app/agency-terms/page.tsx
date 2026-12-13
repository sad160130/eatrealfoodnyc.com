import type { Metadata } from "next"
import Link from "next/link"
import { pageMeta } from "@/lib/page-meta"
import BreadcrumbJsonLd from "@/components/breadcrumb-jsonld"
import { PartnerCta } from "@/components/tracked-external-link"
import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import {
  GROUP_AND_AGENCY_PLANS,
  partnerTierCta,
  partnerTierHref,
} from "@/config/partner-tiers"

function agencyPlan() {
  const plan = GROUP_AND_AGENCY_PLANS.find((item) => item.id === "agency")
  if (!plan) throw new Error("agency plan missing")
  return plan
}

export const metadata: Metadata = pageMeta({
  path: "/agency-terms",
  title: "Agency terms | Eat Real Food NYC",
  description:
    "How agencies buy Partner placements for clients at $49 a month per listing, and the optional 20% referral program. Paid placement never affects health grades.",
})

export default function AgencyTermsPage() {
  const agency = agencyPlan()
  const checkoutHref = partnerTierHref(agency)
  const checkoutLabel = partnerTierCta(agency)

  return (
    <div className="min-h-screen pt-16" style={{ backgroundColor: "var(--color-cream)" }}>
      <BreadcrumbJsonLd
        items={[
          { name: "Partner with us", path: "/partner-with-us" },
          { name: "Agency terms", path: "/agency-terms" },
        ]}
      />
      <div className="bg-forest px-6 py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 flex items-center gap-2 text-xs uppercase tracking-widest text-white/50">
            <Link href="/" className="transition-colors hover:text-white">Home</Link>
            <span>/</span>
            <Link href="/partner-with-us" className="transition-colors hover:text-white">Partner with us</Link>
            <span>/</span>
            <span className="text-white/80">Agency terms</span>
          </div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-sage">LEGAL</p>
          <h1 className="text-5xl font-bold leading-tight text-white" style={{ fontFamily: "Georgia, serif" }}>
            Agency terms
          </h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed text-white/70">
            How agencies buy Partner placements for clients, and the optional referral program.
            Paid placement never affects health grades.
          </p>
          <p className="mt-4 text-sm text-white/40">Effective December 13, 2026.</p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-6 py-16">
        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">TWO WAYS</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Two ways to work with us
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm leading-relaxed text-gray-700">
              Agencies, consultants and marketers can either buy placements for clients, or refer restaurants and earn a share. You pick one per client.
            </p>
          </div>
        </section>

        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">OPTION 1</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Option 1: Buy for your clients, $49 a month per client listing
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-gray-700">
                Price: ${agency.priceMonthlyUsd} a month per client listing, billed monthly to the agency by Stripe. Same price as a single Featured listing, no discount.
              </p>
              <p className="text-sm leading-relaxed text-gray-700">
                {agency.stripePaymentLink
                  ? "Choose the quantity at checkout. "
                  : "Choose the quantity at checkout once the payment link is live. Until then, email us to start. "}
                <PartnerCta
                  tier={agency.name}
                  href={checkoutHref}
                  className="font-semibold text-jade hover:text-forest"
                >
                  {checkoutLabel}
                </PartnerCta>
                . To add or remove client listings later, email{" "}
                <a href={`mailto:${PARTNER_INQUIRY_EMAIL}`} className="font-semibold text-jade hover:text-forest">
                  {PARTNER_INQUIRY_EMAIL}
                </a>
                .
              </p>
              <p className="text-sm leading-relaxed text-gray-700">
                At checkout you give your agency name and email. Tell us each client restaurant and its listing URL by email after payment if there is more than fits in the form.
              </p>
              <p className="text-sm leading-relaxed text-gray-700">
                Each client listing must meet the directory&apos;s eligibility rules (current Grade A, or no current grade and no current violations). If a listing stops being eligible, the placement is paused until it is eligible again and we credit or refund the unused time.
              </p>
              <p className="text-sm leading-relaxed text-gray-700">
                Placements are labeled Partner. Month to month. Cancel any time and the label comes off when the paid period ends.
              </p>
            </div>
          </div>
        </section>

        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">OPTION 2</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Option 2: Referral, 20% of the first year
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="space-y-2">
              {[
                "If you refer a restaurant that becomes a paying customer, you earn 20% of that restaurant's subscription payments for its first 12 months.",
                "To count, the restaurant must reach the site with your referral link (a link with ?ref=your-slug that we give you) or name you in writing at signup, and it must be a new paying customer.",
                "We pay monthly, after the client's payment has cleared. Each month we pay 20% of the subscription payments the client paid that month, for up to 12 months from the client's first payment. Refunded payments earn nothing.",
                "No self-referral. You cannot refer a restaurant you own, run or have a financial interest in, and you cannot refer yourself.",
                "You pick Option 1 or Option 2 for each client, not both for the same client.",
                "Disclosure: when you recommend Eat Real Food NYC and earn from it, tell the person you are being paid for the referral.",
                "We confirm the payout method by email when you join.",
              ].map((item) => (
                <div key={item} className="flex gap-3">
                  <span className="mt-0.5 flex-shrink-0 text-sm text-sage">-</span>
                  <p className="text-sm leading-relaxed text-gray-700">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">FIRST 10</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            The first-10 offer applies here too
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm leading-relaxed text-gray-700">
              The first 10 paying accounts get a refundable first month and a 12-month price lock. See the{" "}
              <Link href="/partner-with-us#first-10-paying-accounts" className="font-semibold text-jade hover:text-forest">
                First 10 paying accounts
              </Link>{" "}
              block on{" "}
              <Link href="/partner-with-us" className="font-semibold text-jade hover:text-forest">
                /partner-with-us
              </Link>
              . One account means one paying customer, so an agency that buys for many clients is one account.
            </p>
          </div>
        </section>

        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">GRADES</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Paid placement and health grades
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm leading-relaxed text-gray-700">
              Paid placement is separate from DOHMH inspection grades. Paying, referring or buying for a client never changes a grade, a Health Score, a dietary tag or an organic ranking. Every paid placement is labeled Partner or Sponsored. If a client&apos;s official grade drops, the official grade is shown as published.
            </p>
          </div>
        </section>

        <section className="mb-12">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sage">CHANGES</p>
          <h2 className="mb-4 text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
            Ending or changing the program
          </h2>
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="space-y-2">
              {[
                "Eat Real Food NYC can end the referral program, or change its terms, with 30 days' notice by email. Referral earnings on payments made before the end date are still paid.",
                "Either side can stop buying placements at any time.",
              ].map((item) => (
                <div key={item} className="flex gap-3">
                  <span className="mt-0.5 flex-shrink-0 text-sm text-sage">-</span>
                  <p className="text-sm leading-relaxed text-gray-700">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-forest p-10 text-center">
          <h2 className="text-2xl font-bold text-white" style={{ fontFamily: "Georgia, serif" }}>
            Questions
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base text-white/60">
            <a href={`mailto:${PARTNER_INQUIRY_EMAIL}`} className="font-semibold text-white underline underline-offset-4">
              {PARTNER_INQUIRY_EMAIL}
            </a>
          </p>
        </section>
      </div>
    </div>
  )
}
