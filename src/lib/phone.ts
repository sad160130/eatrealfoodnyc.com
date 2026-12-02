/**
 * Display and dial strings for a restaurant phone stored as a raw US number.
 * The directory keeps the database value unchanged. Callers format at render time.
 *
 * A parseable US number becomes:
 *   display  (212) 639-1818
 *   telHref  tel:+12126391818
 *   e164     +12126391818
 *
 * Anything else keeps the original string. The tel href stays `tel:` plus that
 * string, which is what the listing page already emitted.
 */
export type FormattedPhone = {
  display: string
  telHref: string
  /** E.164 when the value is a US number. Null when it is not. */
  e164: string | null
}

const US_NUMBER = /^\+?[\d\s().-]+$/
const NANP_NATIONAL = /^[2-9]\d{2}[2-9]\d{6}$/

export function formatRestaurantPhone(input: string | null | undefined): FormattedPhone {
  const raw = input ?? ""
  const fallback: FormattedPhone = {
    display: raw,
    telHref: `tel:${raw}`,
    e164: null,
  }
  const trimmed = raw.trim()
  if (!trimmed || !US_NUMBER.test(trimmed)) return fallback

  const digits = trimmed.replace(/\D/g, "")
  const national =
    digits.length === 11 && digits.startsWith("1")
      ? digits.slice(1)
      : digits.length === 10
        ? digits
        : null
  if (!national || !NANP_NATIONAL.test(national)) return fallback

  const e164 = `+1${national}`
  return {
    display: `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`,
    telHref: `tel:${e164}`,
    e164,
  }
}

/** Schema.org telephone: E.164 when we can parse it, otherwise the stored string. */
export function restaurantTelephone(input: string): string {
  return formatRestaurantPhone(input).e164 ?? input
}
