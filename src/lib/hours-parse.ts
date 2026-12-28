import { parseTimeToMinutes } from "@/lib/utils"

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const
export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const

function clockMinutes(clock: string, meridiem: "AM" | "PM"): number | null {
  const minutes = parseTimeToMinutes(`${clock}${meridiem}`)
  if (minutes === null || minutes >= 24 * 60) return null
  return minutes
}

/** Same Google style range parser the breakfast and late hours guides use. */
export function parseHoursPiece(piece: string): { open: number | "24h"; close: number } | null {
  const text = piece.trim()
  if (!text || /^closed$/i.test(text)) return null
  if (/24\s*hours/i.test(text) || /^open\s*24/i.test(text)) return { open: "24h", close: 24 * 60 }
  const parts = text.replace(/[\u2013\u2014]/g, "-").split("-").map((part) => part.trim())
  if (parts.length !== 2) return null
  const start = parts[0].toUpperCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/)
  const end = parts[1].toUpperCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/)
  if (!start || !end || !end[3]) return null
  const startHour = Number(start[1])
  const endHour = Number(end[1])
  const startMinute = start[2] ? Number(start[2]) : 0
  const endMinute = end[2] ? Number(end[2]) : 0
  if (startHour < 1 || startHour > 12 || endHour < 1 || endHour > 12 || startMinute > 59 || endMinute > 59) return null
  const startClock = `${start[1]}${start[2] ? `:${start[2]}` : ""}`
  const endClock = `${end[1]}${end[2] ? `:${end[2]}` : ""}`
  const endMeridiem = end[3].toUpperCase() as "AM" | "PM"
  let startMeridiem = (start[3]?.toUpperCase() as "AM" | "PM" | undefined) ?? endMeridiem
  let open = clockMinutes(startClock, startMeridiem)
  const closeClock = clockMinutes(endClock, endMeridiem)
  if (open === null || closeClock === null) return null
  if (!start[3] && open >= closeClock) {
    startMeridiem = startMeridiem === "AM" ? "PM" : "AM"
    open = clockMinutes(startClock, startMeridiem)
    if (open === null) return null
  }
  let close = closeClock
  if (close <= open) close += 24 * 60
  return { open, close }
}

export function parseWorkingHoursMap(raw: string | null | undefined): Map<string, string[]> | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
  const byDay = new Map<string, string[]>()
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue
    byDay.set(key.toLowerCase(), value.map((item) => String(item)))
  }
  return byDay
}
