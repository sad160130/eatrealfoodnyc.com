import Link from "next/link"
import { listingGuideLinks } from "@/lib/listing-guide-links"
import { getSiteStats } from "@/lib/site-stats"
import {
  FOOD_SAFETY_SENTENCE,
  boroughGradeShare,
  boroughTopGuide,
  placeGradeShare,
  type GradeShareLink,
} from "@/lib/nta-grade-share"

const linkClass = "underline underline-offset-4"
const linkStyle = { color: "var(--color-jade)" }

function ShareSentence({ share, recordDate }: { share: GradeShareLink; recordDate?: string | null }) {
  const date = recordDate === undefined ? share.recordDate : recordDate?.trim() || "not on file"
  return (
    <p>
      <Link href={share.href} className={linkClass} style={linkStyle}>
        {share.place}
      </Link>
      {`: ${share.share} of letter-graded restaurants hold an A (citywide ${share.citywide}). ${FOOD_SAFETY_SENTENCE} NYC Open Data 43nn-pn8j, record date ${date}.`}
    </p>
  )
}

export async function InspectionContext({
  neighborhood,
  borough,
  type,
  name,
  dietaryTags,
  slug,
  workingHours,
}: {
  neighborhood: string | null
  borough: string | null
  type: string | null
  name?: string | null
  slug?: string | null
  dietaryTags: string | null
  workingHours: string | null
}) {
  const share = placeGradeShare(neighborhood, borough)
  const stats = await getSiteStats()
  const guides = listingGuideLinks({ type, name, slug, dietaryTags, workingHours, neighborhood, borough })
  return (
    <div className="mt-3 space-y-2 text-sm" style={{ color: "var(--color-text)", maxWidth: "62ch", lineHeight: 1.55 }}>
      {share ? <ShareSentence share={share} recordDate={stats.dataAsOfLabel} /> : null}
      <p>
        Read{" "}
        <Link href="/guides/nyc-health-grades-explained" className={linkClass} style={linkStyle}>
          what the letter grade means
        </Link>
        {guides.length > 0 ? (
          <>
            {". Related guides: "}
            {guides.map((guide, index) => (
              <span key={guide.href}>
                {index > 0 ? ", " : ""}
                <Link href={guide.href} className={linkClass} style={linkStyle}>
                  {guide.label}
                </Link>
              </span>
            ))}
            .
          </>
        ) : (
          "."
        )}
      </p>
    </div>
  )
}

const BOROUGH_GRADE_GUIDE = "/guides/nyc-health-grades-explained"

function boroughGradesGuide(borough: string): { before: string; anchor: string; after: string } | null {
  switch (borough) {
    case "Manhattan":
      return {
        before: "The letter on each listing follows ",
        anchor: "NYC restaurant grades",
        after: ": an A is 0 to 13 points on the initial inspection or the reinspection, and a B or C is issued only on reinspection.",
      }
    case "Brooklyn":
      return {
        before: "Brooklyn uses the same cutoffs as the rest of the city. ",
        anchor: "How NYC restaurant grades work",
        after: " covers the initial inspection, the reinspection, and why Grade Pending is not a letter.",
      }
    case "Queens":
      return {
        before: "A Queens A, B, or C is a sanitary score. ",
        anchor: "What NYC restaurant grades mean",
        after: " is the citywide explanation of those letters.",
      }
    case "Bronx":
      return {
        before: "Bronx cards use the city score bands. See ",
        anchor: "NYC restaurant grades for A, B, and C",
        after: " for 0 to 13, 14 to 27, and 28 or more.",
      }
    case "Staten Island":
      return {
        before: "Staten Island posts the same letters as the other boroughs. ",
        anchor: "NYC restaurant grades on the inspection card",
        after: " explains A, B, and C, and why a pending card is not a fourth letter.",
      }
    default:
      return null
  }
}

