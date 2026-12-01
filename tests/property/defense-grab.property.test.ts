import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  COUNTERS,
  DEFENSE_SETTINGS,
  FIRST_AT,
  GHOST_KINDS,
  LANES,
  activeGhosts,
  emptyDefense,
  frontGhost,
  ghostPos,
  kindsFor,
  settle,
  setupDefense,
  strike,
  tally,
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

/** A perfect defender with a reaction time: every `react` of run progress, it answers the front ghost in each lane. */
function perfectRun(setup: DefenseSetup, react: number): DefenseState {
  let st = emptyDefense()
  for (let p = 0; p <= 1.2; p += react) {
    for (const lane of LANES) {
      const g = frontGhost(setup, st, lane, p)
      if (g) st = strike(setup, st, lane, COUNTERS[g.kind], p).state
    }
    st = settle(setup, st, p).state
  }
  return st
}

describe('Duppy Defense (properties)', () => {
  it('every ghost kind has exactly one counter, and it is a real kit item, never a decoy', () => {
    const counters = GHOST_KINDS.map((k) => COUNTERS[k])
    expect(new Set(counters).size).toBe(GHOST_KINDS.length)
    for (const c of counters) expect((DECOYS as readonly string[]).includes(c)).toBe(false)
  })

  it('the tray always holds the counter for every ghost in the run, and only ghosts this household can answer appear', () => {
    fc.assert(
      fc.property(defenseArb, ({ plan, setup, d }) => {
        const kinds = kindsFor(plan)
        expect(setup.ghosts.length).toBeGreaterThanOrEqual(DEFENSE_SETTINGS[d].ghosts)
        // Every must-have the household needs gets its ghost.
        for (const k of plan.kit.filter((x) => x.priority === 'critical')) if (Object.values(COUNTERS).includes(k.id as never)) expect(setup.ghosts.some((g) => COUNTERS[g.kind] === k.id)).toBe(true)
        for (const g of setup.ghosts) {
          expect(kinds).toContain(g.kind)
          expect(setup.tray).toContain(COUNTERS[g.kind])
        }
      }),
    )
  })

  it('ghosts arrive in order, inside the run, and a lane never gets a second ghost before the first is halfway', () => {
    fc.assert(
      fc.property(defenseArb, ({ setup }) => {
        const ats = setup.ghosts.map((g) => g.at)
        expect([...ats].sort((a, b) => a - b)).toEqual(ats)
        expect(ats.every((a) => a >= FIRST_AT && a < 1)).toBe(true)
        for (const lane of LANES) {
          const inLane = setup.ghosts.filter((g) => g.lane === lane)
          for (let i = 1; i < inLane.length; i++) expect(inLane[i].at - inLane[i - 1].at).toBeGreaterThanOrEqual(inLane[i].travel / 2 - 1e-9)
        }
      }),
    )
  })

  it('only the matching item banishes a ghost; a wrong item or a decoy never does', () => {
    fc.assert(
      fc.property(defenseArb, fc.nat(), fc.nat(), ({ setup }, gi, ii) => {
        const g = setup.ghosts[gi % setup.ghosts.length]
        const p = g.at + g.travel * 0.5
        const item = setup.tray[ii % setup.tray.length]
        const front = frontGhost(setup, emptyDefense(), g.lane, p)!
        const r = strike(setup, emptyDefense(), g.lane, item, p)
        expect(r.result === 'banished').toBe(item === COUNTERS[front.kind])
        if (r.result !== 'banished') expect(Object.keys(r.state.outcome)).toHaveLength(0)
      }),
    )
  })

  it('every ghost ends exactly once: banished or through, never both, and resolved ghosts leave the lane', () => {
    fc.assert(
      fc.property(defenseArb, fc.array(fc.record({ lane: fc.constantFrom(...LANES), pick: fc.nat(), dp: fc.double({ min: 0, max: 0.05, noNaN: true }) }), { maxLength: 60 }), ({ setup }, moves) => {
        let st = emptyDefense()
        let p = 0
        for (const m of moves) {
          p += m.dp
          st = strike(setup, st, m.lane, setup.tray[m.pick % setup.tray.length], p).state
          st = settle(setup, st, p).state
          for (const g of activeGhosts(setup, st, p)) expect(st.outcome[g.id]).toBeUndefined()
        }
        st = settle(setup, st, 2).state
        const t = tally(setup, st)
        expect(t.banished + t.through).toBe(t.total)
      }),
    )
  })

  it('a ghost only moves toward the house as the storm moves on', () => {
    fc.assert(fc.property(defenseArb, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), ({ setup }, a, b) => setup.ghosts.every((g) => ghostPos(g, Math.max(a, b)) >= ghostPos(g, Math.min(a, b)))))
  })

  // Balance: on Easy, a player who needs a quarter of a ghost's lane time to react still stops every ghost.
  it('on Easy every ghost can be stopped with a slow reaction, for every household', () => {
    fc.assert(
      fc.property(profile, seed, fc.boolean(), (p, s, gentle) => {
        const setup = setupDefense(generatePlan(p), 'easy', rng(s), gentle)
        const st = perfectRun(setup, setup.ghosts[0].travel / 4)
        return tally(setup, st).through === 0
      }),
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
