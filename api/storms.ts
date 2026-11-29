/**
 * Live storm watch proxy (Vercel Function). Fetches the NHC active-storm list on the server because the
 * file has no CORS header, returns only the parsed, sanitised names and winds, and caches for 5 minutes.
 * Source: https://www.nhc.noaa.gov/CurrentStorms.json (public domain).
 */
import { parseActiveStorms, type LiveStorm } from '../src/core/storms-live'

let cache: { at: number; storms: LiveStorm[] } | null = null
const TTL_MS = 5 * 60_000

export async function GET(): Promise<Response> {
  const now = Date.now()
  if (!cache || now - cache.at > TTL_MS) {
    try {
      const res = await fetch('https://www.nhc.noaa.gov/CurrentStorms.json', { signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw new Error('bad status')
      cache = { at: now, storms: parseActiveStorms(await res.json()) }
    } catch {
      if (!cache) return new Response(JSON.stringify({ error: 'unavailable' }), { status: 502, headers: { 'Content-Type': 'application/json' } })
    }
  }
  return new Response(JSON.stringify({ storms: cache.storms, updatedAt: new Date(cache.at).toISOString() }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  })
}
