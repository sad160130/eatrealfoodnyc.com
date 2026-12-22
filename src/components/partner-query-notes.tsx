"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import {
  PARTNER_CLAIM_PATH,
  PARTNER_FAQ_HASH,
  partnerPurchaseNotice,
} from "@/config/partner-tiers"
import { neighborhoodNameFromRef, partnerReferralLine } from "@/lib/partner-entry"

export function PartnerPurchaseNotice() {
  const params = useSearchParams()
  const status = params.get("status")
  const message = partnerPurchaseNotice(status, params.get("tier"))
  if (!message) return null
  const canceled = status === "canceled"
  return (
    <div
      role="status"
      className="mb-10 rounded-md border bg-white px-5 py-4 text-base leading-relaxed"
      style={{ borderColor: "var(--color-jade)", color: "var(--color-forest)" }}
    >
      <p>{message}</p>
      {canceled ? (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm leading-relaxed">
          <Link href={PARTNER_CLAIM_PATH} className="inline-flex min-h-11 items-center font-semibold text-jade hover:text-forest">
            Claim your free listing
          </Link>
          <a href={PARTNER_FAQ_HASH} className="inline-flex min-h-11 items-center font-semibold text-jade hover:text-forest">
            Read the FAQ
          </a>
          <a
            href={`mailto:${PARTNER_INQUIRY_EMAIL}`}
            className="inline-flex min-h-11 items-center font-semibold text-jade hover:text-forest"
          >
            Email {PARTNER_INQUIRY_EMAIL}
          </a>
        </p>
      ) : null}
    </div>
  )
}

export function PartnerReferralLine({
  neighborhoods,
}: {
  neighborhoods: readonly string[]
}) {
  const ref = useSearchParams().get("ref")
  const name = neighborhoodNameFromRef(ref, neighborhoods)
  if (!name) return null
  return (
    <p className="mb-6 text-sm leading-relaxed" style={{ color: "var(--color-forest)" }}>
      {partnerReferralLine(name)}
    </p>
  )
}
