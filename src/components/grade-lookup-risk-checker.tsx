"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  COMPARE_MAX_RESTAURANTS,
  HOURS_FILTER_LABELS,
  HOURS_FILTERS,
  RISK_CHECKER_PAGE_SIZE,
  RISK_CHECKER_PATH,
  RISK_FILTER_LABELS,
  RISK_FILTERS,
  compareHref,
  criticalCountLabel,
  type HoursFilter,
  type RiskCheckerResultRow,
  type RiskFilter,
} from "@/lib/risk-checker"

interface FilterOptions {
  boroughs: string[]
  neighborhoods: Array<{ borough: string; neighborhood: string }>
  cuisines: string[]
}

interface CheckerResponse {
  rows: RiskCheckerResultRow[]
  total: number
  page: number
  limit: number
  hasMore: boolean
  windowStartIso: string | null
  criticalIndexOk: boolean
  options: FilterOptions
  error?: string
}

const selectClass = "mt-1 h-11 w-full border px-3 text-base"
const selectStyle = { borderColor: "var(--hairline)", backgroundColor: "#fff", color: "var(--color-text)" }

export default function GradeLookupRiskChecker() {
  const [borough, setBorough] = useState("")
  const [neighborhood, setNeighborhood] = useState("")
  const [cuisine, setCuisine] = useState("")
  const [hours, setHours] = useState<HoursFilter>("any")
  const [risk, setRisk] = useState<RiskFilter>("all")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [data, setData] = useState<CheckerResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const params = new URLSearchParams()
    if (borough) params.set("borough", borough)
    if (neighborhood) params.set("neighborhood", neighborhood)
    if (cuisine) params.set("cuisine", cuisine)
    params.set("hours", hours)
    params.set("risk", risk)
    params.set("page", String(page))
    params.set("limit", String(RISK_CHECKER_PAGE_SIZE))
    const controller = new AbortController()
    setLoading(true)
    fetch(`${RISK_CHECKER_PATH}?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const json = (await response.json()) as CheckerResponse
        if (!response.ok) throw new Error(json.error || "The checker could not load listings.")
        setData(json)
        setError(null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : "The checker could not load listings.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [borough, neighborhood, cuisine, hours, risk, page])

  const neighborhoods = useMemo(() => {
    const rows = data?.options.neighborhoods ?? []
    return borough ? rows.filter((row) => row.borough === borough) : rows
  }, [borough, data])

  const compareUrl = compareHref(selected)

  function toggleSlug(slug: string) {
    setSelected((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug)
      if (prev.length >= COMPARE_MAX_RESTAURANTS) return prev
      return [...prev, slug]
    })
  }

  function resetPage<T>(setter: (value: T) => void, value: T) {
    setter(value)
    setPage(1)
  }

  return (
    <div>
      <form
        className="mt-6 grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="block text-sm font-semibold" style={{ color: "var(--color-forest)" }}>
          Borough
          <select
            className={selectClass}
            style={selectStyle}
            value={borough}
            onChange={(event) => {
              resetPage(setBorough, event.target.value)
              setNeighborhood("")
            }}
          >
            <option value="">All boroughs</option>
            {(data?.options.boroughs ?? []).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold" style={{ color: "var(--color-forest)" }}>
          Neighborhood
          <select
            className={selectClass}
            style={selectStyle}
            value={neighborhood}
            onChange={(event) => resetPage(setNeighborhood, event.target.value)}
          >
            <option value="">All neighborhoods</option>
            {neighborhoods.map((row) => (
              <option key={`${row.borough}:${row.neighborhood}`} value={row.neighborhood}>
                {borough ? row.neighborhood : `${row.neighborhood}, ${row.borough}`}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold" style={{ color: "var(--color-forest)" }}>
          Open by time
          <select
            className={selectClass}
            style={selectStyle}
            value={hours}
            onChange={(event) => resetPage(setHours, event.target.value as HoursFilter)}
          >
            {HOURS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {HOURS_FILTER_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold" style={{ color: "var(--color-forest)" }}>
          Cuisine
          <select
            className={selectClass}
            style={selectStyle}
            value={cuisine}
            onChange={(event) => resetPage(setCuisine, event.target.value)}
          >
            <option value="">All cuisines</option>
            {(data?.options.cuisines ?? []).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold sm:col-span-2" style={{ color: "var(--color-forest)" }}>
          24 month critical violation history
          <select
            className={selectClass}
            style={selectStyle}
            value={risk}
            onChange={(event) => resetPage(setRisk, event.target.value as RiskFilter)}
          >
            {RISK_FILTERS.map((value) => (
              <option key={value} value={value}>
                {RISK_FILTER_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </form>

      <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--color-muted)" }}>
        Hours come from the hours stored on each published listing. Critical violation counts come from NYC Open Data dataset 43nn-pn8j
        {data?.windowStartIso ? `, inspection dates on or after ${data.windowStartIso}` : ""}. A missing CAMIS, or no inspection in that window, is not counted as zero. Grade A is a food safety grade, not a health claim.
      </p>

      {data && !data.criticalIndexOk ? (
        <p className="mt-3 text-sm leading-relaxed">
          The city inspection file could not be read for 24 month critical counts. Grade, hours, neighborhood, and cuisine filters still use the published listings.
        </p>
      ) : null}

      {error ? <p className="mt-6 text-base leading-relaxed">{error}</p> : null}
      {loading ? <p className="mt-6 text-base leading-relaxed">Loading published listings.</p> : null}

      {!loading && data ? (
        <div className="mt-6 pb-28">
          <p className="text-sm" style={{ color: "var(--color-muted)" }}>
            {data.total === 0
              ? "No published listing matched these filters."
              : `${data.total} published listing${data.total === 1 ? "" : "s"} matched. Showing ${data.rows.length} on this page.`}
          </p>

          <ul className="mt-4 space-y-3 md:hidden">
            {data.rows.map((row) => (
              <li key={row.slug} className="border p-4" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selected.includes(row.slug)}
                    disabled={!selected.includes(row.slug) && selected.length >= COMPARE_MAX_RESTAURANTS}
                    onChange={() => toggleSlug(row.slug)}
                  />
                  <span>
                    <Link href={row.listingPath} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                      {row.name}
                    </Link>
                    <span className="mt-1 block text-sm" style={{ color: "var(--color-muted)" }}>
                      {[row.neighborhood, row.borough].filter(Boolean).join(", ")}
                      {row.cuisine ? ` · ${row.cuisine}` : ""}
                    </span>
                  </span>
                </label>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="eyebrow">Official grade</dt>
                    <dd>{row.gradeLabel}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Inspection date</dt>
                    <dd>{row.inspectionDateLabel ?? "Not on file"}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Critical violations, 24 months</dt>
                    <dd>{criticalCountLabel(row.criticalBucket, row.criticalCount24m)}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Hours</dt>
                    <dd>{row.hoursLabel}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full border text-left text-sm" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
              <caption className="sr-only">Published listings matching the inspection risk checker filters</caption>
              <thead>
                <tr className="border-b" style={{ borderColor: "var(--hairline)" }}>
                  <th className="px-3 py-2 font-semibold">Compare</th>
                  <th className="px-3 py-2 font-semibold">Restaurant</th>
                  <th className="px-3 py-2 font-semibold">Neighborhood</th>
                  <th className="px-3 py-2 font-semibold">Cuisine</th>
                  <th className="px-3 py-2 font-semibold">Official grade</th>
                  <th className="px-3 py-2 font-semibold">Inspection date</th>
                  <th className="px-3 py-2 font-semibold">Critical, 24 months</th>
                  <th className="px-3 py-2 font-semibold">Hours</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.slug} className="border-b" style={{ borderColor: "var(--hairline)" }}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label={`Select ${row.name} for comparison`}
                        checked={selected.includes(row.slug)}
                        disabled={!selected.includes(row.slug) && selected.length >= COMPARE_MAX_RESTAURANTS}
                        onChange={() => toggleSlug(row.slug)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Link href={row.listingPath} className="font-semibold underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{[row.neighborhood, row.borough].filter(Boolean).join(", ") || "Not on file"}</td>
                    <td className="px-3 py-2">{row.cuisine ?? "Not on file"}</td>
                    <td className="px-3 py-2">{row.gradeLabel}</td>
                    <td className="px-3 py-2">{row.inspectionDateLabel ?? "Not on file"}</td>
                    <td className="px-3 py-2">{criticalCountLabel(row.criticalBucket, row.criticalCount24m)}</td>
                    <td className="px-3 py-2">{row.hoursLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="inline-flex h-11 items-center justify-center rounded-md border px-4 text-sm font-semibold"
              style={{ borderColor: "var(--hairline)", color: "var(--color-forest)" }}
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous page
            </button>
            <button
              type="button"
              className="inline-flex h-11 items-center justify-center rounded-md border px-4 text-sm font-semibold"
              style={{ borderColor: "var(--hairline)", color: "var(--color-forest)" }}
              disabled={!data.hasMore}
              onClick={() => setPage((value) => value + 1)}
            >
              Next page
            </button>
          </div>
        </div>
      ) : null}

      <div className="sticky bottom-0 z-20 mt-6 border p-4" style={{ borderColor: "var(--hairline)", backgroundColor: "var(--color-cream)" }}>
        <p className="text-sm" style={{ color: "var(--color-muted)" }}>
          Select 2 or 3 restaurants, then compare them side by side.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {compareUrl ? (
            <Link
              href={compareUrl}
              className="inline-flex h-11 items-center justify-center rounded-md bg-forest px-5 text-sm font-semibold text-cream"
            >
              Compare selected
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-11 cursor-not-allowed items-center justify-center rounded-md px-5 text-sm font-semibold"
              style={{ backgroundColor: "var(--hairline)", color: "var(--color-muted)" }}
            >
              Compare selected
            </button>
          )}
          <button
            type="button"
            className="text-sm font-semibold underline underline-offset-4"
            style={{ color: "var(--color-jade)" }}
            onClick={() => setSelected([])}
          >
            Clear selection
          </button>
          <p className="text-sm">{selected.length} of {COMPARE_MAX_RESTAURANTS} selected</p>
        </div>
      </div>
    </div>
  )
}
