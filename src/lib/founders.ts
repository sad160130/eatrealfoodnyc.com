const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.eatrealfoodnyc.com"
const TEAM_URL = `${SITE_URL}/about/team`
const ORG_ID = `${SITE_URL}/#organization`

/** Rohan's LinkedIn is linked on /about/team. Snket's public profiles are GitHub and the channel. */
const ROHAN_LINKEDIN = "https://www.linkedin.com/in/rohan-kadam-176922204"
const SNKET_GITHUB = "https://github.com/sad160130"
const SNKET_YOUTUBE = "https://www.youtube.com/@EatRealFoodNYC"

export interface FounderPerson {
  "@type": "Person"
  name: "Snket Desai" | "Rohan Kadam"
  alternateName?: "Sanket Desai"
  jobTitle: "Co-founder"
  url: string
  worksFor: { "@id": string }
  sameAs?: string | string[]
}

function person(name: "Snket Desai" | "Rohan Kadam", sameAs?: string | string[]): FounderPerson {
  return {
    "@type": "Person",
    name,
    jobTitle: "Co-founder",
    url: TEAM_URL,
    worksFor: { "@id": ORG_ID },
    ...(sameAs ? { sameAs } : {}),
  }
}

/** Snket's Person record, including the name he also uses and the two public profiles. */
export function snketPerson(): FounderPerson {
  return {
    ...person("Snket Desai", [SNKET_GITHUB, SNKET_YOUTUBE]),
    alternateName: "Sanket Desai",
  }
}

/** Organization founder records. */
export function founderPersons(): FounderPerson[] {
  return [snketPerson(), person("Rohan Kadam", ROHAN_LINKEDIN)]
}

/** Article authors. url points at the team page. No sameAs. */
export function guideAuthors(): Array<Omit<FounderPerson, "sameAs" | "alternateName">> {
  return [person("Snket Desai"), person("Rohan Kadam")].map(({ sameAs: _sameAs, alternateName: _alternateName, ...author }) => author)
}
