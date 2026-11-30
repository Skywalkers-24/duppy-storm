import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { BAG_SETTINGS, WEIGHT_KG, bagItems, bagKg, fitsWeight, type Placement } from '../../src/core/bag'
import { buildFloodMap, depthCm, isFlooded, risingSoon } from '../../src/core/flood'
import { DECOYS, rng } from '../../src/core/game'
import { DEFAULT_PROFILE, generatePlan } from '../../src/core/plan'

const diff = fc.constantFrom('easy' as const, 'normal' as const, 'hard' as const)

describe('Flood Run water depth', () => {
  it('is 0 while dry, starts at 15 cm when the water arrives, only rises, and stops at 120 cm', () => {
    fc.assert(
      fc.property(diff, fc.integer(), fc.integer({ min: 0, max: 200 }), (d, seed, tick) => {
        const m = buildFloodMap(d, rng(seed))
        for (let y = 0; y < m.size; y++)
          for (let x = 0; x < m.size; x++) {
            const a = depthCm(m, x, y, tick)
            const b = depthCm(m, x, y, tick + 1)
            if (a < 0 || a > 120 || b < a) return false
            if (m.tiles[y][x] !== 'sea' && (a > 0) !== isFlooded(m, x, y, tick)) return false
            if (m.tiles[y][x] !== 'sea' && tick === m.floodAt[y][x] && a !== 15) return false
          }
        return true
      }),
      { numRuns: 40 },
    )
  })

  it('a square is only "rising" while it is still dry', () => {
    fc.assert(
      fc.property(diff, fc.integer(), fc.integer({ min: 0, max: 100 }), (d, seed, tick) => {
        const m = buildFloodMap(d, rng(seed))
        return m.tiles.every((row, y) => row.every((_, x) => !risingSoon(m, x, y, tick) || depthCm(m, x, y, tick) === 0))
      }),
      { numRuns: 40 },
    )
  })
})

describe("Duppy's Bag weight", () => {
  it('every kit item and decoy has a real, positive weight', () => {
    const plan = generatePlan({ ...DEFAULT_PROFILE, babies: 1, pets: 1, medicalNeeds: true, mobilityNeeds: true })
    for (const id of [...plan.kit.map((k) => k.id), ...DECOYS]) expect(WEIGHT_KG[id], id).toBeGreaterThan(0)
  })

  it('a typical family can carry every must-have on Easy and Normal', () => {
    const plan = generatePlan(DEFAULT_PROFILE)
    const kg = plan.kit.filter((k) => k.priority === 'critical').reduce((s, k) => s + WEIGHT_KG[k.id], 0)
    expect(kg).toBeLessThanOrEqual(BAG_SETTINGS.normal.maxKg)
    expect(kg).toBeLessThanOrEqual(BAG_SETTINGS.easy.maxKg)
  })

  it('packing only items that pass fitsWeight never goes over the limit', () => {
    fc.assert(
      fc.property(diff, fc.integer(), (d, seed) => {
        const items = bagItems(generatePlan(DEFAULT_PROFILE), d, rng(seed))
        const placed: Placement[] = []
        for (const i of items) if (fitsWeight(items, placed, i.id, BAG_SETTINGS[d].maxKg)) placed.push({ id: i.id, x: 0, y: 0, rotated: false })
        return bagKg(items, placed) <= BAG_SETTINGS[d].maxKg + 0.05
      }),
    )
  })
})
