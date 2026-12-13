"use client"

import { useSearchParams } from "next/navigation"
import { partnerPurchaseNotice } from "@/config/partner-tiers"
import { neighborhoodNameFromRef, partnerReferralLine } from "@/lib/partner-entry"

export function PartnerPurchaseNotice() {
  const params = useSearchParams()
  const message = partnerPurchaseNotice(params.get("status"), params.get("tier"))
  if (!message) return null
  return (
    <p
      role="status"
      className="mb-10 rounded-md border bg-white px-5 py-4 text-base leading-relaxed"
      style={{ borderColor: "var(--color-jade)", color: "var(--color-forest)" }}
    >
      {message}
    </p>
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
