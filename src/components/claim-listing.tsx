"use client"

import Link from "next/link"
import { track } from "@vercel/analytics"
import { PartnerCta } from "@/components/tracked-external-link"
import {
  GRADE_A_BADGE_LABEL,
  LISTING_CLAIM_SOURCE,
  LISTING_OWNER_TRACK,
  claimBandCopy,
  listingOwnerPartnerHref,
  listingOwnerPartnerLabel,
} from "@/lib/partner-entry"

const freeLinkClass = "font-semibold underline underline-offset-4"

export default function ClaimListing({
  restaurantSlug,
  showBadge = false,
}: {
  restaurantSlug: string
  restaurantName: string
  showBadge?: boolean
}) {
  const claimCopy = claimBandCopy(restaurantSlug, showBadge)
  return (
    <aside
      aria-label={`${claimCopy.lead} ${claimCopy.link}`}
      className="mt-4"
      style={{ maxWidth: "62ch" }}
    >
      <p className="text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
        {claimCopy.lead}{" "}
        <Link
          href={`/claim?r=${restaurantSlug}`}
          className={freeLinkClass}
          style={{ color: "var(--color-jade)" }}
          onClick={() => track("claim_listing_click", { source: LISTING_CLAIM_SOURCE })}
        >
          {claimCopy.link}
        </Link>
      </p>
      <p className="mt-2 text-xs leading-relaxed">
        <PartnerCta
          tier={LISTING_OWNER_TRACK.tier}
          source={LISTING_OWNER_TRACK.source}
          href={listingOwnerPartnerHref()}
          className="font-medium underline underline-offset-4 text-jade"
        >
          {listingOwnerPartnerLabel()}
        </PartnerCta>
      </p>
      {showBadge ? (
        <p className="mt-2 text-xs leading-relaxed">
          <Link
            href={`/restaurants/${restaurantSlug}/badge`}
            className={freeLinkClass}
            style={{ color: "var(--color-jade)" }}
          >
            {GRADE_A_BADGE_LABEL}
          </Link>
        </p>
      ) : null}
    </aside>
  )
}
