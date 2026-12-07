/**
 * Last successful value for a render that must not fail when the origin does.
 * Memory covers this instance. On Vercel, the runtime cache covers other
 * instances and later deployments. A write that does not fit is skipped.
 */
export interface LastGoodStore<T> {
  read(): Promise<T | null>
  write(value: T): Promise<void>
}

export type LastGoodResult<T> =
  | { status: "live"; value: T }
  | { status: "stale"; value: T }
  | { status: "unavailable"; error: unknown }

export function memoryStore<T>(): LastGoodStore<T> {
  let value: T | null = null
  return {
    read: async () => value,
    write: async (next) => {
      value = next
    },
  }
}

export function layeredStore<T>(stores: LastGoodStore<T>[]): LastGoodStore<T> {
  return {
    async read() {
      for (const store of stores) {
        try {
          const hit = await store.read()
          if (hit != null) return hit
        } catch {
          // A broken copy must not hide the next one.
        }
      }
      return null
    },
    async write(value) {
      for (const store of stores) {
        try {
          await store.write(value)
        } catch {
          // A failed copy must not drop the others.
        }
      }
    },
  }
}

function runtimeCacheEnabled(): boolean {
  return process.env.VERCEL === "1" || Boolean(process.env.RUNTIME_CACHE_ENDPOINT)
}

export function runtimeCacheStore<T>(options: {
  key: string
  ttlSeconds: number
  maxBytes: number
}): LastGoodStore<T> {
  return {
    async read() {
      if (!runtimeCacheEnabled()) return null
      try {
        const { getCache } = await import("@vercel/functions")
        const hit = await getCache({ namespace: "dohmh-last-good" }).get(options.key)
        return (hit ?? null) as T | null
      } catch {
        return null
      }
    },
    async write(value) {
      if (!runtimeCacheEnabled()) return
      try {
        const encoded = JSON.stringify(value)
        if (encoded.length > options.maxBytes) {
          console.error(`last-good ${options.key} is ${encoded.length} bytes and was not stored in the runtime cache`)
          return
        }
        const { getCache } = await import("@vercel/functions")
        await getCache({ namespace: "dohmh-last-good" }).set(options.key, value, {
          ttl: options.ttlSeconds,
          name: options.key,
        })
      } catch (error) {
        const name = error instanceof Error ? error.name : "Error"
        console.error(`last-good ${options.key} write failed (${name})`)
      }
    },
  }
}

/**
 * On success, remember the value. On failure, return the last value that
 * passed `valid`. Never throws: a miss is `unavailable`.
 */
export async function withLastGood<T>(
  load: () => Promise<T>,
  store: LastGoodStore<T>,
  valid: (value: unknown) => value is T
): Promise<LastGoodResult<T>> {
  try {
    const value = await load()
    if (!valid(value)) throw new Error("DOHMH response failed validation")
    await store.write(value)
    return { status: "live", value }
  } catch (error) {
    try {
      const hit = await store.read()
      if (valid(hit)) return { status: "stale", value: hit }
    } catch {
      // An unreadable cache is the same as a miss.
    }
    return { status: "unavailable", error }
  }
}
