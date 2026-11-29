import { describe, expect, it } from 'vitest'
import { STORMS } from '../../src/data/storms'
import { buildReplay, sample } from '../../src/core/storm'
import { PLACES } from '../../src/data/locations'
import { haversineKm } from '../../src/core/geo'

describe('real storm data', () => {
  it('ships real HURDAT2 tracks', () => {
    expect(STORMS.length).toBeGreaterThanOrEqual(4)
    for (const s of STORMS) {
      expect(s.source).toContain('HURDAT2')
      expect(s.points.length).toBeGreaterThan(30)
      expect(s.peakKt).toBeGreaterThanOrEqual(100)
    }
  })
  it('replays each storm at every place, reaching a direct hit at the closest point', () => {
    for (const s of STORMS) {
      for (const place of PLACES) {
        const r = buildReplay(s, place)
        expect(r.endMs).toBeGreaterThan(r.startMs)
        const mid = sample(r, (r.closestMs - r.startMs) / (r.endMs - r.startMs))
        expect(mid.distanceKm).toBeLessThan(250)
        expect(sample(r, 0).distanceKm).toBeGreaterThan(300)
      }
    }
  })
  it('interpolates smoothly', () => {
    const r = buildReplay(STORMS[0], PLACES[0])
    let prev = sample(r, 0)
    for (let i = 1; i <= 200; i++) {
      const cur = sample(r, i / 200)
      expect(haversineKm(prev, cur)).toBeLessThan(250)
      prev = cur
    }
  })
})
