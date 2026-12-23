import Link from "next/link"
import {
  FIRST_TEN_BODY,
  FIRST_TEN_HEADING,
  FIRST_TEN_LINES,
  GROUP_AND_AGENCY_PLANS,
  PARTNER_TIERS,
  partnerTierPrice,
} from "@/config/partner-tiers"
import { DATA_PRODUCT } from "@/config/data-product"

const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
const neighborhood = PARTNER_TIERS.find((tier) => tier.id === "neighborhood-sponsor")
const pack6 = GROUP_AND_AGENCY_PLANS.find((plan) => plan.id === "group-pack-6")
const pack12 = GROUP_AND_AGENCY_PLANS.find((plan) => plan.id === "group-pack-12")

if (!featured || !neighborhood || !pack6 || !pack12) {
  throw new Error("partner pricing tiers missing")
}

const ROWS = [
  {
    name: "Featured Partner",
    price: partnerTierPrice(featured),
    detail: "A labeled Partner listing for one restaurant.",
    href: "/partner-with-us#featured",
  },
  {
    name: neighborhood.name,
    price: partnerTierPrice(neighborhood),
    detail: "1 exclusive slot per neighborhood. One labeled sponsor unit on a chosen neighborhood page.",
    href: "/partner-with-us#neighborhood-sponsor",
  },
  {
    name: "Group Pack, 6 locations",
    price: partnerTierPrice(pack6),
    detail: "A labeled Partner placement for each of up to 6 locations.",
    href: "/partner-with-us#group-pack-6",
  },
  {
    name: "Group Pack, 12 locations",
    price: partnerTierPrice(pack12),
    detail: "A labeled Partner placement for each of up to 12 locations.",
    href: "/partner-with-us#group-pack-12",
  },
] as const

/**
 * Scannable partner prices for /data and /badge.
 * Amounts come from the same config as /partner-with-us.
 * Checkout stays on /partner-with-us.
 */
export default function InlinePartnerPricing({
  lead,
  showComplianceWeekly = false,
}: {
  lead: string
  showComplianceWeekly?: boolean
}) {
  return (
    <section
      aria-labelledby="inline-partner-pricing"
      className="mt-12 border-t pt-10"
      style={{ borderTopColor: "var(--hairline)" }}
    >
      <p className="eyebrow">Optional paid placement</p>
      <h2 id="inline-partner-pricing" className="h2-serif mt-3">
        Partner prices
      </h2>
      <p className="mt-4 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        {lead} Payment never changes an official grade, a Health Score, a dietary tag, or a ranking. Grade A is a food-safety grade, not a health claim.
      </p>

      {showComplianceWeekly ? (
        <div
          className="mt-6 border p-5"
          style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}
        >
          <p className="eyebrow">{DATA_PRODUCT.name}</p>
          <p className="mt-2 text-2xl font-bold tabular" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
            ${DATA_PRODUCT.priceMonthlyUsd}/month or ${DATA_PRODUCT.priceYearlyUsd}/year
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
            The Monday email on this page stays the Compliance Weekly offer. Partner placements below are a separate product for restaurants.
          </p>
          <a
            href="#free-sample"
            className="mt-4 inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
          >
            See the free sample
          </a>
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="px-3 py-3 text-left" style={{ color: "var(--color-text)" }}>
            Paid placements listed on Partner with us. Checkout and eligibility stay on that page.
          </caption>
          <thead>
            <tr style={{ color: "var(--color-muted)" }}>
              <th scope="col" className="px-3 py-2 font-medium">Plan</th>
              <th scope="col" className="px-3 py-2 font-medium">Price</th>
              <th scope="col" className="px-3 py-2 font-medium">What it is</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.name} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2">
                  <Link href={row.href} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                    {row.name}
                  </Link>
                </td>
                <td className="px-3 py-2 tabular">{row.price}</td>
                <td className="px-3 py-2">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 border p-5" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
        <h3 className="text-xl font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-forest)" }}>
          {FIRST_TEN_HEADING}
        </h3>
        <p className="mt-3 text-base leading-relaxed">{FIRST_TEN_BODY}</p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed">
          {FIRST_TEN_LINES.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link
          href="/partner-with-us"
          className="inline-flex h-11 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
        >
          See Partner with us
        </Link>
        <Link
          href="/partner-with-us#first-10-paying-accounts"
          className="font-semibold underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          First 10 paying accounts
        </Link>
      </div>
    </section>
  )
}
