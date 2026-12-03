import pestReport from "@/data/nyc-restaurant-pest-report.json"
import { parseInspectionDate } from "@/lib/inspection-dates"
import { spokenBorough } from "@/lib/utils"

export const PEST_PATH = "/data/nyc-restaurant-pest-report"
export const PEST_CSV = "/data/nyc-restaurant-pest-report.csv"
export const PEST_TITLE = "NYC Restaurant Pest Report 2026: Mice & Rats by Area"
export const PEST_H1 = "NYC Restaurant Pest Report 2026: mice, rats and roaches by neighborhood"
export const DESCRIPTION_LIMIT = 155
export const ANSWER_WORD_LIMIT = 40

export type PestReport = typeof pestReport

export const report: PestReport = pestReport

const fmt = (value: number) => value.toLocaleString("en-US")

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function shortDay(iso: string): string {
  const date = parseInspectionDate(iso.slice(0, 10))
  if (!date) return iso.slice(0, 10)
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
}

function pestLabel(key: "mice" | "flies" | "roaches" | "rats"): string {
  if (key === "flies") return "Filth flies"
  if (key === "roaches") return "Roaches"
  if (key === "rats") return "Rats"
  return "Mice"
}

export function leadingPest(data: PestReport = report): { name: string; share: string } {
  const city = data.citywide
  const rows = [
    { key: "mice" as const, n: city.mice, share: city.miceShare },
    { key: "flies" as const, n: city.flies, share: city.fliesShare },
    { key: "roaches" as const, n: city.roaches, share: city.roachesShare },
    { key: "rats" as const, n: city.rats, share: city.ratsShare },
  ].sort((a, b) => b.n - a.n)
  return { name: pestLabel(rows[0].key), share: rows[0].share }
}

export function pestDescription(data: PestReport = report): string {
  const city = data.citywide
  const full = `${city.share}% of ${fmt(city.inspected)} NYC restaurants inspected in the last 12 months were cited for mice, rats, roaches or flies. Ranked by neighborhood. DOHMH data, ${data.datasetId}.`
  if (full.length <= DESCRIPTION_LIMIT) return full
  return `${city.share}% of ${fmt(city.inspected)} NYC restaurants were cited for mice, rats, roaches or flies in the last 12 months. DOHMH data, ${data.datasetId}.`
}

export function pestAnswerLead(data: PestReport = report): string {
  const city = data.citywide
  const top = leadingPest(data)
  return `In the 12 months to ${shortDay(data.inspectionMax)}, NYC health inspectors cited ${fmt(city.anyPest)} of ${fmt(city.inspected)} restaurants (${city.share}%) for mice, rats, roaches or filth flies. ${top.name} were the most common, at ${top.share}%.`
}

export function pestAnswer(data: PestReport = report): string {
  return `${pestAnswerLead(data)} Source: NYC DOHMH, Open Data ${data.datasetId}.`
}

export function pestSummary(data: PestReport = report): string {
  const city = data.citywide
  const gradeA = data.grades.find((row) => row.grade === "A")
  const grade = gradeA
    ? ` ${fmt(gradeA.anyPest)} of ${fmt(gradeA.restaurants)} Grade A restaurants were cited (${gradeA.share}%).`
    : ""
  return `Record date ${data.recordDateLabel} (${data.recordDay}). ${fmt(city.anyPest)} of ${fmt(city.inspected)} restaurants inspected from December 1, 2025 through November 30, 2026 were cited for mice, rats, roaches, or filth flies (${city.share}%).${grade} Grade A is a food-safety grade, not a health claim.`
}

function byShare(rows: PestReport["boroughs"], count: (row: PestReport["boroughs"][number]) => number) {
  return [...rows].sort((a, b) => count(b) / b.inspected - count(a) / a.inspected)[0]
}

export function boroughLeaders(data: PestReport = report) {
  return {
    rats: byShare(data.boroughs, (row) => row.rats),
    mice: byShare(data.boroughs, (row) => row.mice),
  }
}

function sentenceBorough(name: string): string {
  const spoken = spokenBorough(name)
  return spoken.charAt(0).toUpperCase() + spoken.slice(1)
}

export function ratsMiceSentence(data: PestReport = report): string {
  const leaders = boroughLeaders(data)
  return `${sentenceBorough(leaders.rats.name)} leads the boroughs on the share of restaurants cited for rats (${leaders.rats.ratsShare}%), and ${sentenceBorough(leaders.mice.name)} leads on the share cited for mice (${leaders.mice.miceShare}%).`
}

