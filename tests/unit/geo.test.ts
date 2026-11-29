import { describe, expect, it } from 'vitest'
import { haversineKm } from '../../src/core/geo'

describe('haversineKm', () => {
  it('is zero for the same point', () => {
    expect(haversineKm({ lat: 18, lon: -76.8 }, { lat: 18, lon: -76.8 })).toBe(0)
  })
  it('matches a known distance (Kingston to Nassau is about 800 km)', () => {
    const d = haversineKm({ lat: 18.0, lon: -76.8 }, { lat: 25.1, lon: -77.3 })
    expect(d).toBeGreaterThan(770)
    expect(d).toBeLessThan(810)
  })
})
