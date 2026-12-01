import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rng, type Difficulty } from '../../src/core/game'
import {
  LOCK_HOURS,
  advance,
  boosts,
  closeLocked,
  emptyHouse,
  isLocked,
  lockHour,
  queueFactor,
  setupHouse,
  startTask,
  stopTask,
  type HouseSetup,
  type HouseState,
} from '../../src/core/house'
import { meters, type MeterInput } from '../../src/core/night'
import { DEFAULT_PROFILE, generatePlan } from '../../src/core/plan'
import { BEFORE_SHARE, pace } from '../../src/core/storm'
import type { HouseholdProfile } from '../../src/core/types'

const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: fc.integer({ min: 0, max: 6 }),
  children: fc.integer({ min: 0, max: 5 }),
  babies: fc.integer({ min: 0, max: 2 }),
  olderAdults: fc.integer({ min: 0, max: 3 }),
  pets: fc.integer({ min: 0, max: 3 }),
  medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(),
  houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'),
  hasVehicle: fc.boolean(),
})
const difficulty = fc.constantFrom<Difficulty>('easy', 'normal', 'hard')
const windowH = fc.integer({ min: 40, max: 90 })
const setupArb = fc.record({ p: profile, d: difficulty, w: windowH, seed: fc.integer({ min: 0, max: 2 ** 31 }) }).map(({ p, d, w, seed }) => ({
  setup: setupHouse(generatePlan(p), p, d, w, rng(seed)),
  w,
}))
/** A random script: at each step, start or stop some task, then let the clock run. */
const script = fc.array(fc.record({ act: fc.constantFrom('start', 'stop', 'wait'), pick: fc.nat(), dt: fc.double({ min: 0, max: 9, noNaN: true }) }), { maxLength: 40 })

function play(setup: HouseSetup, w: number, steps: { act: string; pick: number; dt: number }[], check: (s: HouseState, h: number) => void) {
  let s = emptyHouse()
  let h = w
  for (const st of steps) {
    const t = setup.tasks[st.pick % setup.tasks.length]
    if (st.act === 'start') s = startTask(setup, s, t.id, h).state
    if (st.act === 'stop') s = stopTask(s, t.id)
    const next = h - st.dt
    s = closeLocked(setup, advance(setup, s, h, next).state, next)
    h = next
    check(s, h)
  }
  return { s, h }
}

