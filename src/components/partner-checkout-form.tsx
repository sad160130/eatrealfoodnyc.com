"use client"

import type { ReactNode } from "react"
import { track } from "@vercel/analytics"
import { partnerCheckoutTierParam } from "@/config/partner-tiers"

export function PartnerCheckoutForm({
  tierId,
  tierLabel,
  className,
  children,
}: {
  tierId: string
  tierLabel: string
  className?: string
  children: ReactNode
}) {
  const tier = partnerCheckoutTierParam(tierId)
  return (
    <form
      method="post"
      action="/api/partner-checkout"
      onSubmit={() => {
        try {
          track("partner_cta_click", { tier: tierLabel })
        } catch {
          // Analytics must not block checkout.
        }
      }}
    >
      <input type="hidden" name="tier" value={tier} />
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  )
}
