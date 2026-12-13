/**
 * Restaurant links placed in the grades guide.
 * Grades were read from the live listing H2 on December 13, 2026.
 * Each href returned HTTP 200. Do not add the Balaji Bhavan slug:
 * it 301s to /healthy-restaurants.
 */

export const REDIRECTED_RESTAURANT_HREF =
  "/restaurants/balaji-bhavan-pure-vegetarian-south-indian-restaurant"

export const STRIKING_DISTANCE_LINKS = {
  gradeA: [
    { href: "/restaurants/nomad", anchor: "NOMAD inspection record (Grade A)" },
    { href: "/restaurants/tonys-di-napoli", anchor: "Tony's Di Napoli inspection record (Grade A)" },
  ],
  gradeC: {
    href: "/restaurants/charcoal-grill-modern-buffet",
    anchor: "Charcoal Grill and Modern Buffet inspection record (Grade C)",
  },
  gradePending: {
    href: "/restaurants/annapurna-bhavan",
    anchor: "Annapurna Bhavan inspection record (Grade Pending)",
  },
  notYetGraded: {
    href: "/restaurants/overthrow-hospitality",
    anchor: "Overthrow Hospitality inspection record (not yet graded)",
  },
  notYetInspected: {
    href: "/restaurants/bonys-fidi-deli",
    anchor: "BONY's fidi deli inspection record (not yet inspected)",
  },
} as const

export function strikingDistanceHrefs(): string[] {
  return [
    ...STRIKING_DISTANCE_LINKS.gradeA.map((link) => link.href),
    STRIKING_DISTANCE_LINKS.gradeC.href,
    STRIKING_DISTANCE_LINKS.gradePending.href,
    STRIKING_DISTANCE_LINKS.notYetGraded.href,
    STRIKING_DISTANCE_LINKS.notYetInspected.href,
  ]
}
