"use client"

import Link from "next/link"
import { PartnerCta } from "@/components/tracked-external-link"
import {
  FIRST_TEN_HEADING,
  PARTNER_TIERS,
  partnerTierPrice,
} from "@/config/partner-tiers"

const FEATURED = PARTNER_TIERS.find((tier) => tier.id === "featured")
const SPONSOR = PARTNER_TIERS.find((tier) => tier.id === "neighborhood-sponsor")

export const CLAIM_PARTNER_HREF = "/partner-with-us?ref=listing#featured"

export default function ClaimSuccessPartnerNextStep({
  restaurantSlug,
  restaurantName,
}: {
  restaurantSlug: string
  restaurantName: string
}) {
  if (!FEATURED || !SPONSOR) return null
  const listingHref = restaurantSlug ? `/restaurants/${restaurantSlug}` : null
  const listingLabel = restaurantName.trim() || restaurantSlug

  return (
    <div className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
      <p>
        Claiming stays free. After a listing is verified, a paid Partner placement is optional.
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>
          A Partner label beside the restaurant name in the heading, lists, search, and the map.
        </li>
        <li>
          Featured is optional at {partnerTierPrice(FEATURED)}.
        </li>
        <li>
          Exclusive Neighborhood Sponsor is {partnerTierPrice(SPONSOR)}.
        </li>
        <li>
          {FIRST_TEN_HEADING} get a 30-day refundable first month and a 12-month price lock.
        </li>
      </ul>
      <p className="mt-3">
        {listingHref ? (
          <>
            <Link
              href={listingHref}
              className="font-semibold underline underline-offset-4"
              style={{ color: "var(--color-jade)" }}
            >
              Back to {listingLabel}
            </Link>
            {". "}
          </>
        ) : null}
        <PartnerCta
          tier="featured"
          href={CLAIM_PARTNER_HREF}
          source="claim_success"
          className="font-semibold underline underline-offset-4"
          style={{ color: "var(--color-jade)" }}
        >
          Partner with us
        </PartnerCta>
        . Payment never changes an official grade or a ranking.
      </p>
    </div>
  )
}
