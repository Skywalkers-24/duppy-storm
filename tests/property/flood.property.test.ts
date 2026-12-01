import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { FLOOD_SETTINGS, buildFloodMap, isFlooded, safeSteps, scoreFlood, walkable } from '../../src/core/flood'
import { rng } from '../../src/core/game'
const seed = fc.integer({ min: 0, max: 2 ** 31 - 1 })
const diff = fc.constantFrom('easy', 'normal', 'hard') as fc.Arbitrary<'easy' | 'normal' | 'hard'>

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
