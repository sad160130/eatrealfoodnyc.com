import Link from "next/link"
import { PARTNER_INQUIRY_EMAIL } from "@/config/contact"
import {
  FIRST_TEN_BODY,
  FIRST_TEN_HEADING,
  FIRST_TEN_LINES,
  GROUP_AND_AGENCY_PLANS,
  groupPlanFinePrint,
  partnerInquiryCta,
  partnerInquiryHref,
  partnerTierCta,
  partnerTierHref,
  partnerTierPrice,
  PARTNER_INQUIRY_OFFERS,
  PARTNER_TIERS,
} from "@/config/partner-tiers"
import { PartnerCta } from "@/components/tracked-external-link"
import { PartnerCheckoutForm } from "@/components/partner-checkout-form"

const cardClass = "flex flex-col rounded-md border bg-white p-6"
const cardStyle = { borderColor: "var(--hairline)" } as const
const headingStyle = { fontFamily: "Georgia, serif", color: "var(--color-forest)" } as const

export default function PartnerTierCards() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PARTNER_TIERS.map((tier) => {
        const price = partnerTierPrice(tier)
        return (
          <article key={tier.id} id={tier.id} className={`${cardClass} scroll-mt-24`} style={cardStyle}>
            <p className="eyebrow">Paid</p>
            <h3 className="mt-3 text-3xl font-bold" style={headingStyle}>
              {tier.name}
            </h3>
            <p className="mt-4 text-4xl font-bold tabular" style={headingStyle}>
              {price}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-gray-700">{tier.summary}</p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-gray-700">
              {tier.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {tier.stripePaymentLink ? (
              <PartnerCheckoutForm
                tierId={tier.id}
                tierLabel={tier.name}
                className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream transition-colors hover:bg-jade"
              >
                {partnerTierCta(tier)}
              </PartnerCheckoutForm>
            ) : (
              <PartnerCta
                tier={tier.name}
                href={partnerTierHref(tier)}
                className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream transition-colors hover:bg-jade"
              >
                {partnerTierCta(tier)}
              </PartnerCta>
            )}
            <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--color-muted)" }}>
              {tier.stripePaymentLink
                ? "Opens Stripe checkout."
                : `Email ${PARTNER_INQUIRY_EMAIL}. The subject line is “${tier.name} partnership”.`}
            </p>
          </article>
        )
      })}
    </div>
  )
}

export function FirstTenOffer() {
  return (
    <div id="first-10-paying-accounts" className="mb-6 scroll-mt-24 rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
      <h3 className="text-2xl font-bold text-forest" style={headingStyle}>
        {FIRST_TEN_HEADING}
      </h3>
      <p className="mt-4 text-base leading-relaxed text-gray-700">{FIRST_TEN_BODY}</p>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-700">
        {FIRST_TEN_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  )
}

export function GroupAgencyPlanCards() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {GROUP_AND_AGENCY_PLANS.map((plan) => {
        const price = partnerTierPrice(plan)
        return (
          <article key={plan.id} id={plan.id} className={`${cardClass} scroll-mt-24`} style={cardStyle}>
            <p className="eyebrow">Paid</p>
            <h3 className="mt-3 text-3xl font-bold" style={headingStyle}>
              {plan.name}
            </h3>
            <p className="mt-4 text-3xl font-bold leading-tight tabular" style={headingStyle}>
              {price}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-gray-700">{plan.summary}</p>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-gray-700">
              {plan.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {plan.stripePaymentLink ? (
              <PartnerCheckoutForm
                tierId={plan.id}
                tierLabel={plan.name}
                className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-center text-sm font-semibold text-cream transition-colors hover:bg-jade"
              >
                {partnerTierCta(plan)}
              </PartnerCheckoutForm>
            ) : (
              <PartnerCta
                tier={plan.name}
                href={partnerTierHref(plan)}
                className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-center text-sm font-semibold text-cream transition-colors hover:bg-jade"
              >
                {partnerTierCta(plan)}
              </PartnerCta>
            )}
            <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--color-muted)" }}>
              {groupPlanFinePrint(plan)}
            </p>
            {plan.termsPath && plan.termsLabel ? (
              <p className="mt-3 text-sm leading-relaxed">
                <Link href={plan.termsPath} className="font-semibold text-jade hover:text-forest">
                  {plan.termsLabel}
                </Link>
              </p>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}

export function PartnerInquiryCards() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PARTNER_INQUIRY_OFFERS.map((offer) => (
        <article key={offer.id} className={cardClass} style={cardStyle}>
          <p className="eyebrow">Inquiry</p>
          <h3 className="mt-3 text-2xl font-bold" style={headingStyle}>
            {offer.name}
          </h3>
          <p className="mt-4 text-2xl font-bold tabular" style={headingStyle}>
            {offer.price}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-gray-700">{offer.summary}</p>
          {offer.label ? (
            <p className="mt-3 text-sm font-semibold text-forest">{`Labeled ${offer.label}.`}</p>
          ) : null}
          <p className="mt-3 text-sm leading-relaxed">
            <Link href={offer.href} className="font-semibold text-jade hover:text-forest">
              {offer.hrefLabel}
            </Link>
          </p>
          <PartnerCta
            tier={offer.id}
            href={partnerInquiryHref(offer)}
            className="mt-8 inline-flex h-12 items-center justify-center rounded-md bg-forest px-5 text-center text-sm font-semibold text-cream transition-colors hover:bg-jade"
          >
            {partnerInquiryCta(offer)}
          </PartnerCta>
          <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--color-muted)" }}>
            {`Email ${PARTNER_INQUIRY_EMAIL}. The subject line is “${offer.subject}”.`}
          </p>
        </article>
      ))}
    </div>
  )
}