describe('Hold the House (properties)', () => {
  it('a worker never works on two tasks at once, and a task never has two workers', () => {
    fc.assert(
      fc.property(setupArb, script, ({ setup, w }, steps) => {
        play(setup, w, steps, (s) => {
          expect(new Set(s.jobs.map((j) => j.worker)).size).toBe(s.jobs.length)
          expect(new Set(s.jobs.map((j) => j.task)).size).toBe(s.jobs.length)
          expect(s.jobs.every((j) => !s.done.includes(j.task) && !s.failed.includes(j.task))).toBe(true)
        })
      }),
    )
  })

  it('locks hold: a task is never done unless it could finish before its lock, and nothing runs past its lock', () => {
    fc.assert(
      fc.property(setupArb, script, ({ setup, w }, steps) => {
        play(setup, w, steps, (s, h) => {
          for (const j of s.jobs) expect(isLocked(setup.tasks.find((t) => t.id === j.task)!, h)).toBe(false)
          for (const id of s.done) expect(s.progress[id]).toBe(1)
        })
      }),
    )
    // A long shop task started one hour before the shops close always fails.
    const setup = setupHouse(generatePlan(DEFAULT_PROFILE), DEFAULT_PROFILE, 'hard', 80, rng(1))
    const shop = setup.tasks.find((t) => t.id === 'shop_food')!
    const s0 = startTask(setup, emptyHouse(), shop.id, LOCK_HOURS.shop + 1).state
    const r = advance(setup, s0, LOCK_HOURS.shop + 1, 0)
    expect(r.failed).toContain(shop.id)
    expect(r.state.done).not.toContain(shop.id)
  })

  it('advance does not depend on how the time is cut into steps', () => {
    fc.assert(
      fc.property(setupArb, fc.array(fc.nat(), { maxLength: 4 }), fc.double({ min: 0, max: 1, noNaN: true }), ({ setup, w }, picks, cut) => {
        let s = emptyHouse()
        for (const k of picks) s = startTask(setup, s, setup.tasks[k % setup.tasks.length].id, w).state
        const end = w - 30
        const mid = w - 30 * cut
        const one = advance(setup, s, w, end).state
        const two = advance(setup, advance(setup, s, w, mid).state, mid, end).state
        expect([...two.done].sort()).toEqual([...one.done].sort())
        expect([...two.failed].sort()).toEqual([...one.failed].sort())
        for (const [id, p] of Object.entries(one.progress)) expect(two.progress[id]).toBeCloseTo(p, 6)
      }),
    )
  })

  it('progress stays in 0..1 and never goes down', () => {
    fc.assert(
      fc.property(setupArb, script, ({ setup, w }, steps) => {
        let before: Record<string, number> = {}
        play(setup, w, steps, (s) => {
          for (const [id, p] of Object.entries(s.progress)) {
            expect(p).toBeGreaterThanOrEqual(0)
            expect(p).toBeLessThanOrEqual(1)
            expect(p).toBeGreaterThanOrEqual((before[id] ?? 0) - 1e-9)
          }
          before = { ...s.progress }
        })
      }),
    )
  })

  it('starting a shop trip earlier never takes longer', () => {
    fc.assert(
      fc.property(fc.double({ min: -50, max: 120, noNaN: true }), fc.double({ min: 0, max: 50, noNaN: true }), (h, earlier) => {
        const a = queueFactor({ lock: 'shop' }, h)
        const b = queueFactor({ lock: 'shop' }, h + earlier)
        return a >= 1 && b >= 1 && b <= a
      }),
    )
  })

  // The key balance rule: on Easy, any household with any storm can get every must-have,
  // by doing must-have tasks in the order their doors close. This property failed on its first run:
  // one child and a baby (no adults) with a 40 h storm could not finish, because work had a floor
  // that did not shrink for a one-child team. Its second failure: a grandparent, a child and a baby,
  // because only the grandparent may shop and work was scaled by the whole team. Work now scales with
  // the people allowed to do each job. Both counterexamples are kept as plain tests below.
  it('on Easy every must-have task can be finished, for every household and storm window', () => {
    fc.assert(
      fc.property(profile, windowH, fc.integer({ min: 0, max: 2 ** 31 }), (p, w, seed) => {
        const setup = setupHouse(generatePlan(p), p, 'easy', w, rng(seed))
        const crit = setup.tasks.filter((t) => t.critical).sort((a, b) => lockHour(b) - lockHour(a))
        let s = emptyHouse()
        for (let h = w; h > -1; h -= 0.25) {
          for (const t of crit) s = startTask(setup, s, t.id, h).state
          s = advance(setup, s, h, h - 0.25).state
        }
        return crit.every((t) => s.done.includes(t.id))
      }),
      { numRuns: 150 },
    )
  })

  it('the same seed, household, difficulty and storm give the same house', () => {
    fc.assert(
      fc.property(profile, difficulty, windowH, fc.integer({ min: 0, max: 2 ** 31 }), (p, d, w, seed) => {
        const plan = generatePlan(p)
        expect(setupHouse(plan, p, d, w, rng(seed))).toEqual(setupHouse(plan, p, d, w, rng(seed)))
      }),
    )
  })

  it('finished house tasks never lower a meter', () => {
    const input: fc.Arbitrary<MeterInput> = fc.record({
      packed: fc.subarray(['water', 'food', 'flashlights', 'power_bank', 'radio', 'batteries']),
      hours: fc.double({ min: -30, max: 90, noNaN: true }),
      category: fc.integer({ min: 0, max: 5 }),
      houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'),
      shelter: fc.constantFrom(null, 'stay', 'go'),
      stepsChosen: fc.constant([]),
      mythsPicked: fc.nat({ max: 3 }),
      eventsOk: fc.nat({ max: 3 }),
      eventsBad: fc.nat({ max: 3 }),
    })
    fc.assert(
      fc.property(setupArb, input, fc.subarray(['shutters', 'outdoor', 'drains', 'safe_room', 'documents', 'neighbour', 'fuel']), ({ setup }, i, done) => {
        const extra = boosts(setup, { ...emptyHouse(), done })
        const a = meters(i)
        const b = meters({ ...i, extra })
        return (Object.keys(a) as (keyof typeof a)[]).every((k) => b[k] >= a[k])
      }),
    )
  })

  it('pacing reaches closest approach at 75% of the run, starts at 0, ends at 1 and never goes back', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 400 }), fc.integer({ min: 1, max: 400 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (before, after, a, b) => {
        const r = { startMs: 0, closestMs: before * 3.6e6, endMs: (before + after) * 3.6e6 }
        const c = r.closestMs / r.endMs
        expect(pace(r, 0)).toBe(0)
        expect(pace(r, 1)).toBeCloseTo(1, 9)
        expect(pace(r, BEFORE_SHARE)).toBeCloseTo(c, 9)
        expect(pace(r, Math.max(a, b))).toBeGreaterThanOrEqual(pace(r, Math.min(a, b)) - 1e-12)
      }),
    )
  })
})

describe('Hold the House (kept counterexamples)', () => {
  it('one child and a baby, no adults, 40 h storm, Easy: every must-have can be finished', () => {
    const p: HouseholdProfile = { adults: 0, children: 1, babies: 1, olderAdults: 0, pets: 0, medicalNeeds: false, mobilityNeeds: false, houseType: 'concrete', hasVehicle: false }
    const setup = setupHouse(generatePlan(p), p, 'easy', 40, rng(0))
    const crit = setup.tasks.filter((t) => t.critical).sort((a, b) => lockHour(b) - lockHour(a))
    let s = emptyHouse()
    for (let h = 40; h > -1; h -= 0.25) {
      for (const t of crit) s = startTask(setup, s, t.id, h).state
      s = advance(setup, s, h, h - 0.25).state
    }
    expect(crit.filter((t) => !s.done.includes(t.id)).map((t) => t.id)).toEqual([])
  })
})

describe('Hold the House (kept counterexample 2)', () => {
  it('a grandparent, a child and a baby, 40 h storm, Easy: every must-have can be finished', () => {
    const p: HouseholdProfile = { adults: 0, children: 1, babies: 1, olderAdults: 1, pets: 0, medicalNeeds: false, mobilityNeeds: false, houseType: 'concrete', hasVehicle: false }
    const setup = setupHouse(generatePlan(p), p, 'easy', 40, rng(0))
    const crit = setup.tasks.filter((t) => t.critical).sort((a, b) => lockHour(b) - lockHour(a))
    let s = emptyHouse()
    for (let h = 40; h > -1; h -= 0.25) {
      for (const t of crit) s = startTask(setup, s, t.id, h).state
      s = advance(setup, s, h, h - 0.25).state
    }
    expect(crit.filter((t) => !s.done.includes(t.id)).map((t) => t.id)).toEqual([])
  })
})
