import Link from "next/link"
import { FIRST_TEN_HEADING, PARTNER_TIERS, partnerTierPrice } from "@/config/partner-tiers"

/**
 * Compact owner conversion block for selected high-impression hubs.
 * Prices come from the partner config. Payment never changes a grade.
 */
export default function HubOwnerCallout({ place }: { place: string }) {
  const [featured, spotlight, neighborhood] = PARTNER_TIERS
  return (
    <aside
      aria-label="For restaurant owners"
      className="border px-5 py-4 text-sm leading-relaxed"
      style={{
        backgroundColor: "#FFFFFF",
        borderColor: "var(--hairline)",
        borderRadius: "4px",
        color: "var(--color-text)",
        maxWidth: "62ch",
      }}
    >
      <p className="eyebrow" style={{ color: "var(--color-muted)" }}>For restaurant owners</p>
      <p
        className="mt-2"
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "1.125rem",
          lineHeight: 1.3,
          color: "var(--color-forest)",
        }}
      >
        Own a Grade A restaurant here?
      </p>
      <p className="mt-2" style={{ maxWidth: "62ch" }}>
        {place} listings keep the official NYC DOHMH grade. A labeled Partner placement does not change that letter.{" "}
        <Link href="/partner-with-us" className="font-semibold underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
          Partner with us
        </Link>
        {`: Featured ${partnerTierPrice(featured)}, Spotlight ${partnerTierPrice(spotlight)}, exclusive Neighborhood Sponsor ${partnerTierPrice(neighborhood)}. `}
        <Link href="/partner-with-us#first-10-paying-accounts" className="font-semibold underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
          {FIRST_TEN_HEADING}
        </Link>
        {": 30-day refundable first month and a 12-month price lock. "}
        <Link href="/badge" className="font-semibold underline underline-offset-2" style={{ color: "var(--color-jade)" }}>
          Free Grade A badge
        </Link>
        {" for restaurants that hold Grade A."}
      </p>
    </aside>
  )
}
