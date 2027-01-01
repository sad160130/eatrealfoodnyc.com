import { currentInspectionStatus, type StatusVisit } from "@/lib/current-inspection-status"
import { inspectionCorrectionFor, notYetInspectedStatus } from "@/lib/inspection-correction"
import { formatLongDate, parseInspectionDate } from "@/lib/inspection-dates"
import { hostKitchenFaqs, isHostKitchenPermit } from "@/lib/host-kitchen"
import {
  buildInspectionGlance,
  cleanInspectionAnswer,
  type InspectionGlance,
} from "@/lib/inspection-glance"
import { officialFaqGradeAnswer, officialGradeFacts } from "@/lib/official-grade"
import { letterGrade } from "@/lib/seo-titles"
import { parseWorkingHours } from "@/lib/utils"
import { effectiveDietaryTags, kosherCertification, kosherFaqAnswer } from "@/lib/kosher-tag"
import type { NearbyGradeA } from "@/lib/nearby-grade-a"

export function restaurantFaqs(input: {
  name: string
  slug?: string | null
  grade: string | null
  score: number | null
  inspectionDate: string | null
  address: string | null
  neighborhood: string | null
  borough: string | null
  dietaryTags: string | null
  workingHours: string | null
  rating: number | null
  reviews: number | null
  dataMonth: string
  nearby: NearbyGradeA[]
  inspectionAttribution?: string | null
  inspectionCamis?: string | null
  inspectionPermitDba?: string | null
  latestInspectionDate?: string | null
  latestInspectionScore?: number | null
  menuUrl?: string | null
  instagramUrl?: string | null
  /** When the page already loaded history, the FAQ uses those visits. */
  visits?: StatusVisit[] | null
  /** When the page already built a glance, the FAQ repeats that sentence. */
  inspectionGlance?: InspectionGlance
}): Array<{ question: string; answer: string }> {
  const glance = input.inspectionGlance ?? buildInspectionGlance({
    grade: input.grade,
    score: input.score,
    inspectionDate: input.inspectionDate,
    latestInspectionDate: input.latestInspectionDate,
    latestInspectionScore: input.latestInspectionScore,
    visits: null,
    inspectionCount: null,
    hostPermit: isHostKitchenPermit(input.inspectionAttribution),
  })
  const correction = inspectionCorrectionFor(input.slug)
  const clean = correction?.notYetInspected
    ? {
        question: `Is ${input.name} clean?`,
        answer: `${notYetInspectedStatus(input.name, correction.camis)} There is no inspection score on this CAMIS. It is not a verdict that the restaurant is clean.`,
      }
    : {
        question: `Is ${input.name} clean?`,
        answer: cleanInspectionAnswer(input.name, glance.summary, glance.hostPermit),
      }
  if (isHostKitchenPermit(input.inspectionAttribution)) {
    return [...hostKitchenFaqs({
      name: input.name,
      grade: input.grade,
      score: input.score,
      inspectionDate: input.inspectionDate,
      address: input.address,
      camis: input.inspectionCamis ?? null,
      permitDba: input.inspectionPermitDba ?? null,
      menuUrl: input.menuUrl ?? null,
      instagramUrl: input.instagramUrl ?? null,
    }), clean]
  }
  const faqs: Array<{ question: string; answer: string }> = []
  const current = currentInspectionStatus({
    slug: input.slug,
    inspection_grade: input.grade,
    inspection_score: input.score,
    inspection_date: input.inspectionDate,
    inspection_camis: input.inspectionCamis,
    latest_inspection_date: input.latestInspectionDate,
    latest_inspection_score: input.latestInspectionScore,
    visits: input.visits,
  })
  const grade = letterGrade(input.grade)
  const parsed = parseInspectionDate(input.inspectionDate)
  const when = parsed ? formatLongDate(parsed) : null
  const official = current.status === "A" || current.status === "B" || current.status === "C"
    ? officialGradeFacts({
        grade: current.status,
        camis: input.inspectionCamis,
        attribution: input.inspectionAttribution,
        score: current.score,
        inspectionDate: current.dateIso,
      })
    : null
  const last = current.lastLetter
  const letterOnFile = last
    ? `The last letter on file is Grade ${last.letter}${last.dateLong ? ` from ${last.dateLong}` : ""}${last.score != null ? ` (score ${last.score})` : ""}.`
    : grade
      ? `The last letter on file is Grade ${grade}${when ? ` from ${when}` : ""}${input.score != null ? ` (score ${input.score})` : ""}.`
      : ""
  faqs.push({
    question: `What is ${input.name}'s NYC health inspection grade?`,
    answer: correction?.notYetInspected
      ? notYetInspectedStatus(input.name, correction.camis)
      : current.pendingNewer && current.pendingLine
      ? `${letterOnFile} ${current.pendingLine}`.trim()
      : official
        ? officialFaqGradeAnswer(official)
        : grade
          ? `Grade ${grade}${when ? `, from its ${when} NYC DOHMH inspection` : ""}${input.score != null ? ` (score ${input.score})` : ""}.`
          : `No letter grade is matched to this listing as of ${input.dataMonth}.`,
  })
  if (current.pendingNewer && current.pendingLine && current.dateLabel) {
    faqs.push({
      question: `When was ${input.name} last inspected?`,
      answer: `${current.dateLabel}. ${current.pendingLine} The letter on file is from an earlier inspection.`,
    })
  } else if (when && !correction?.notYetInspected) {
    faqs.push({
      question: `When was ${input.name} last inspected?`,
      answer: `${when}. That is the latest inspection we hold.`,
    })
  }
  const scoreForBand = correction?.notYetInspected
    ? null
    : current.pendingNewer && current.score != null
      ? current.score
      : input.score
  if (scoreForBand != null) {
    const band = scoreForBand <= 13 ? "A" : scoreForBand <= 27 ? "B" : "C"
    faqs.push({
      question: `What does a score of ${scoreForBand} mean?`,
      answer: `${scoreForBand} is in the ${band} band. A covers 0–13 points, B 14–27, and C 28 or more.`,
    })
  }
  const slug = input.slug ?? ""
  for (const tag of effectiveDietaryTags(slug, input.dietaryTags).slice(0, 3)) {
    if (tag === "kosher") {
      const cert = kosherCertification(slug)
      if (!cert) continue
      faqs.push({
        question: `Is ${input.name} kosher?`,
        answer: kosherFaqAnswer(input.name, cert.agency),
      })
      continue
    }
    faqs.push({
      question: `Is ${input.name} ${tag}?`,
      answer: `Yes. We tag it ${tag} because the restaurant identifies that way or has substantial menu coverage.${tag === "gluten-free" ? " A health grade does not measure cross-contact." : ""}`,
    })
  }
  if (input.address) {
    faqs.push({
      question: `Where is ${input.name}?`,
      answer: [input.address, input.neighborhood, input.borough].filter(Boolean).join(", ") + ".",
    })
  }
  const hours = parseWorkingHours(input.workingHours)
  if (hours.length > 0) {
    faqs.push({
      question: `What are ${input.name}'s hours?`,
      answer: `${hours.map((row) => `${row.day} ${row.hours}`).join("; ")}. Hours are as listed; confirm before visiting.`,
    })
  }
  if (input.rating != null && input.rating > 0 && (input.reviews ?? 0) > 0) {
    faqs.push({
      question: `How is ${input.name} rated?`,
      answer: `${input.rating.toFixed(1)}/5 from ${input.reviews} Google reviews.`,
    })
  }
  if (input.nearby.length >= 2) {
    const gradeA = input.nearby.filter((row) => (row.grade ?? "").trim().toUpperCase() === "A")
    const listed = gradeA.length >= 2 ? gradeA : input.nearby
    faqs.push({
      question: gradeA.length >= 2
        ? `Which Grade A restaurants are near ${input.name}?`
        : `Which restaurants are near ${input.name}?`,
      answer: listed
        .slice(0, 3)
        .map((row) => `${row.name}${row.miles > 0 ? ` (${row.miles.toFixed(1)} mi)` : ""}`)
        .join(", ") + ".",
    })
  }
  return faqs.length >= 3 ? [...faqs, clean] : [clean]
}
