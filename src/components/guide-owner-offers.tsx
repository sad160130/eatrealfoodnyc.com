import Link from "next/link"
import { NEIGHBORHOOD_INSPECTION_REPORT } from "@/config/data-product"
import { PARTNER_TIERS, partnerTierPrice } from "@/config/partner-tiers"

/**
 * Compact owner offers for high-impression guides.
 * Prices come from the partner and report config, so the line cannot drift.
 */
export default function GuideOwnerOffers() {
  const [featured, spotlight, neighborhood] = PARTNER_TIERS
  const prices = `${featured.name} ${partnerTierPrice(featured)}, ${spotlight.name} ${partnerTierPrice(spotlight)}, ${neighborhood.name} ${partnerTierPrice(neighborhood)}`
  const report = NEIGHBORHOOD_INSPECTION_REPORT
  return (
    <aside
      aria-label="For restaurant owners"
      className="my-10 rounded-2xl border border-gray-100 bg-white px-5 py-4 text-sm leading-relaxed text-gray-700"
    >
      <p className="eyebrow">For restaurant owners</p>
      <ul className="mt-3 space-y-2">
        <li>
          <Link href="/badge" className="font-semibold text-jade hover:text-forest">
            Free Grade A badge
          </Link>
          {". Embed it when the restaurant holds a Grade A."}
        </li>
        <li>
          <Link href="/partner-with-us" className="font-semibold text-jade hover:text-forest">
            Partner with us
          </Link>
          {`: ${prices}. The `}
          <Link href="/data#neighborhood-report" className="font-semibold text-jade hover:text-forest">
            {report.name}
          </Link>
          {` is $${report.priceUsd}. Payment does not change a grade.`}
        </li>
        <li>
          <Link href="/newsletter" className="font-semibold text-jade hover:text-forest">
            Weekly NYC Grade A Picks
          </Link>
          {". One email a week."}
        </li>
        <li>
          <Link href="/partner-with-us#first-10-paying-accounts" className="font-semibold text-jade hover:text-forest">
            First 10 paying accounts
          </Link>
          {". 30-day refundable first month, plus a 12-month price lock."}
        </li>
      </ul>
    </aside>
  )
}
