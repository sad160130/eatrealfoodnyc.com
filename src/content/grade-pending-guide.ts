/**
 * Copy for /guides/what-does-grade-pending-mean.
 * Facts are limited to 24 RCNY §23-07(c) and (d), the dataset 43nn-pn8j
 * data dictionary, and the OATH Health Tribunal guide. Live counts are not
 * stored here.
 */
import type { GradePendingOpenData } from "@/lib/grade-pending-open-data"
import { dohmhInspectionDataset } from "@/lib/schema"

export const GRADE_PENDING_GUIDE_SLUG = "what-does-grade-pending-mean"
export const GRADE_PENDING_GUIDE_PATH = "/guides/what-does-grade-pending-mean"
export const GRADE_PENDING_CSV_PATH = `${GRADE_PENDING_GUIDE_PATH}.csv`
export const GRADE_PENDING_CC_BY_URL = "https://creativecommons.org/licenses/by/4.0/"
export const GRADE_PENDING_GUIDE_H1 = "What does Grade Pending mean?"
export const GRADE_PENDING_PUBLISHED = "2026-12-04"
export const GRADE_PENDING_UPDATED = "2026-12-07"

/** Answer-first definition. Kept to 40–60 words for the opening paragraph. */
export const GRADE_PENDING_GUIDE_LEDE =
  "What does Grade Pending mean? In New York City, a restaurant may post that card after a reinspection scores 14 or more points and it is not closed. The city also issues a B or C card. The restaurant may post Grade Pending until its OATH Health Tribunal hearing. It is not a new-restaurant label."

export const GRADE_PENDING_OPEN_DATA_UNAVAILABLE =
  "NYC Open Data is temporarily unavailable. No monthly count is shown."

export const GRADE_PENDING_LISTINGS_UNAVAILABLE =
  "The directory could not be read for this render. No published-listing count is shown."

export const HEALTH_CODE_PDF =
  "https://www.nyc.gov/assets/doh/downloads/pdf/about/healthcode/health-code-chapter23.pdf"
export const HEALTH_CODE_RULES =
  "https://codelibrary.amlegal.com/codes/newyorkcity/latest/NYCrules/0-0-0-43567"
export const OATH_GUIDE_PDF = "https://www.nyc.gov/assets/oath/downloads/pdf/Small-Business-DOHMH.pdf"
export const ABCEATS_URL = "https://a816-health.nyc.gov/ABCEatsRestaurants/"
export const OPEN_DATA_DATASET_URL =
  "https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j"

export interface GradePendingFaq {
  question: string
  answer: string
}

export const GRADE_PENDING_FAQS: GradePendingFaq[] = [
  {
    question: "What does Grade Pending mean in NYC?",
    answer:
      "Grade Pending means the letter for this inspection cycle is not final. When a reinspection scores 14 or more and the restaurant is not closed, the Department of Health and Mental Hygiene gives it a letter-grade card and a Grade Pending card. It may post Grade Pending until it has had its chance to be heard at the OATH Health Tribunal. A score of 14 or more on the first inspection does not issue that card. The restaurant keeps its prior grade card, or posts nothing if it never had one. In dataset 43nn-pn8j, Z means Grade Pending.",
  },
  {
    question: "How long can a restaurant keep Grade Pending?",
    answer:
      "It may post Grade Pending until it has had its chance to be heard at the OATH Health Tribunal. If the grade does not change at the hearing, it must post the reinspection grade card. If the score changes enough to change the grade, the Department issues a new card. If the restaurant skips the hearing, it posts the reinspection grade on the hearing date. A granted adjournment lets it keep Grade Pending until the adjourned date. These rules are in 24 RCNY §23-07(c) and (d).",
  },
  {
    question: "Is Grade Pending bad?",
    answer:
      "Grade Pending is not a letter grade, and it is not a health claim. It usually means the reinspection scored 14 or more, which is B territory at 14 to 27 points or C territory at 28 or more, and the result is being contested. Look up the score and the violations on ABCEats before you decide. A Grade A is a food-safety grade, not a health claim.",
  },
  {
    question: "What does a P grade mean?",
    answer:
      "In NYC Open Data dataset 43nn-pn8j, P means Grade Pending issued on re-opening following an initial inspection that resulted in a closure. Z means Grade Pending. N means Not Yet Graded. P is not a letter in the window. The dataset data dictionary states these codes.",
  },
  {
    question: "Is Grade Pending the same as Not Yet Graded?",
    answer:
      "No. Not Yet Graded, code N, means the city has not posted a letter yet. Grade Pending is a card issued with a B or a C after a reinspection of 14 or more, when the restaurant is not closed. A new restaurant that has not been graded is not Grade Pending.",
  },
  {
    question: "Should you eat at a Grade Pending restaurant?",
    answer:
      "The sign means the reinspection scored 14 or more. It does not say the restaurant is closed, and it does not say the meal is safe or unsafe. Look up the score and the violations at https://a816-health.nyc.gov/ABCEatsRestaurants/ before you decide. Grade A is a food-safety grade, not a health claim.",
  },
]

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/** Later of the copy date and the city file's record day. Invalid days are ignored. */
export function gradePendingDateModified(recordDay: string | null, editorial = GRADE_PENDING_UPDATED): string {
  if (!recordDay || !/^\d{4}-\d{2}-\d{2}$/.test(recordDay)) return editorial
  return recordDay > editorial ? recordDay : editorial
}

/** Dataset for the borough CSV. Counts stay out of the schema; they are computed at render. */
export function gradePendingDatasetJsonLd(data: GradePendingOpenData, pageUrl: string, dateModified?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "NYC restaurants with a grade Z row, by borough",
    description: `Distinct restaurants (CAMIS) with a grade Z row in NYC Open Data dataset ${data.datasetId}, by month and borough, for ${data.year}. Record date ${data.recordDateLabel}. The five boroughs add up to the citywide month count.`,
    url: pageUrl,
    dateModified: dateModified ?? gradePendingDateModified(data.recordDay),
    creator: { "@type": "Organization", name: "Eat Real Food NYC", url: "https://www.eatrealfoodnyc.com" },
    license: GRADE_PENDING_CC_BY_URL,
    isBasedOn: dohmhInspectionDataset(data.datasetId),
    spatialCoverage: { "@type": "Place", name: "New York City" },
    temporalCoverage: String(data.year),
    variableMeasured: [
      {
        "@type": "PropertyValue",
        name: "restaurants_grade_pending",
        description: "Distinct CAMIS with at least one grade Z inspection row in that month and borough.",
      },
    ],
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "text/csv",
      contentUrl: `${pageUrl}.csv`,
      name: "Grade Z restaurants by month and borough",
    },
  }
}