export async function BoroughGradeContext({ borough }: { borough: string }) {
  const share = boroughGradeShare(borough)
  if (!share) return null
  const stats = await getSiteStats()
  const top = boroughTopGuide(borough)
  const gradesGuide = boroughGradesGuide(borough)
  return (
    <div className="mt-4 space-y-2 text-sm" style={{ color: "var(--color-text)", maxWidth: "62ch", lineHeight: 1.55 }}>
      <ShareSentence share={share} recordDate={stats.dataAsOfLabel} />
      {gradesGuide ? (
        <p>
          {gradesGuide.before}
          <Link href={BOROUGH_GRADE_GUIDE} className={linkClass} style={linkStyle}>
            {gradesGuide.anchor}
          </Link>
          {gradesGuide.after}
        </p>
      ) : null}
      <p>
        <Link href="/guides/grade-a-restaurants-by-borough-nyc" className={linkClass} style={linkStyle}>
          Grade A restaurants by borough
        </Link>
        {" · "}
        <Link href={top.href} className={linkClass} style={linkStyle}>
          {top.label}
        </Link>
      </p>
      {borough === "Queens" ? (
        <>
          <p>
            <Link href="/guides/best-restaurants-flushing" className={linkClass} style={linkStyle}>
              Grade A restaurants in Flushing
            </Link>
            {" are counted from the latest NYC inspection file for the Flushing NTA."}
          </p>
          <p>
            <Link href="/guides/peruvian-restaurants-nyc" className={linkClass} style={linkStyle}>
              peruvian restaurants nyc
            </Link>
            {" lists every establishment whose city cuisine description contains Peruvian, including Jora in Long Island City."}
          </p>
          <p>
            <Link href="/guides/pakistani-restaurants-nyc" className={linkClass} style={linkStyle}>
              pakistani restaurants nyc
            </Link>
            {" lists every establishment whose city cuisine description is Pakistani, including Dera Restaurant in Jackson Heights."}
          </p>
        </>
      ) : null}
      {borough === "Staten Island" ? (
        <p>
          <Link href="/guides/turkish-restaurants-nyc" className={linkClass} style={linkStyle}>
            turkish restaurants nyc
          </Link>
          {" lists every establishment whose city cuisine description is Turkish, including Riva Mediterranean & Turkish Cuisine in Great Kills."}
        </p>
      ) : null}
    </div>
  )
}

export async function NeighborhoodGradeContext({
  neighborhood,
  borough,
}: {
  neighborhood: string
  borough: string
}) {
  const share = placeGradeShare(neighborhood, borough)
  if (!share) return null
  const stats = await getSiteStats()
  const flushing = neighborhood.trim().toLowerCase() === "flushing" && borough.trim().toLowerCase() === "queens"
  const longIslandCity = neighborhood.trim().toLowerCase() === "long island city" && borough.trim().toLowerCase() === "queens"
  const greenpoint = neighborhood.trim().toLowerCase() === "greenpoint" && borough.trim().toLowerCase() === "brooklyn"
  const greatKills = neighborhood.trim().toLowerCase() === "great kills" && borough.trim().toLowerCase() === "staten island"
  const jacksonHeights = neighborhood.trim().toLowerCase() === "jackson heights" && borough.trim().toLowerCase() === "queens"
  return (
    <div className="mt-3 space-y-2 text-sm" style={{ color: "var(--color-text)", maxWidth: "62ch", lineHeight: 1.55 }}>
      <ShareSentence share={share} recordDate={stats.dataAsOfLabel} />
      {flushing ? (
        <p>
          <Link href="/guides/best-restaurants-flushing" className={linkClass} style={linkStyle}>
            Grade A restaurants in Flushing
          </Link>
          {" uses the Flushing NTA and the current inspection file."}
        </p>
      ) : null}
      {longIslandCity ? (
        <p>
          <Link href="/guides/peruvian-restaurants-nyc" className={linkClass} style={linkStyle}>
            peruvian restaurants nyc
          </Link>
          {" includes Jora and the other Peruvian establishments in the city inspection file."}
        </p>
      ) : null}
      {greenpoint ? (
        <p>
          <Link href="/guides/polish-restaurants-nyc" className={linkClass} style={linkStyle}>
            polish restaurants nyc
          </Link>
          {" includes Retro Polish Restaurant and Wine Bar and the other Polish establishments in the city inspection file."}
        </p>
      ) : null}
      {greatKills ? (
        <p>
          <Link href="/guides/turkish-restaurants-nyc" className={linkClass} style={linkStyle}>
            turkish restaurants nyc
          </Link>
          {" includes Riva Mediterranean & Turkish Cuisine and the other Turkish establishments in the city inspection file."}
        </p>
      ) : null}
      {jacksonHeights ? (
        <p>
          Our{" "}
          <Link href="/guides/pakistani-restaurants-nyc" className={linkClass} style={linkStyle}>
            Pakistani restaurants guide
          </Link>
          {" includes Dera Restaurant and the other Pakistani establishments in the city inspection file."}
        </p>
      ) : null}
    </div>
  )
}
