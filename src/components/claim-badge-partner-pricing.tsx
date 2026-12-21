import Link from "next/link"
import {
  FIRST_TEN_BODY,
  FIRST_TEN_HEADING,
  FIRST_TEN_LINES,
  PARTNER_TIERS,
  partnerTierPrice,
  partnerTierPriceSentence,
  SPOTLIGHT_INQUIRY_LINE,
} from "@/config/partner-tiers"
import { getPublishedDirectoryCounts } from "@/lib/directory-stats"

function counted(count: number, singular: string) {
  const plural = singular.endsWith("y") ? `${singular.slice(0, -1)}ies` : `${singular}s`
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`
}

/**
 * Paid Partner tiers for /claim and /badge.
 * Prices, names, and benefits come from the same config as /partner-with-us.
 * Checkout stays on /partner-with-us. This block only links there.
 */
export default async function ClaimBadgePartnerPricing({
  freeLine,
}: {
  freeLine: string
}) {
  const counts = await getPublishedDirectoryCounts()

  return (
    <section
      aria-labelledby="paid-partner-tiers"
      className="mt-12 border-t pt-10"
      style={{ borderTopColor: "var(--hairline)" }}
    >
      <p className="eyebrow">Optional paid placement</p>
      <h2 id="paid-partner-tiers" className="h2-serif mt-3">
        Paid Partner tiers
      </h2>
      <p className="mt-4 text-base leading-relaxed text-gray-700">
        {freeLine} {partnerTierPriceSentence()}. {SPOTLIGHT_INQUIRY_LINE} Payment never changes an official grade, a Health Score, a dietary tag, or a ranking.
      </p>
      <p className="mt-4 text-base leading-relaxed text-gray-700">
        A Partner or Sponsored label sits beside the restaurant name in the page heading, with a paid-advertising disclosure line under it. The same label sits beside the name in lists, search, and the map, next to {counted(counts.gradeA, "Grade A listing")}. Neighborhood pages show an open sponsor slot. Diners browse {counted(counts.restaurants, "published listing")} in {counted(counts.neighborhoods, "neighborhood")}, the same public directory, not the full inspection dataset.
      </p>

      <div className="mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <h3 className="text-2xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
          {FIRST_TEN_HEADING}
        </h3>
        <p className="mt-3 text-base leading-relaxed text-gray-700">{FIRST_TEN_BODY}</p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-700">
          {FIRST_TEN_LINES.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed">
          <Link
            href="/partner-with-us#first-10-paying-accounts"
            className="font-semibold text-jade hover:text-forest"
          >
            First 10 paying accounts
          </Link>
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {PARTNER_TIERS.map((tier) => (
          <article
            key={tier.id}
            className="flex flex-col rounded-md border bg-white p-6"
            style={{ borderColor: "var(--hairline)" }}
          >
            <p className="eyebrow">Paid</p>
            <h3 className="mt-3 text-3xl font-bold text-forest" style={{ fontFamily: "Georgia, serif" }}>
              {tier.name}
            </h3>
            <p className="mt-4 text-4xl font-bold tabular text-forest" style={{ fontFamily: "Georgia, serif" }}>
              {partnerTierPrice(tier)}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-gray-700">{tier.summary}</p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-gray-700">
              {tier.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link
              href={`/partner-with-us#${tier.id}`}
              className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-center text-sm font-semibold text-cream transition-colors hover:bg-jade"
            >
              See {tier.name} on Partner with us
            </Link>
          </article>
        ))}
      </div>

      <p className="mt-6 text-sm leading-relaxed text-gray-700">
        <Link href="/partner-with-us" className="font-semibold text-jade hover:text-forest">
          Partner with us
        </Link>
        {" "}has the full placement details, checkout, and eligibility rules.
      </p>
    </section>
  )
}
