import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  COLS,
  COUNTERS,
  DEFENSE_SETTINGS,
  GHOST_KINDS,
  ROWS,
  collect,
  emptyDefense,
  incoming,
  kindsFor,
  lanternsOut,
  onYard,
  place,
  setupDefense,
  step,
  tally,
  wardAt,
  type DefenseSetup,
  type DefenseState,
} from '../../src/core/defense'
import { DECOYS, rng, type Difficulty } from '../../src/core/game'
import { GRAB_SETTINGS, MAX_ON_SCREEN, emptyGrab, grab, scoreGrab, setupGrab, visibleAt } from '../../src/core/grab'
import { generatePlan } from '../../src/core/plan'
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
const seed = fc.integer({ min: 0, max: 2 ** 31 })
const defenseArb = fc.record({ p: profile, d: difficulty, s: seed, gentle: fc.boolean() }).map(({ p, d, s, gentle }) => ({ plan: generatePlan(p), setup: setupDefense(generatePlan(p), d, rng(s), gentle), d }))

/** A sensible player: collects every lantern, and answers each ghost in its row as far out as it can. */
function botRun(setup: DefenseSetup, slice = 0.004): DefenseState {
  let st = emptyDefense(setup)
  for (let p = 0; p <= 1.3; p += slice) {
    for (const l of lanternsOut(setup, st, p)) st = collect(setup, st, l.id, p)
    for (const g of [...incoming(setup, st, p), ...onYard(setup, st)]) {
      const item = COUNTERS[g.kind]
      const x = st.x[g.id] ?? COLS
      const covered = st.wards.some((w) => w.row === g.row && w.item === item && w.col + 0.5 < x)
      if (covered) continue
      for (let c = Math.min(COLS - 1, Math.floor(x - 0.6)); c >= 0; c--) {
        const r = place(setup, st, item, g.row, c, p)
        if (r.result === 'placed') {
          st = r.state
          break
        }
        if (r.result !== 'occupied') break
      }
    }
    st = step(setup, st, p).state
  }
  return st
}

describe('Duppy Defense (properties)', () => {
  it('every ghost kind has exactly one counter, and it is a real kit item, never a decoy', () => {
    const counters = GHOST_KINDS.map((k) => COUNTERS[k])
    expect(new Set(counters).size).toBe(GHOST_KINDS.length)
    for (const c of counters) expect((DECOYS as readonly string[]).includes(c)).toBe(false)
  })

  it('the packet bar holds the counter of every ghost, and every must-have gets a ghost', () => {
    fc.assert(
      fc.property(defenseArb, ({ plan, setup, d }) => {
        expect(setup.ghosts.length).toBeGreaterThanOrEqual(DEFENSE_SETTINGS[d].ghosts)
        for (const g of setup.ghosts) {
          expect(kindsFor(plan)).toContain(g.kind)
          expect(setup.tray).toContain(COUNTERS[g.kind])
          expect(g.row >= 0 && g.row < ROWS).toBe(true)
        }
        for (const k of plan.kit.filter((x) => x.priority === 'critical'))
          if ((Object.values(COUNTERS) as string[]).includes(k.id)) expect(setup.ghosts.some((g) => COUNTERS[g.kind] === k.id)).toBe(true)
        const ats = setup.ghosts.map((g) => g.at)
        expect([...ats].sort((a, b) => a - b)).toEqual(ats)
      }),
    )
  })

  it('points never go negative, two wards never share a tile, and every ghost ends exactly once', () => {
    fc.assert(
      fc.property(defenseArb, fc.array(fc.record({ k: fc.nat(), r: fc.nat(ROWS - 1), c: fc.nat(COLS - 1), dp: fc.double({ min: 0, max: 0.05, noNaN: true }) }), { maxLength: 50 }), ({ setup }, moves) => {
        let st = emptyDefense(setup)
        let p = 0
        for (const m of moves) {
          p += m.dp
          st = place(setup, st, setup.tray[m.k % setup.tray.length], m.r, m.c, p).state
          st = step(setup, st, p).state
          expect(st.prep).toBeGreaterThanOrEqual(0)
          expect(new Set(st.wards.map((w) => `${w.row},${w.col}`)).size).toBe(st.wards.length)
        }
        st = step(setup, st, 2).state
        const t = tally(setup, st)
        expect(t.banished + t.through).toBe(t.total)
      }),
    )
  })

  it('only the matching ward stops a ghost; any other ward is knocked over and the ghost walks on', () => {
    fc.assert(
      fc.property(defenseArb, fc.nat(), ({ setup }, pick) => {
        const g = setup.ghosts[0]
        const item = setup.tray[pick % setup.tray.length]
        let st = { ...emptyDefense(setup), prep: 1000 }
        st = place(setup, st, item, g.row, 2, 0).state
        st = step(setup, st, g.at + g.travel * 0.9).state
        if (item === COUNTERS[g.kind]) expect(st.outcome[g.id]).toBe('banished')
        else {
          expect(st.outcome[g.id]).not.toBe('banished')
          expect(wardAt(st, g.row, 2)).toBeUndefined()
        }
      }),
    )
  })

  it('a paused storm changes nothing', () => {
    fc.assert(
      fc.property(defenseArb, fc.double({ min: 0, max: 1, noNaN: true }), ({ setup }, p) => {
        const a = step(setup, emptyDefense(setup), p).state
        expect(step(setup, a, p).state).toBe(a)
      }),
    )
  })

  // Balance: on Easy a sensible player always has the points to stop every ghost.
  it('on Easy a sensible player stops every ghost, for every household', () => {
    fc.assert(
      fc.property(profile, seed, fc.boolean(), (p, s, gentle) => {
        const setup = setupDefense(generatePlan(p), 'easy', rng(s), gentle)
        return tally(setup, botRun(setup)).through === 0
      }),
      { numRuns: 60 },
    )
  })
})

