import Link from "next/link"
import { displayName, dayLabel, monthLabel, type BoroughClosureCount, type BoroughMonthRow, type ClosureEvent } from "@/lib/restaurant-closures"

export function ClosureEventTable({ events, caption }: { events: ClosureEvent[]; caption: string }) {
  return (
    <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Restaurant</th>
            <th scope="col" className="px-3 py-2 font-medium">Borough</th>
            <th scope="col" className="px-3 py-2 font-medium">Closure date</th>
            <th scope="col" className="px-3 py-2 font-medium">Reopened</th>
            <th scope="col" className="px-3 py-2 font-medium">Reopened date</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const name = displayName(event)
            return (
              <tr key={`${event.camis}-${event.closureDate}-${event.action}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2">
                  {event.listingPath ? (
                    <Link href={event.listingPath} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                </td>
                <td className="px-3 py-2">{event.borough}</td>
                <td className="px-3 py-2 tabular">{dayLabel(event.closureDate)}</td>
                <td className="px-3 py-2">{event.reopened ? "Yes" : "No"}</td>
                <td className="px-3 py-2 tabular">{event.reopenedDate ? dayLabel(event.reopenedDate) : "Not reopened"}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function BoroughClosureTable({
  events,
  caption,
  recordDateLabel,
}: {
  events: ClosureEvent[]
  caption: string
  recordDateLabel: string
}) {
  return (
    <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Restaurant</th>
            <th scope="col" className="px-3 py-2 font-medium">Neighborhood</th>
            <th scope="col" className="px-3 py-2 font-medium">Closed</th>
            <th scope="col" className="px-3 py-2 font-medium">Reopened</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const name = displayName(event)
            return (
              <tr key={`${event.camis}-${event.closureDate}-${event.action}`} className="border-t" style={{ borderColor: "var(--hairline)" }}>
                <td className="px-3 py-2">
                  {event.listingPath ? (
                    <Link href={event.listingPath} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                </td>
                <td className="px-3 py-2">{event.neighborhood ?? "None"}</td>
                <td className="px-3 py-2 tabular">{dayLabel(event.closureDate)}</td>
                <td className="px-3 py-2 tabular">
                  {event.reopenedDate ? dayLabel(event.reopenedDate) : `not reopened as of ${recordDateLabel}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function BoroughMonthCountTable({ rows, caption }: { rows: BoroughMonthRow[]; caption: string }) {
  return (
    <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Month</th>
            <th scope="col" className="px-3 py-2 font-medium">Events</th>
            <th scope="col" className="px-3 py-2 font-medium">Restaurants</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.month} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              <td className="px-3 py-2">{monthLabel(row.month)}</td>
              <td className="px-3 py-2 tabular">{row.events.toLocaleString("en-US")}</td>
              <td className="px-3 py-2 tabular">{row.restaurants.toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function BoroughCountTable({
  rows,
  caption,
  hrefFor,
}: {
  rows: BoroughClosureCount[]
  caption: string
  hrefFor?: (name: string) => string | null
}) {
  return (
    <div className="mt-6 overflow-x-auto border" style={{ borderColor: "var(--hairline)", backgroundColor: "#fff" }}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr style={{ color: "var(--color-muted)" }}>
            <th scope="col" className="px-3 py-2 font-medium">Borough</th>
            <th scope="col" className="px-3 py-2 font-medium">Events</th>
            <th scope="col" className="px-3 py-2 font-medium">Restaurants</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t" style={{ borderColor: "var(--hairline)" }}>
              <td className="px-3 py-2">
                {hrefFor?.(row.name) ? (
                  <Link href={hrefFor(row.name) as string} className="underline underline-offset-4" style={{ color: "var(--color-jade)" }}>
                    {row.name}
                  </Link>
                ) : (
                  row.name
                )}
              </td>
              <td className="px-3 py-2 tabular">{row.events.toLocaleString("en-US")}</td>
              <td className="px-3 py-2 tabular">{row.restaurants.toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
