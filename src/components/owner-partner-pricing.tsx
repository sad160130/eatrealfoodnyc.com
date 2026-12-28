import Link from "next/link"
import {
  FIRST_TEN_HEADING,
  PARTNER_TIERS,
  partnerTierPrice,
} from "@/config/partner-tiers"
import { ownerConversionAllowedOnPath } from "@/lib/owner-conversion"

/**
 * Labeled owner conversion block. Prices come from the partner config.
 * Payment never changes an official grade.
 */
export default function OwnerPartnerPricing({
  path,
  place,
  claimSlug,
  claimed = false,
}: {
  path: string
  place?: string
  /** Listing slug. When set, the primary action is the free claim for that listing. */
  claimSlug?: string
  /** A verified listing already has a claim. Hide the claim button. */
  claimed?: boolean
}) {
  if (!ownerConversionAllowedOnPath(path)) return null
  const featured = PARTNER_TIERS.find((tier) => tier.id === "featured")
  const neighborhood = PARTNER_TIERS.find((tier) => tier.id === "neighborhood-sponsor")
  if (!featured || !neighborhood) return null
  const where = place ? ` in ${place}` : ""

  return (
    <aside
      aria-label="For restaurant owners"
      className="mt-8 border px-5 py-5 text-sm leading-relaxed"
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
        Partner pricing
      </h2>
      <p className="mt-3">
        {`Own a restaurant${where}? A labeled Partner placement is optional. The official NYC DOHMH grade stays the city letter.`}
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>{`Featured ${partnerTierPrice(featured)}`}</li>
        <li>{`Neighborhood Sponsor ${partnerTierPrice(neighborhood)}`}</li>
        <li>{`${FIRST_TEN_HEADING}: 30-day refundable first month and 12-month price lock`}</li>
      </ul>
      <p className="mt-3 font-semibold" style={{ color: "var(--color-forest)" }}>
        Payment never changes an official grade.
      </p>
      <p className="mt-4 flex flex-wrap items-center gap-4">
        {claimSlug && !claimed ? (
          <>
            <Link
              href={`/claim?r=${claimSlug}`}
              className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
            >
              Claim this listing
            </Link>
            <Link
              href="/partner-with-us"
              className="font-semibold underline underline-offset-4"
              style={{ color: "var(--color-jade)" }}
            >
              Partner with us
            </Link>
          </>
        ) : (
          <Link
            href="/partner-with-us"
            className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
          >
            Partner with us
          </Link>
        )}
      </p>
    </aside>
  )
}
