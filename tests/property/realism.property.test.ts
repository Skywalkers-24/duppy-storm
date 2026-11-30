import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { BAG_SETTINGS, WEIGHT_KG, bagItems, bagKg, fitsWeight, type Placement } from '../../src/core/bag'
import { FLOOD_SETTINGS, buildFloodMap, depthCm, isFlooded, pathTo, risingSoon, safeSteps, scoreFlood, walkable } from '../../src/core/flood'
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

describe('Flood Run map and tap-to-walk', () => {
  it('hazards block walking, supplies sit on streets you can reach in time, and every map is still winnable', () => {
    fc.assert(
      fc.property(diff, fc.integer(), (d, seed) => {
        const m = buildFloodMap(d, rng(seed))
        const hazards = m.tiles.flat().filter((t) => t === 'hazard').length
        return (
          !walkable('hazard') &&
          hazards === FLOOD_SETTINGS[d].hazards &&
          Number.isFinite(m.bestSteps) &&
          m.pickups.every((p) => m.tiles[p.y][p.x] === 'road' && Number.isFinite(safeSteps(m, m.home, [p.x, p.y])))
        )
      }),
      { numRuns: 60 },
    )
  })

  it('a tap path is a chain of single steps over dry streets that ends at the target', () => {
    fc.assert(
      fc.property(diff, fc.integer(), fc.integer({ min: 0, max: 20 }), (d, seed, tick) => {
        const m = buildFloodMap(d, rng(seed))
        const path = pathTo(m, m.home, m.shelter, tick)
        if (!path.length) return true
        let [x, y] = m.home
        for (const [a, b] of path) {
          if (Math.abs(a - x) + Math.abs(b - y) !== 1) return false
          if (!walkable(m.tiles[b][a])) return false
          if (m.tiles[b][a] !== 'shelter' && isFlooded(m, a, b, tick)) return false
          ;[x, y] = [a, b]
        }
        return x === m.shelter[0] && y === m.shelter[1]
      }),
      { numRuns: 60 },
    )
  })

  it('at the start there is always a dry path from home to the shelter', () => {
    fc.assert(fc.property(diff, fc.integer(), (d, seed) => {
      const m = buildFloodMap(d, rng(seed))
      return pathTo(m, m.home, m.shelter, 0).length > 0
    }), { numRuns: 60 })
  })

  it('the score only goes up with supplies and the neighbour, and getting everything is always 100', () => {
    fc.assert(
      fc.property(diff, fc.integer(), (d, seed) => {
        const m = buildFloodMap(d, rng(seed))
        const sc = (p: number, h: boolean) => scoreFlood(m, { reached: true, drowned: false, steps: 99, helpedNeighbour: h, pickups: p }).score
        for (let p = 0; p < m.pickups.length; p++) if (sc(p + 1, false) < sc(p, false)) return false
        return sc(m.pickups.length, true) === 100 && sc(0, true) >= sc(0, false)
      }),
      { numRuns: 60 },
    )
  })
})
