import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { DECOYS, rng, scoreRecord, type RunRecord } from '../../src/core/game'
import { METER_IDS, ladder, meters, randomHousehold, shelterAdvice, slotsAfter, unlockedIds, type MeterInput } from '../../src/core/night'
import { generatePlan } from '../../src/core/plan'

const KIT = ['water', 'food', 'can_opener', 'mess_kit', 'flashlights', 'power_bank', 'batteries', 'radio', 'blankets', 'first_aid', 'plastic_tape']
const STEPS = ['secure_home', 'outdoor_items', 'safe_room', 'stay_inside', 'leave_early', 'documents']

const input = fc.record<MeterInput>({
  packed: fc.subarray(KIT),
  hours: fc.double({ min: -48, max: 120, noNaN: true }),
  category: fc.integer({ min: 0, max: 5 }),
  houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'),
  shelter: fc.constantFrom(null, 'stay', 'go'),
  stepsChosen: fc.subarray(STEPS),
  mythsPicked: fc.integer({ min: 0, max: 6 }),
  eventsOk: fc.integer({ min: 0, max: 3 }),
  eventsBad: fc.integer({ min: 0, max: 3 }),
})

describe('meters', () => {
  it('are whole numbers between 0 and 100', () => {
    fc.assert(
      fc.property(input, (i) => {
        const m = meters(i)
        return METER_IDS.every((k) => Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= 100)
      }),
    )
  })

  it('packing one more item never lowers any meter', () => {
    fc.assert(
      fc.property(input, fc.constantFrom(...KIT), (i, extra) => {
        const before = meters(i)
        const after = meters({ ...i, packed: [...new Set([...i.packed, extra])] })
        return METER_IDS.every((k) => after[k] >= before[k])
      }),
    )
  })

  it('a trap or a failed surprise never raises a meter', () => {
    fc.assert(
      fc.property(input, (i) => {
        const before = meters(i)
        const trap = meters({ ...i, mythsPicked: i.mythsPicked + 1 })
        const bad = meters({ ...i, eventsBad: i.eventsBad + 1 })
        return METER_IDS.every((k) => trap[k] <= before[k] && bad[k] <= before[k])
      }),
    )
  })

  it('power is full until the grid goes down, then only the packed backup counts', () => {
    const base: MeterInput = { packed: [], hours: 48, category: 3, houseType: 'concrete', shelter: null, stepsChosen: [], mythsPicked: 0, eventsOk: 0, eventsBad: 0 }
    expect(meters(base).power).toBe(100)
    expect(meters({ ...base, hours: 2 }).power).toBeLessThan(20)
    expect(meters({ ...base, hours: 2, packed: ['flashlights', 'power_bank', 'batteries', 'radio'] }).power).toBeGreaterThan(80)
  })
})

describe('shelter or evacuate', () => {
  it('follows the printed plan: wooden and low-lying homes leave early', () => {
    for (const houseType of ['concrete', 'wood', 'apartment', 'lowlying'] as const) {
      const plan = generatePlan({ ...randomHousehold(rng(1)), houseType })
      const leaves = plan.timeline.some((s) => s.id === 'leave_early')
      expect(shelterAdvice({ houseType })).toBe(leaves ? 'go' : 'stay')
    }
  })

  it('evacuating halves the bag (rounded up, at least 1); staying keeps it', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 40 }), (n) => slotsAfter(n, 'go') === Math.max(1, Math.ceil(n / 2)) && slotsAfter(n, 'stay') === n && slotsAfter(n, null) === n),
    )
  })

  it('a wrong answer costs exactly 10 points (before clamping); no answer costs nothing', () => {
    const r: RunRecord = { difficulty: 'normal', stormId: 'a', criticalTotal: 5, criticalPacked: 5, stepsShown: 9, stepsChosen: 9, mythsShown: 2, mythsPicked: [], eventsTotal: 2, eventsHandled: 2, decoysPacked: 0, finished: true }
    expect(scoreRecord(r).score).toBe(100)
    expect(scoreRecord({ ...r, shelterRight: true }).score).toBe(100)
    expect(scoreRecord({ ...r, shelterRight: false }).score).toBe(90)
  })
})

describe('storm ladder', () => {
  const storm = fc.record({ id: fc.string({ minLength: 1, maxLength: 6 }), peakKt: fc.integer({ min: 35, max: 190 }), year: fc.integer({ min: 1950, max: 2030 }) })
  const storms = fc.uniqueArray(storm, { selector: (s) => s.id, minLength: 1, maxLength: 8 })

  it('orders storms from weakest to strongest and keeps every storm', () => {
    fc.assert(
      fc.property(storms, (s) => {
        const l = ladder(s)
        return l.length === s.length && l.every((x, i) => i === 0 || l[i - 1].peakKt <= x.peakKt)
      }),
    )
  })

  it('the first rung is always open, and a rung opens only after the one below is survived', () => {
    fc.assert(
      fc.property(storms, fc.array(fc.string({ maxLength: 6 })), (s, done) => {
        const l = ladder(s)
        const open = unlockedIds(l, done)
        return open.has(l[0].id) && l.every((r, i) => i === 0 || open.has(r.id) === (done.includes(r.id) || done.includes(l[i - 1].id)))
      }),
    )
  })

  it('surviving every storm in order opens the whole ladder', () => {
    fc.assert(fc.property(storms, (s) => unlockedIds(ladder(s), s.map((x) => x.id)).size === s.length))
  })
})

describe('random household', () => {
  it('always gives a valid household that makes a plan', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const p = randomHousehold(rng(seed))
        const plan = generatePlan(p)
        return p.adults >= 1 && p.adults <= 4 && p.children <= 3 && p.babies <= 1 && p.olderAdults <= 2 && p.pets <= 2 && plan.people >= 1
      }),
    )
  })

  it('is repeatable for the same seed', () => {
    fc.assert(fc.property(fc.integer(), (seed) => JSON.stringify(randomHousehold(rng(seed))) === JSON.stringify(randomHousehold(rng(seed)))))
  })
})

describe('decoys', () => {
  it('include the tempting trade-offs, with no duplicates', () => {
    expect(DECOYS).toEqual(expect.arrayContaining(['laptop', 'frozen_food', 'candles', 'charcoal_grill']))
    expect(new Set(DECOYS).size).toBe(DECOYS.length)
  })
})
