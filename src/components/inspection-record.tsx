import { prisma } from "@/lib/db"
import { softRead } from "@/lib/db-fallback"
import { currentInspectionStatus, type StatusVisit } from "@/lib/current-inspection-status"
import { presentGrade } from "@/lib/grade-display"
import { hostKitchenNote, isHostKitchenPermit } from "@/lib/host-kitchen"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { inspectionHistoryNote } from "@/lib/inspection-glance"
import { officialGradeFacts, officialRecordSentence } from "@/lib/official-grade"

const MIN_PEERS = 5

interface InspectionRestaurant {
  id: number
  slug: string
  name: string
  borough: string | null
  neighborhood: string | null
  type: string | null
  inspection_grade: string | null
  inspection_score: number | null
  inspection_date: string | null
  address?: string | null
  inspection_camis?: string | null
  inspection_permit_dba?: string | null
  inspection_attribution?: string | null
  latest_inspection_date?: string | null
  latest_inspection_score?: number | null
}

function variantIndex(slug: string, count: number) {
  let hash = 0
  for (let i = 0; i < slug.length; i++) hash = (hash * 33 + slug.charCodeAt(i)) >>> 0
  return hash % count
}

function comparisonSentence(
  name: string,
  score: number,
  label: string,
  average: number,
  peers: number,
  variant: number
) {
  const avg = Math.round(average * 10) / 10
  const delta = Math.round(Math.abs(score - avg) * 10) / 10
  const direction = score < avg ? "lower" : score > avg ? "higher" : "the same"
  if (direction === "the same") {
    const lines = [
      `${name}'s score of ${score} matches the ${avg} average across ${peers} other graded restaurants ${label}.`,
      `Across ${peers} other graded restaurants ${label}, the average score is ${avg}, the same figure on ${name}'s record.`,
      `The ${peers} other graded restaurants ${label} also average a score of ${avg}.`,
    ]
    return lines[variant % lines.length]
  }
  const lines = [
    `Among ${peers} other graded restaurants ${label}, the average inspection score is ${avg}. ${name}'s score of ${score} is ${delta} points ${direction}.`,
    `${name} scored ${score}. That is ${delta} points ${direction} than the ${avg} average for ${peers} other graded restaurants ${label}.`,
    `The average score ${label} is ${avg}, from ${peers} other graded restaurants. ${name}'s ${score} sits ${delta} points ${direction}.`,
  ]
  return lines[variant % lines.length]
}

async function peerAverage(where: {
  borough?: string
  neighborhood?: string
  type?: string
  id: { not: number }
}) {
  // A comparison line is optional. A connection failure drops it, not the page.
  return softRead("inspection peer average", () => queryPeerAverage(where), null)
}

async function queryPeerAverage(where: {
  borough?: string
  neighborhood?: string
  type?: string
  id: { not: number }
}) {
  const result = await prisma.restaurant.aggregate({
    where: {
      ...where,
      is_published: true,
      business_status: "OPERATIONAL",
      inspection_score: { not: null },
    },
    _avg: { inspection_score: true },
    _count: { inspection_score: true },
  })
  const peers = result._count.inspection_score
  const average = result._avg.inspection_score
  if (peers < MIN_PEERS || average == null) return null
  return { peers, average }
}

/**
 * The joined row stores one grade. When NYC Open Data history was read,
 * earlier visits are on the glance above and this paragraph does not claim
 * they are missing. Nothing here is inferred from the letter grade.
 */
