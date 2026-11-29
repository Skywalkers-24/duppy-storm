/**
 * Live storm watch. The US National Hurricane Center publishes active storms at
 * https://www.nhc.noaa.gov/CurrentStorms.json. The file sends no CORS header, so browsers cannot read it
 * directly: api/storms.ts fetches it on the server, runs it through this parser and returns the clean result.
 * The feed is an empty list outside hurricane season, so the parser is defensive about every field.
 */
export interface LiveStorm {
  name: string
  kt: number | null
}

const MAX_STORMS = 10

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 400 ? Math.round(n) : null
}

const cleanName = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  // Letters, digits, spaces, hyphens and apostrophes only. Storm names are plain words.
  const s = v.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 40)
  return s.length ? s : null
}

export function parseActiveStorms(json: unknown): LiveStorm[] {
  const list = (json as { activeStorms?: unknown } | null)?.activeStorms
  if (!Array.isArray(list)) return []
  const out: LiveStorm[] = []
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue
    const o = item as Record<string, unknown>
    const name = cleanName(o.name)
    if (!name) continue
    out.push({ name, kt: num(o.intensity) })
    if (out.length >= MAX_STORMS) break
  }
  return out
}

export type LiveResult = { ok: true; storms: LiveStorm[] } | { ok: false }

export async function fetchLiveStorms(
  opts: { url?: string; timeoutMs?: number; fetchImpl?: typeof fetch; online?: boolean } = {},
): Promise<LiveResult> {
  const { url = '/api/storms', timeoutMs = 8000, fetchImpl = globalThis.fetch, online = true } = opts
  if (!online || typeof fetchImpl !== 'function') return { ok: false }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal })
    if (!res.ok) return { ok: false }
    const body = (await res.json()) as { storms?: unknown }
    // Run the parser again on the client: never trust the shape of a network response.
    return { ok: true, storms: parseActiveStorms({ activeStorms: body.storms }) }
  } catch {
    return { ok: false }
  } finally {
    clearTimeout(timer)
  }
}
