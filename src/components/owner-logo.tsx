import Image from "next/image"
import { ownerLogo } from "@/config/listing-overrides"

const LISTING_LOGO_PX = 80

/**
 * Owner-supplied mark for a listing. Renders nothing when that slug has no logo.
 */
export function OwnerLogoMark({
  slug,
  size = LISTING_LOGO_PX,
  priority = false,
}: {
  slug: string
  size?: number
  priority?: boolean
}) {
  const logo = ownerLogo(slug)
  if (!logo) return null
  return (
    <Image
      src={logo.src}
      alt={logo.alt}
      width={size}
      height={size}
      priority={priority}
      className="shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        objectFit: "cover",
        border: "1px solid var(--hairline)",
      }}
    />
  )
}
