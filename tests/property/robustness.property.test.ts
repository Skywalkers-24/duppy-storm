import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { FLOOD_SETTINGS, buildFloodMap, describeSquare, isFlooded, walkable } from '../../src/core/flood'
import { rng } from '../../src/core/game'
import { whisperCandidates } from '../../src/core/night'
import { DEFAULT_PROFILE, generatePlan } from '../../src/core/plan'
import { EMPTY_CARD } from '../../src/core/types'
import { DICTS } from '../../src/i18n'
import type { Persisted } from '../../src/ui/ctx'
import { sanitize } from '../../src/ui/persist'

const fallback: Persisted = {
  lang: 'en',
  calm: false,
  sound: true,
  placeId: 'kingston',
  custom: null,
  customName: null,
  stormId: 'x',
  profile: DEFAULT_PROFILE,
  ticked: [],
  hasPlan: false,
  card: EMPTY_CARD,
  difficulty: 'normal',
  best: {},
  badges: [],
  stormsDone: [],
}

describe('saved state (properties)', () => {
  // Found by the code-review agent: `{"profile": null}` in localStorage made generatePlan throw during render.
  it('any stored JSON gives a usable state: right shapes, a plan that builds, a known language', () => {
    const stored = fc.oneof(
      fc.jsonValue(),
      fc.record({ profile: fc.jsonValue(), best: fc.jsonValue(), ticked: fc.jsonValue(), card: fc.jsonValue(), lang: fc.jsonValue(), custom: fc.jsonValue() }, { requiredKeys: [] }),
    )
    fc.assert(
      fc.property(stored, (raw) => {
        const s = sanitize(raw, fallback)
        expect(s.lang in DICTS).toBe(true)
        expect(Array.isArray(s.ticked) && s.ticked.every((x) => typeof x === 'string')).toBe(true)
        expect(typeof s.card.meeting).toBe('string')
        expect(Object.values(s.best).every((v) => typeof v === 'number' && Number.isFinite(v))).toBe(true)
        expect(s.custom === null || (Number.isFinite(s.custom.lat) && Number.isFinite(s.custom.lon))).toBe(true)
        expect(() => generatePlan(s.profile)).not.toThrow()
      }),
    )
  })
  it('a valid saved state survives unchanged', () => {
    const saved = { ...fallback, lang: 'fr', sound: false, ticked: ['water'], best: { 'bag:easy': 80 }, custom: { lat: 18, lon: -76 } }
    expect(sanitize(JSON.parse(JSON.stringify(saved)), fallback)).toEqual(saved)
  })
})

describe('whispers (properties)', () => {
  const profile = fc.record({
    adults: fc.integer({ min: 0, max: 8 }),
    children: fc.integer({ min: 0, max: 6 }),
    babies: fc.integer({ min: 0, max: 3 }),
    olderAdults: fc.integer({ min: 0, max: 4 }),
    pets: fc.integer({ min: 0, max: 4 }),
    medicalNeeds: fc.boolean(),
    mobilityNeeds: fc.boolean(),
    hasVehicle: fc.boolean(),
  })
  // haunting-ui spec, Property 5: the duppy only whispers about must-haves that are still missing.
  it('whispers name only unpacked must-haves, and every unpacked must-have can be whispered', () => {
    fc.assert(
      fc.property(profile, fc.double({ min: 0, max: 1, noNaN: true }), (p, share) => {
        const plan = generatePlan({ ...DEFAULT_PROFILE, ...p })
        const packed = plan.kit.filter((_, i) => i < plan.kit.length * share).map((k) => k.id)
        const w = whisperCandidates(plan, packed)
        const mustMissing = plan.kit.filter((k) => k.priority === 'critical' && !packed.includes(k.id))
        return w.every((k) => k.priority === 'critical' && !packed.includes(k.id)) && w.length === mustMissing.length
      }),
    )
  })
})

describe('Flood Run square descriptions (properties)', () => {
  const run = fc.record({ d: fc.constantFrom(...(Object.keys(FLOOD_SETTINGS) as (keyof typeof FLOOD_SETTINGS)[])), seed: fc.integer({ min: 0, max: 2 ** 31 }), tick: fc.integer({ min: 0, max: 60 }) })
  it('a flooded square is never described as safe to walk on, and off-map is always the edge', () => {
    fc.assert(
      fc.property(run, ({ d, seed, tick }) => {
        const map = buildFloodMap(d, rng(seed))
        for (let y = -1; y <= map.size; y++)
          for (let x = -1; x <= map.size; x++) {
            const { word, cm } = describeSquare(map, x, y, tick)
            const inside = x >= 0 && y >= 0 && x < map.size && y < map.size
            if (!inside) {
              if (word !== 'edge') return false
              continue
            }
            const tile = map.tiles[y][x]
            const wet = tile !== 'shelter' && isFlooded(map, x, y, tick)
            if (wet && !['water', 'sea', 'blocked', 'house'].includes(word)) return false
            if (word === 'water' && !(typeof cm === 'number' && cm >= 0)) return false
            if (!wet && walkable(tile) && word === 'water') return false
          }
        return true
      }),
      { numRuns: 60 },
    )
  })
})
