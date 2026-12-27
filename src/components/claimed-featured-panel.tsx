import Link from "next/link"
import { PartnerCheckoutForm } from "@/components/partner-checkout-form"
import { PARTNER_TIERS, partnerTierPrice } from "@/config/partner-tiers"
import { claimedFeaturedPanelAllowed } from "@/lib/owner-conversion"

/**
 * Claimed listing owner panel. Checkout uses the POST /api/partner-checkout
 * pattern from Partner with us. Frozen CTR listing paths render nothing.
 */
export default function ClaimedFeaturedPanel({
  path,
  claimed,
  restaurantName,
  partnerStatus = null,
}: {
  path: string
  claimed: boolean
  restaurantName: string
  partnerStatus?: string | null
}) {
  if (!claimedFeaturedPanelAllowed({ path, claimed, partnerStatus })) return null
  const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
  if (!featured) return null

  return (
    <aside
      aria-label="Make this listing Featured"
      className="mt-6 border px-5 py-5 text-sm leading-relaxed"
      style={{
        backgroundColor: "#FFFFFF",
        borderColor: "var(--hairline)",
        borderRadius: "4px",
        color: "var(--color-text)",
        maxWidth: "62ch",
      }}
    >
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>For restaurant owners</p>
      <h2
        className="mt-2"
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "1.25rem",
          lineHeight: 1.3,
          color: "var(--color-forest)",
        }}
      >
        Make this listing Featured
      </h2>
      <p className="mt-3">
        {`${restaurantName} is a claimed listing. Featured adds a Partner label beside the name. Payment never changes an official grade.`}
      </p>
      <p className="mt-2 tabular font-semibold" style={{ color: "var(--color-forest)" }}>
        {`Featured ${partnerTierPrice(featured)}`}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <PartnerCheckoutForm
          tierId="featured"
          tierLabel="featured"
          className="inline-flex h-11 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
        >
          Continue to Featured checkout
        </PartnerCheckoutForm>
        <Link
          href="/partner-with-us?ref=listing#featured"
          className="font-semibold underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          Partner with us
        </Link>
      </div>
    </aside>
  )
}