export function highestCount(data: PestReport = report, key: "anyPest" | "rats" | "mice") {
  return [...data.neighborhoods].sort((a, b) => b[key] - a[key] || a.ntaname.localeCompare(b.ntaname))[0]
}

export interface PestFaq {
  question: string
  answer: string
}

export function pestFaqs(data: PestReport = report): PestFaq[] {
  const city = data.citywide
  const top = data.neighborhoods[0]
  const bottom = data.neighborhoods[data.neighborhoods.length - 1]
  const mostCited = highestCount(data, "anyPest")
  const topRats = data.topRats[0]
  const mostRats = highestCount(data, "rats")
  const ratBorough = boroughLeaders(data).rats
  const gradeA = data.grades.find((row) => row.grade === "A")!
  const miceShare = gradeA.restaurants > 0 ? ((gradeA.mice / gradeA.restaurants) * 100).toFixed(1) : "0.0"
  return [
    {
      question: "What percentage of NYC restaurants get pest violations?",
      answer: `In the 12 months to ${data.inspectionMaxLabel}, NYC health inspectors cited ${fmt(city.anyPest)} of ${fmt(city.inspected)} restaurants (${city.share}%) for mice, rats, roaches, or filth flies. Mice were ${city.miceShare}%, filth flies ${city.fliesShare}%, roaches ${city.roachesShare}%, and rats ${city.ratsShare}%. A restaurant counts once for each pest if any inspection in the window cited it. Source: NYC DOHMH Open Data ${data.datasetId}, record date ${data.recordDateLabel}.`,
    },
    {
      question: "Which NYC neighborhood has the most restaurant pest violations?",
      answer: `By share, ${top.ntaname} in ${top.borough} is highest among neighborhoods with at least ${data.minNta} inspected restaurants: ${fmt(top.anyPest)} of ${fmt(top.inspected)} (${top.share}%). ${mostCited.ntaname} has the largest number of cited restaurants, ${fmt(mostCited.anyPest)} of ${fmt(mostCited.inspected)} (${mostCited.share}%). The lowest share is ${bottom.ntaname} in ${bottom.borough}, ${fmt(bottom.anyPest)} of ${fmt(bottom.inspected)} (${bottom.share}%).`,
    },
    {
      question: "Which NYC neighborhood has the most rats in restaurants?",
      answer: `${topRats.ntaname} in ${topRats.borough} has the highest share of restaurants cited for rats, ${fmt(topRats.count)} of ${fmt(topRats.inspected)} (${topRats.share}%). ${mostRats.ntaname} has the largest number of rat citations, ${fmt(mostRats.rats)}. ${spokenBorough(ratBorough.name)} leads the boroughs on rat share, at ${ratBorough.ratsShare}%.`,
    },
    {
      question: "Can a Grade A restaurant have mice?",
      answer: `Yes. ${fmt(gradeA.mice)} of ${fmt(gradeA.restaurants)} Grade A restaurants (${miceShare}%) were cited for mice, and ${fmt(gradeA.anyPest)} (${gradeA.share}%) were cited for any pest. The letter reflects the score on the latest graded inspection in the 12 months. A pest citation can come from any inspection in that window. Grade A is a food-safety grade, not a health claim.`,
    },
    {
      question: "What do violation codes 04K, 04L, 04M and 04N mean?",
      answer: `In this window the file uses 04K for evidence of rats or live rats, 04L for evidence of mice or live mice, 04M for live roaches, and 04N for filth flies or food, refuse, and sewage-associated flies. Each code is counted once per restaurant if any inspection from December 1, 2025 through November 30, 2026 cited it.`,
    },
    {
      question: "How often is this report updated?",
      answer: `This is a dated extract, not a live feed. The figures use the DOHMH file recorded on ${data.recordDateLabel}, covering inspections from December 1, 2025 through November 30, 2026. A new extract replaces these figures when Eat Real Food NYC publishes one.`,
    },
  ]
}

export function pestCite(data: PestReport = report): string {
  return `How to cite: Eat Real Food NYC. “${PEST_H1}.” ${data.computedOn}. Based on NYC Open Data dataset ${data.datasetId}, record date ${data.recordDateLabel} (${data.recordDate}), inspections from December 1, 2025 through November 30, 2026. https://www.eatrealfoodnyc.com${PEST_PATH}`
}
