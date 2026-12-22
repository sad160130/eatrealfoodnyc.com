"use client"

import Link from "next/link"
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react"
import { track } from "@vercel/analytics"

type PartnerTier = string

function onTrack(name: "outbound_website_click" | "directions_click" | "claim_listing_click"): () => void
function onTrack(name: "partner_cta_click", tier: PartnerTier, source?: string): () => void
function onTrack(
  name: "outbound_website_click" | "directions_click" | "claim_listing_click" | "partner_cta_click",
  tier?: PartnerTier,
  source?: string,
) {
  return () => {
    if (name === "partner_cta_click") {
      const tierValue = tier ?? "inquiry"
      if (source) track(name, { tier: tierValue, source })
      else track(name, { tier: tierValue })
      return
    }
    track(name)
  }
}

export function OutboundWebsiteLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      target="_blank"
      {...props}
      onClick={(event) => {
        props.onClick?.(event)
        onTrack("outbound_website_click")()
      }}
    />
  )
}

export function DirectionsLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      {...props}
      onClick={(event) => {
        props.onClick?.(event)
        onTrack("directions_click")()
      }}
    />
  )
}

export function CallLink({
  slug,
  placement,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  slug: string
  placement: "hero" | "contact"
}) {
  return (
    <a
      {...props}
      onClick={(event) => {
        onClick?.(event)
        track("call_click", { slug, placement })
      }}
    />
  )
}

export function PartnerCta({
  tier,
  href,
  source,
  children,
  onClick,
  ...rest
}: {
  tier: string
  href: string
  source?: string
  children: ReactNode
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick" | "children">) {
  const trackClick = onTrack("partner_cta_click", tier, source)
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    trackClick()
  }
  if (href.startsWith("/") && !href.startsWith("/api/")) {
    return (
      <Link href={href} {...rest} onClick={handleClick}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} {...rest} onClick={handleClick}>
      {children}
    </a>
  )
}
