/**
 * Street line for a multi-location brand. "65 Bleecker St, New York, NY 10012"
 * becomes "65 Bleecker St". A name that is not shared stays unchanged.
 */
export function streetFromAddress(address: string | null | undefined): string | null {
  const head = address?.split(",")[0]?.replace(/\s+/g, " ").trim()
  if (!head || !/\d/.test(head)) return null
  return head
}

export function displayListingName(
  name: string,
  address: string | null | undefined,
  counts: ReadonlyMap<string, number>
): string {
  if ((counts.get(name) ?? 0) < 2) return name
  const street = streetFromAddress(address)
  if (!street) return name
  return `${name}, ${street}`
}