describe('Grab & Go (properties)', () => {
  const grabArb = fc.record({ p: profile, d: difficulty, s: seed, gentle: fc.boolean() }).map(({ p, d, s, gentle }) => ({ setup: setupGrab(generatePlan(p), d, rng(s), gentle), d }))

  it('every must-have floats past at least once, inside the time, and the bag can hold all of them', () => {
    fc.assert(
      fc.property(grabArb, ({ setup }) => {
        for (const id of setup.critical) expect(setup.floaters.some((f) => f.item === id)).toBe(true)
        expect(setup.floaters.every((f) => f.at >= 0 && f.at < setup.seconds)).toBe(true)
        expect(setup.slots).toBeGreaterThanOrEqual(setup.critical.length)
      }),
    )
  })

  it('never more than a handful of things float at once', () => {
    fc.assert(
      fc.property(grabArb, ({ setup }) => {
        for (let t = 0; t < setup.seconds; t += 0.1) expect(visibleAt(setup, [], t).length).toBeLessThanOrEqual(MAX_ON_SCREEN + 1)
      }),
    )
  })

  it('the bag never holds more than its slots or the same item twice, and the score stays in 0..100', () => {
    fc.assert(
      fc.property(grabArb, fc.array(fc.record({ k: fc.nat(), t: fc.double({ min: 0, max: 45, noNaN: true }) }), { maxLength: 80 }), ({ setup }, taps) => {
        let st = emptyGrab()
        for (const tap of taps) st = grab(setup, st, setup.floaters[tap.k % setup.floaters.length].key, tap.t).state
        expect(st.bag.length).toBeLessThanOrEqual(setup.slots)
        expect(new Set(st.bag).size).toBe(st.bag.length)
        const sc = scoreGrab(setup, st)
        expect(sc.score).toBeGreaterThanOrEqual(0)
        expect(sc.score).toBeLessThanOrEqual(100)
      }),
    )
  })

  it('grabbing every must-have and nothing else is always a full must-have score', () => {
    fc.assert(
      fc.property(grabArb, ({ setup }) => {
        let st = emptyGrab()
        for (const f of setup.floaters) if (f.kind === 'critical') st = grab(setup, st, f.key, f.at + 0.1).state
        const sc = scoreGrab(setup, st)
        return sc.criticalGot === sc.criticalTotal && sc.missing.length === 0 && sc.decoys.length === 0
      }),
    )
  })

  it('the same seed gives the same night, and harder means less time per item', () => {
    fc.assert(fc.property(profile, difficulty, seed, (p, d, s) => {
      expect(setupGrab(generatePlan(p), d, rng(s))).toEqual(setupGrab(generatePlan(p), d, rng(s)))
    }))
    expect(GRAB_SETTINGS.easy.life).toBeGreaterThan(GRAB_SETTINGS.normal.life)
    expect(GRAB_SETTINGS.normal.life).toBeGreaterThan(GRAB_SETTINGS.hard.life)
  })
})

describe('pacing (property)', () => {
  it('reaches closest approach at 75% of the run, starts at 0, ends at 1 and never goes back', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 400 }), fc.integer({ min: 1, max: 400 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (before, after, a, b) => {
        const r = { startMs: 0, closestMs: before * 3.6e6, endMs: (before + after) * 3.6e6 }
        expect(pace(r, 0)).toBe(0)
        expect(pace(r, 1)).toBeCloseTo(1, 9)
        expect(pace(r, BEFORE_SHARE)).toBeCloseTo(r.closestMs / r.endMs, 9)
        expect(pace(r, Math.max(a, b))).toBeGreaterThanOrEqual(pace(r, Math.min(a, b)) - 1e-12)
      }),
    )
  })
})