export default async function InspectionRecord({
  restaurant,
  historyVisits = null,
  visits,
}: {
  restaurant: InspectionRestaurant
  historyVisits?: number | null
  visits?: StatusVisit[] | null
}) {
  const current = currentInspectionStatus({ ...restaurant, visits })
  const gradeView = presentGrade(
    current.status === "grade pending"
      ? "Z"
      : current.status === "A" || current.status === "B" || current.status === "C"
        ? current.status
        : restaurant.inspection_grade
  )
  const grade = current.status === "A" || current.status === "B" || current.status === "C" ? current.status : gradeView.dataGrade || null
  if (isHostKitchenPermit(restaurant.inspection_attribution)) {
    return <HostKitchenRecord restaurant={restaurant} grade={grade} gradeTitle={gradeView.title} />
  }
  const score = current.pendingNewer && current.score != null ? current.score : restaurant.inspection_score
  const parsed = current.pendingNewer && current.date ? current.date : parseInspectionDate(restaurant.inspection_date)
  if (!grade && score == null && !parsed) return null

  const variant = variantIndex(restaurant.slug, 3)
  const [neighborhoodPeers, cuisinePeers] = await Promise.all([
    score != null && restaurant.neighborhood && restaurant.borough
      ? peerAverage({
          borough: restaurant.borough,
          neighborhood: restaurant.neighborhood,
          id: { not: restaurant.id },
        })
      : Promise.resolve(null),
    score != null && restaurant.type
      ? peerAverage({ type: restaurant.type, id: { not: restaurant.id } })
      : Promise.resolve(null),
  ])

  const when = parsed
    ? ` on ${formatLongDate(parsed)}`
    : ""
  const gradeBit = grade ? `Grade ${grade}` : gradeView.title
  const scoreBit = score != null ? `score ${score}` : null
  const recordBits = [gradeBit, scoreBit].filter(Boolean).join(", ")

  const official = current.pendingNewer
    ? null
    : officialGradeFacts({
        grade,
        camis: restaurant.inspection_camis,
        attribution: restaurant.inspection_attribution,
        score,
        inspectionDate: current.dateIso ?? restaurant.inspection_date,
      })
  const pendingOpen = current.pendingNewer && current.pendingLine
    ? `${current.pendingLine}${current.lastLetter ? ` The last letter on file is Grade ${current.lastLetter.letter}${current.lastLetter.dateLong ? ` from ${current.lastLetter.dateLong}` : ""}${current.lastLetter.score != null ? `, score ${current.lastLetter.score}` : ""}. It is not the current grade.` : ""}`
    : null
  const openings = pendingOpen
    ? [pendingOpen]
    : official
    ? [officialRecordSentence(restaurant.name, official)]
    : [
        `${restaurant.name}'s latest NYC DOHMH inspection on file${when} shows ${recordBits}. Lower scores are better.`,
        `The NYC DOHMH record we have for ${restaurant.name}${when} is ${recordBits}.`,
        parsed
          ? `Inspected ${formatLongDate(parsed)}, ${restaurant.name} has ${recordBits} on the NYC DOHMH record we store.`
          : `The NYC DOHMH record we store for ${restaurant.name} is ${recordBits}. No inspection date is attached.`,
      ]

  const historyNote = inspectionHistoryNote(historyVisits)
  const comparisons: string[] = []
  if (score != null && neighborhoodPeers && restaurant.neighborhood) {
    comparisons.push(
      comparisonSentence(
        restaurant.name,
        score,
        `in ${restaurant.neighborhood}`,
        neighborhoodPeers.average,
        neighborhoodPeers.peers,
        variant
      )
    )
  }
  if (score != null && cuisinePeers && restaurant.type) {
    comparisons.push(
      comparisonSentence(
        restaurant.name,
        score,
        `listed as ${restaurant.type}`,
        cuisinePeers.average,
        cuisinePeers.peers,
        variant + 1
      )
    )
  }

  return (
    <section aria-label="Inspection record">
      <p className="eyebrow">NYC DOHMH</p>
      <h2 className="h2-serif mt-2">Inspection record</h2>
      <div className="mt-4 space-y-3 text-base leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "65ch" }}>
        <p>
          {pendingOpen || official ? openings[0] : openings[variant]}
          {historyNote ? ` ${historyNote}` : ""}
        </p>
        {comparisons.map((sentence) => (
          <p key={sentence}>{sentence}</p>
        ))}
        {parsed && (
          <p>
            Last inspection date on file: <time dateTime={parsed.toISOString().slice(0, 10)}>{formatLongDate(parsed)}</time>.
          </p>
        )}
      </div>
    </section>
  )
}

function HostKitchenRecord({
  restaurant,
  grade,
  gradeTitle,
}: {
  restaurant: InspectionRestaurant
  grade: string | null
  gradeTitle: string
}) {
  const parsed = parseInspectionDate(restaurant.inspection_date)
  const when = parsed ? formatLongDate(parsed) : null
  const note = hostKitchenNote(restaurant.slug)
  const sameVisit =
    note && parsed ? parsed.toISOString().slice(0, 10) === note.inspectionIso : false
  const camis = restaurant.inspection_camis ?? "the host permit"
  const dba = restaurant.inspection_permit_dba ?? "the host kitchen"
  const score = restaurant.inspection_score
  const record = [grade ? `Grade ${grade}` : gradeTitle, score != null ? `score ${score}` : null]
    .filter(Boolean)
    .join(", ")

  return (
    <section aria-label="Inspection record">
      <p className="eyebrow">NYC DOHMH</p>
      <h2 className="h2-serif mt-2">Inspection record</h2>
      <div className="mt-4 space-y-3 text-base leading-relaxed" style={{ color: "var(--color-text)", maxWidth: "65ch" }}>
        <p>
          {dba}&apos;s permit, CAMIS {camis}, is the inspection record for the kitchen
          {restaurant.address ? ` at ${restaurant.address}` : ""}.
          {note ? ` The latest graded visit in the file is a ${note.inspectionType}` : " The latest graded visit in the file"}
          {when ? ` on ${when}` : ""} and shows {record}. {restaurant.name} has no inspection row under its own name.
          Lower scores are better.
        </p>
        {note ? (
          <p>
            The permit&apos;s cuisine description is {note.permitCuisine}. That is {dba}&apos;s filed cuisine, not {restaurant.name}&apos;s.
            The city file&apos;s 2010 NTA for this address is {note.ntaCode} ({note.ntaLabel}). This directory files the listing under {restaurant.neighborhood || "its neighborhood"}.
          </p>
        ) : null}
        {sameVisit && note ? (
          <>
            <p>Violations recorded on that {when} visit:</p>
            <ul className="list-disc space-y-2 pl-5">
              {note.violations.map((row) => (
                <li key={row.code}>
                  <span className="tabular">{row.code}</span> {row.critical} — {row.summary}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {parsed && (
          <p>
            Last inspection date on this permit: <time dateTime={parsed.toISOString().slice(0, 10)}>{when}</time>.
          </p>
        )}
        <p>This listing is inspected under a host kitchen permit.</p>
      </div>
    </section>
  )
}
