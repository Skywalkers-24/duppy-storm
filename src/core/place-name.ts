/**
 * Name for "Use my location", from OpenStreetMap Nominatim reverse geocoding.
 * Policy (https://operations.osmfoundation.org/policies/nominatim/): light use only, cache results,
 * credit OpenStreetMap. We ask once per tap, send the position rounded to 2 decimals (about 1 km; a town
 * name needs no more), cache the name with the coordinates, and fall back to coordinates when offline
 * or on any error. The position never leaves the device otherwise.
 */
export function parsePlaceName(json: unknown): string | null {
  const a = (json as { address?: Record<string, unknown> } | null)?.address
  if (!a || typeof a !== 'object') return null
  const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} '.,()-]/gu, '').trim().slice(0, 48) : '')
  const local = [a.city, a.town, a.village, a.municipality, a.suburb, a.county, a.state_district, a.state].map(clean).find((x) => x.length > 0)
  const country = clean(a.country)
  if (!local && !country) return null
  return local && country && local !== country ? `${local}, ${country}` : (local || country)
}

export const formatCoords = (lat: number, lon: number) => `${lat.toFixed(2)}, ${lon.toFixed(2)}`

export async function fetchPlaceName(lat: number, lon: number, lang: string, fetchImpl: typeof fetch = globalThis.fetch): Promise<string | null> {
  if (typeof fetchImpl !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 6000)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&accept-language=${encodeURIComponent(lang)}`
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    return res.ok ? parsePlaceName(await res.json()) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
