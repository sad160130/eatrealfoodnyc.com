import { ClaimListingCta } from "@/components/product-ctas"
import { PartnerCta } from "@/components/tracked-external-link"
import { PARTNER_TIERS } from "@/config/partner-tiers"

/**
 * Compact owner and partner bar for high-impression editorial pages.
 * Prices come from the partner config. Tracking uses the existing click events.
 */
export default function OwnerPartnerCtaBar({ source }: { source: string }) {
  const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
  const neighborhood = PARTNER_TIERS.find((tier) => tier.id === "neighborhood-sponsor")
  if (!featured || !neighborhood) throw new Error("partner tiers missing")
  return (
    <aside
      aria-label="For restaurant owners"
      className="my-8 border px-5 py-4 text-sm leading-relaxed"
      style={{
        backgroundColor: "#FFFFFF",
        borderColor: "var(--hairline)",
        borderRadius: "4px",
        color: "var(--color-text)",
      }}
    >
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>For restaurant owners</p>
      <p
        className="mt-2"
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "1.125rem",
          lineHeight: 1.3,
          color: "var(--color-forest)",
        }}
      >
        Own a Grade A NYC restaurant?
      </p>
      <p className="mt-2" style={{ maxWidth: "65ch" }}>
        A Partner label sits in the heading, lists, search, and map. Featured is ${featured.priceMonthlyUsd}/mo.
        Exclusive Neighborhood Sponsor is ${neighborhood.priceMonthlyUsd}/mo. First 10 Paying Accounts get a
        30-day refundable first month plus a 12-month price lock. Payment does not change a grade.
      </p>
      <p className="mt-3 flex flex-col gap-2 sm:flex-row sm:gap-6">
        <ClaimListingCta source={source}>Claim your listing</ClaimListingCta>
        <PartnerCta
          tier="inquiry"
          source={source}
          href="/partner-with-us"
          className="font-semibold text-jade underline underline-offset-4 hover:text-forest"
        >
          Partner with us
        </PartnerCta>
      </p>
    </aside>
  )
}
