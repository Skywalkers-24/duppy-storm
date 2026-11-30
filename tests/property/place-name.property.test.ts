import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { fetchPlaceName, formatCoords, parsePlaceName } from '../../src/core/place-name'

describe('place name (properties)', () => {
  it('never throws and returns a short clean name or null, for any JSON', () => {
    fc.assert(fc.property(fc.anything(), (v) => {
      const n = parsePlaceName(v)
      return n === null || (n.length > 0 && n.length <= 98 && !/[<>{}]/.test(n))
    }))
  })
  it('prefers the city and adds the country', () => {
    expect(parsePlaceName({ address: { city: 'Bengaluru', state: 'Karnataka', country: 'India' } })).toBe('Bengaluru, India')
    expect(parsePlaceName({ address: { town: 'Montego Bay', country: 'Jamaica' } })).toBe('Montego Bay, Jamaica')
    expect(parsePlaceName({ address: { country: 'Barbados' } })).toBe('Barbados')
    expect(parsePlaceName({ address: { city: '<script>x</script>', country: 'X' } })).toBe('scriptxscript, X')
    expect(parsePlaceName({})).toBeNull()
  })
  it('formats coordinates to two decimals', () => {
    expect(formatCoords(12.9312, 77.6698)).toBe('12.93, 77.67')
  })
  it('falls back to null on any failure', async () => {
    expect(await fetchPlaceName(1, 2, 'en', (() => Promise.reject(new Error('x'))) as typeof fetch)).toBeNull()
    expect(await fetchPlaceName(1, 2, 'en', (async () => new Response('', { status: 429 })) as typeof fetch)).toBeNull()
    expect(await fetchPlaceName(1, 2, 'en', (async () => new Response(JSON.stringify({ address: { city: 'Roseau', country: 'Dominica' } }))) as typeof fetch)).toBe('Roseau, Dominica')
  })
})
