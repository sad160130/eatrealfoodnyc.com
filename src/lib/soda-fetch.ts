import {
  DOHMH_FETCH_MAX_ATTEMPTS,
  DOHMH_SODA_URL,
  dohmhRetryDelayMs,
  isRetryableDohmhStatus,
} from "@/lib/dohmh-refresh"

/**
 * After a Socrata outage, later calls in this process skip the origin for a
 * minute. The first failure still uses the full retry budget. A new process
 * tries again immediately.
 */
const SODA_CIRCUIT_MS = 60_000

let sodaDownUntil = 0
let sodaDownStatus: number | null = null

export function resetSodaCircuitForTests(): void {
  sodaDownUntil = 0
  sodaDownStatus = null
}

function sodaCircuitOpen(now = Date.now()): boolean {
  return now < sodaDownUntil
}

function tripSodaCircuit(status: number | null, now = Date.now()): void {
  sodaDownUntil = now + SODA_CIRCUIT_MS
  sodaDownStatus = status
}

export class SodaRequestError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null) {
    super(message)
    this.name = "SodaRequestError"
    this.status = status
  }
}

export type SodaFetch = (
  input: URL,
  init?: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }
) => Promise<Response>

export interface SodaFetchOptions {
  params: Record<string, string>
  revalidateSeconds: number
  tags?: string[]
  timeoutMs?: number
  /** Thrown as `DOHMH ${label} request failed (503)`. */
  label: string
  logEvent: string
  fetchImpl?: SodaFetch
  sleep?: (ms: number) => Promise<void>
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function failed(label: string, status: number | null): SodaRequestError {
  const text = status == null ? "network" : String(status)
  return new SodaRequestError(`DOHMH ${label} request failed (${text})`, status)
}

/**
 * One SODA JSON read with backoff on 429, 5xx, and network errors.
 * A 200 body is cached by Next for `revalidateSeconds`. A non-200 is not
 * cached. The caller decides what to serve when this throws.
 */
export async function fetchSodaJson(options: SodaFetchOptions): Promise<unknown> {
  if (sodaCircuitOpen()) throw failed(options.label, sodaDownStatus)
  const url = new URL(DOHMH_SODA_URL)
  for (const [key, value] of Object.entries(options.params)) url.searchParams.set(key, value)
  const fetchImpl = options.fetchImpl ?? fetch
  const sleep = options.sleep ?? delay
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "eatrealfoodnyc-research",
  }
  if (process.env.DOHMH_APP_TOKEN) headers["X-App-Token"] = process.env.DOHMH_APP_TOKEN

  let lastStatus: number | null = null
  let lastError: unknown
  for (let attempt = 1; attempt <= DOHMH_FETCH_MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
        next: { revalidate: options.revalidateSeconds, tags: options.tags },
      })
      if (response.ok) return await response.json()
      lastStatus = response.status
      await response.body?.cancel().catch(() => undefined)
      const retry = isRetryableDohmhStatus(response.status) && attempt < DOHMH_FETCH_MAX_ATTEMPTS
      if (!retry) break
      console.info(JSON.stringify({ event: options.logEvent, status: response.status, attempt }))
      await sleep(dohmhRetryDelayMs(attempt, response.headers.get("retry-after")))
    } catch (error) {
      if (error instanceof SodaRequestError) throw error
      lastError = error
      if (attempt >= DOHMH_FETCH_MAX_ATTEMPTS) break
      console.info(JSON.stringify({ event: options.logEvent, status: null, attempt }))
      await sleep(dohmhRetryDelayMs(attempt, null))
    }
  }
  tripSodaCircuit(lastStatus)
  if (lastStatus != null) throw failed(options.label, lastStatus)
  throw lastError instanceof Error ? lastError : failed(options.label, null)
}
