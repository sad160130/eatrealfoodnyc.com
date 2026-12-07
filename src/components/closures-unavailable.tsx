import { OriginalResearch } from "@/components/original-research"
import {
  CLOSURES_UNAVAILABLE_DESCRIPTION,
  CLOSURES_UNAVAILABLE_LEAD,
  DOHMH_DATASET_ID,
  DOHMH_DATASET_URL,
} from "@/lib/restaurant-closures"

/** Rendered when the city file did not respond and no saved file exists. */
export function ClosuresUnavailable({ path, crumb, title }: { path: string; crumb: string; title: string }) {
  return (
    <OriginalResearch
      path={path}
      crumb={crumb}
      title={title}
      lead={<p className="dek mt-4">{CLOSURES_UNAVAILABLE_LEAD}</p>}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: title,
        description: CLOSURES_UNAVAILABLE_DESCRIPTION,
        url: `https://www.eatrealfoodnyc.com${path}`,
      }}
    >
      <p className="text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        NYC closure data is temporarily unavailable. NYC Open Data dataset {DOHMH_DATASET_ID} did not respond, and this page has no previously saved file to show. No closure count is shown. The page tries again within a few minutes.
      </p>
      <p className="mt-3 text-base leading-relaxed" style={{ maxWidth: "65ch" }}>
        Source file:{" "}
        <a href={DOHMH_DATASET_URL} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
          DOHMH New York City Restaurant Inspection Results
        </a>
        , dataset {DOHMH_DATASET_ID}.
      </p>
    </OriginalResearch>
  )
}
