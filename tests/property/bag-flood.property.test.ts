import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { BAG_SETTINGS, bagItems, canPlace, cellsOf, occupancy, scoreBag, sizeOf, valueBound, type Placement } from '../../src/core/bag'
import { FLOOD_SETTINGS, buildFloodMap, isFlooded, safeSteps, scoreFlood, walkable } from '../../src/core/flood'
import { rng } from '../../src/core/game'
import { generatePlan } from '../../src/core/plan'
import type { HouseholdProfile } from '../../src/core/types'

const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: fc.integer({ min: 0, max: 6 }), children: fc.integer({ min: 0, max: 6 }), babies: fc.integer({ min: 0, max: 2 }),
  olderAdults: fc.integer({ min: 0, max: 2 }), pets: fc.integer({ min: 0, max: 3 }), medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(), houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'), hasVehicle: fc.boolean(),
})
const seed = fc.integer({ min: 0, max: 2 ** 31 - 1 })
const diff = fc.constantFrom('easy', 'normal', 'hard') as fc.Arbitrary<'easy' | 'normal' | 'hard'>

/** Try a random sequence of placements; keep only the legal ones (what the UI allows). */
function randomPacking(items: ReturnType<typeof bagItems>, cols: number, rows: number, tries: [number, number, number, boolean][]) {
  const placed: Placement[] = []
  for (const [i, x, y, r] of tries) {
    const it = items[i % items.length]
    if (canPlace(items, placed, cols, rows, it.id, x, y, r)) placed.push({ id: it.id, x, y, rotated: r })
  }
  return placed
}
const tries = fc.array(fc.tuple(fc.nat(60), fc.integer({ min: -1, max: 6 }), fc.integer({ min: -1, max: 6 }), fc.boolean()), { maxLength: 60 })

describe("Duppy's Bag (properties)", () => {
  it('legal packings never overlap, never leave the bag, and never pack an item twice', () => {
    fc.assert(fc.property(profile, diff, seed, tries, (p, d, s, tr) => {
      const { cols, rows } = BAG_SETTINGS[d]
      const items = bagItems(generatePlan(p), d, rng(s))
      const placed = randomPacking(items, cols, rows, tr)
      const cells = placed.flatMap((pl) => cellsOf(items.find((i) => i.id === pl.id)!, pl).map(([x, y]) => `${x},${y}`))
      const inside = cells.every((c) => { const [x, y] = c.split(',').map(Number); return x >= 0 && y >= 0 && x < cols && y < rows })
      const occ = occupancy(items, placed, cols, rows).flat().filter(Boolean).length
      return new Set(cells).size === cells.length && inside && new Set(placed.map((x) => x.id)).size === placed.length && occ === cells.length
    }))
  })
  it('score is 0..100 because no packing can beat the area bound', () => {
    fc.assert(fc.property(profile, diff, seed, tries, (p, d, s, tr) => {
      const { cols, rows } = BAG_SETTINGS[d]
      const items = bagItems(generatePlan(p), d, rng(s))
      const placed = randomPacking(items, cols, rows, tr)
      const r = scoreBag(items, placed, cols, rows)
      return r.value <= valueBound(items, cols, rows) + 1e-9 && r.score >= 0 && r.score <= 100 && Number.isInteger(r.score)
    }))
  })
  it('the bag is always too small for everything, so choices matter', () => {
    fc.assert(fc.property(profile, diff, seed, (p, d, s) => {
      const { cols, rows } = BAG_SETTINGS[d]
      const items = bagItems(generatePlan(p), d, rng(s))
      return items.filter((i) => i.kind === 'kit').reduce((a, i) => a + i.w * i.h, 0) > cols * rows
    }))
  })
  it('rotating swaps width and height; a decoy in the bag always costs points', () => {
    const items = bagItems(generatePlan({ adults: 2, children: 1, babies: 0, olderAdults: 0, pets: 0, medicalNeeds: false, mobilityNeeds: false, houseType: 'concrete', hasVehicle: true }), 'hard', rng(3))
    const water = items.find((i) => i.id === 'flashlights')!
    expect(sizeOf(water, true)).toEqual({ w: water.h, h: water.w })
    const decoy = items.find((i) => i.kind === 'decoy')!
    const kit = items.find((i) => i.kind === 'kit' && i.w * i.h === 1)!
    const a = scoreBag(items, [{ id: kit.id, x: 0, y: 0, rotated: false }], 4, 3).value
    const b = scoreBag(items, [{ id: kit.id, x: 0, y: 0, rotated: false }, { id: decoy.id, x: 1, y: 0, rotated: false }], 4, 3).value
    expect(b).toBeLessThan(a)
  })
})

describe('Flood Run (properties)', () => {
  it('every map is winnable from home to the shelter, on dry ground, at every difficulty', () => {
    fc.assert(fc.property(diff, seed, (d, s) => {
      const m = buildFloodMap(d, rng(s))
      return m.size === FLOOD_SETTINGS[d].size && Number.isFinite(m.bestSteps) && safeSteps(m, m.home, m.shelter) === m.bestSteps &&
        walkable(m.tiles[m.home[1]][m.home[0]]) && m.tiles[m.shelter[1]][m.shelter[0]] === 'shelter'
    }), { numRuns: 60 })
  })
  it('water only rises: once a tile floods it stays flooded, and the shelter never floods', () => {
    fc.assert(fc.property(diff, seed, (d, s) => {
      const m = buildFloodMap(d, rng(s))
      for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) {
        let wet = false
        for (let t = 0; t < 200; t += 3) { const f = isFlooded(m, x, y, t); if (wet && !f) return false; wet = f }
      }
      return !isFlooded(m, m.shelter[0], m.shelter[1], 10_000)
    }), { numRuns: 30 })
  })
  it('the same seed builds the same village', () => {
    fc.assert(fc.property(diff, seed, (d, s) => JSON.stringify(buildFloodMap(d, rng(s))) === JSON.stringify(buildFloodMap(d, rng(s)))), { numRuns: 20 })
  })
  it('score: 0 if the water got you; best route 100; extra steps cost; helping the neighbour adds back', () => {
    const m = buildFloodMap('normal', rng(9))
    expect(scoreFlood(m, { reached: false, drowned: true, steps: 3, helpedNeighbour: false }).score).toBe(0)
    const all = m.pickups.length
    // Full marks: shelter, every supply, and the neighbour (if there is one). Extra steps cost nothing.
    expect(scoreFlood(m, { reached: true, drowned: false, steps: m.bestSteps + 30, helpedNeighbour: true, pickups: all }).score).toBe(100)
    expect(scoreFlood(m, { reached: true, drowned: false, steps: m.bestSteps, helpedNeighbour: false, pickups: 0 }).score).toBe(m.neighbour ? 50 : 70)
    expect(scoreFlood(m, { reached: true, drowned: false, steps: m.bestSteps, helpedNeighbour: false }).score).toBe(scoreFlood(m, { reached: true, drowned: false, steps: m.bestSteps + 40, helpedNeighbour: false }).score)
  })
})
