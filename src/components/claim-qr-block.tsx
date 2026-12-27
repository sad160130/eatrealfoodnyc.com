import { claimQrTargetUrl, listingClaimQrAllowed } from "@/lib/claim-qr"
import { qrSvgMarkup } from "@/lib/qr-svg"

export default function ClaimQrBlock({
  slug,
  isVerified = false,
}: {
  slug: string
  isVerified?: boolean | null
}) {
  if (!listingClaimQrAllowed({ slug, isVerified })) return null
  const target = claimQrTargetUrl(slug)
  const svg = qrSvgMarkup(target)
  return (
    <aside
      className="mt-6 hidden items-center gap-4 border p-4 md:flex"
      style={{
        borderColor: "var(--hairline)",
        backgroundColor: "#FFFFFF",
        borderRadius: "4px",
        maxWidth: "28rem",
      }}
      aria-label="Scan on your phone to claim this listing"
    >
      <div
        className="h-[7.5rem] w-[7.5rem] flex-shrink-0 overflow-hidden"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div>
        <p className="eyebrow" style={{ color: "var(--color-muted)" }}>
          Claim this listing
        </p>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--color-text)" }}>
          Scan on your phone to claim this listing
        </p>
      </div>
    </aside>
  )
}
