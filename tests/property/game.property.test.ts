import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  AFTER_STEPS,
  BADGES,
  DECOYS,
  DIFFICULTIES,
  MYTHS,
  cardOptions,
  decisionCards,
  dueCard,
  earnedBadges,
  nextCardHour,
  phaseOf,
  pickEvents,
  rng,
  scoreRecord,
  scoreRun,
  shuffle,
  type RunRecord,
} from '../../src/core/game'
import { generatePlan } from '../../src/core/plan'
import type { HouseholdProfile } from '../../src/core/types'

const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: fc.integer({ min: 0, max: 8 }), children: fc.integer({ min: 0, max: 8 }), babies: fc.integer({ min: 0, max: 3 }),
  olderAdults: fc.integer({ min: 0, max: 3 }), pets: fc.integer({ min: 0, max: 4 }), medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(), houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'), hasVehicle: fc.boolean(),
})
const seed = fc.integer({ min: 0, max: 2 ** 31 - 1 })
const diff = fc.constantFrom('easy', 'normal', 'hard') as fc.Arbitrary<'easy' | 'normal' | 'hard'>

describe('random numbers (properties)', () => {
  it('are deterministic per seed and stay in [0, 1)', () => {
    fc.assert(fc.property(seed, (s) => {
      const a = rng(s), b = rng(s)
      for (let i = 0; i < 20; i++) { const x = a(); if (x !== b() || x < 0 || x >= 1) return false }
      return true
    }))
  })
  it('shuffle keeps every item exactly once', () => {
    fc.assert(fc.property(fc.array(fc.integer()), seed, (xs, s) => JSON.stringify(shuffle(xs, rng(s)).sort()) === JSON.stringify([...xs].sort())))
  })
})

describe('decision cards (properties)', () => {
  it('cover every plan step (and the after-storm steps) exactly once, earliest first', () => {
    fc.assert(fc.property(profile, fc.boolean(), (p, after) => {
      const { timeline } = generatePlan(p)
      const cards = decisionCards(timeline, after)
      const ids = cards.flatMap((c) => c.steps.map((s) => s.id))
      const expected = timeline.length + (after ? AFTER_STEPS.length : 0)
      const hours = cards.map((c) => c.hoursBefore)
      return ids.length === expected && new Set(ids).size === ids.length && hours.every((h, i) => i === 0 || hours[i - 1] > h)
    }))
  })
  it('never shows a card before its hour, and never an answered card', () => {
    fc.assert(fc.property(profile, fc.double({ min: -50, max: 200, noNaN: true }), fc.array(fc.constantFrom(72, 60, 48, 36, 24, 12, 6, -3)), (p, h, answered) => {
      const c = dueCard(decisionCards(generatePlan(p).timeline, true), h, answered)
      return c === undefined || (h <= c.hoursBefore && !answered.includes(c.hoursBefore))
    }))
  })
  it('playing through asks each card exactly once', () => {
    fc.assert(fc.property(profile, (p) => {
      const cards = decisionCards(generatePlan(p).timeline, true)
      const answered: number[] = []
      for (let h = 100; h >= -10; h -= 0.5) {
        let c = dueCard(cards, h, answered)
        while (c) { answered.push(c.hoursBefore); c = dueCard(cards, h, answered) }
      }
      return answered.length === cards.length && nextCardHour(cards, answered) === null
    }))
  })
  it('card options hold every real step once plus the right number of same-phase myths', () => {
    fc.assert(fc.property(profile, diff, seed, (p, d, s) => {
      const rand = rng(s)
      for (const card of decisionCards(generatePlan(p).timeline, true)) {
        const opts = cardOptions(card, DIFFICULTIES[d].mythsPerCard, rand)
        const steps = opts.filter((o) => o.kind === 'step').map((o) => o.id).sort()
        const myths = opts.filter((o) => o.kind === 'myth')
        const pool = MYTHS.filter((m) => m.phase === phaseOf(card.hoursBefore))
        if (JSON.stringify(steps) !== JSON.stringify(card.steps.map((x) => x.id).sort())) return false
        if (myths.length !== Math.min(DIFFICULTIES[d].mythsPerCard, pool.length)) return false
        if (!myths.every((m) => pool.some((x) => x.id === m.id))) return false
        if (new Set(opts.map((o) => o.id)).size !== opts.length) return false
      }
      return true
    }))
  })
  it('every myth names an official source', () => {
    for (const m of MYTHS) expect(m.source, m.id).toMatch(/ready\.gov|noaa\.gov|cpsc\.gov/)
  })
})

describe('surprise events (properties)', () => {
  it('are distinct, at distinct hours in order, and always solvable with an item in the plan', () => {
    fc.assert(fc.property(profile, fc.integer({ min: 0, max: 6 }), seed, (p, n, s) => {
      const plan = generatePlan(p)
      const ev = pickEvents(plan, n, rng(s))
      const ids = new Set(plan.kit.map((k) => k.id))
      return ev.length <= n && new Set(ev.map((e) => e.id)).size === ev.length && new Set(ev.map((e) => e.atHours)).size === ev.length &&
        ev.every((e, i) => ids.has(e.needs) && (i === 0 || ev[i - 1].atHours > e.atHours))
    }))
  })
  it('the same seed gives the same events', () => {
    fc.assert(fc.property(profile, seed, (p, s) => JSON.stringify(pickEvents(generatePlan(p), 3, rng(s))) === JSON.stringify(pickEvents(generatePlan(p), 3, rng(s)))))
  })
})

const record: fc.Arbitrary<RunRecord> = fc.record({
  difficulty: diff, stormId: fc.constantFrom('a', 'b', 'c'),
  criticalTotal: fc.integer({ min: 0, max: 10 }), criticalPacked: fc.integer({ min: 0, max: 10 }),
  stepsShown: fc.integer({ min: 0, max: 15 }), stepsChosen: fc.integer({ min: 0, max: 15 }),
  mythsShown: fc.integer({ min: 0, max: 10 }), mythsPicked: fc.array(fc.constantFrom(...MYTHS.map((m) => m.id)), { maxLength: 10 }),
  eventsTotal: fc.integer({ min: 0, max: 3 }), eventsHandled: fc.integer({ min: 0, max: 3 }),
  decoysPacked: fc.integer({ min: 0, max: DECOYS.length }), finished: fc.boolean(),
})

describe('score (properties)', () => {
  it('is an integer in 0..100 whose grade matches the thresholds', () => {
    fc.assert(fc.property(record, (r) => {
      const { score, grade } = scoreRecord(r)
      return Number.isInteger(score) && score >= 0 && score <= 100 && grade === (score >= 80 ? 'ready' : score >= 50 ? 'shaken' : 'caught')
    }))
  })
  it('never drops when you pack more, choose more steps or handle more events; never rises with decoys or myths', () => {
    fc.assert(fc.property(record, (r) => {
      const s = scoreRecord(r).score
      return scoreRecord({ ...r, criticalPacked: r.criticalPacked + 1 }).score >= s &&
        scoreRecord({ ...r, stepsChosen: r.stepsChosen + 1 }).score >= s &&
        scoreRecord({ ...r, eventsHandled: r.eventsHandled + 1 }).score >= s &&
        scoreRecord({ ...r, decoysPacked: r.decoysPacked + 1 }).score <= s &&
        scoreRecord({ ...r, mythsPicked: [...r.mythsPicked, 'attic'] }).score <= s
    }))
  })
  it('a perfect run scores 100 and an empty run is caught out', () => {
    const perfect: RunRecord = { difficulty: 'hard', stormId: 'a', criticalTotal: 5, criticalPacked: 5, stepsShown: 9, stepsChosen: 9, mythsShown: 6, mythsPicked: [], eventsTotal: 3, eventsHandled: 3, decoysPacked: 0, finished: true }
    expect(scoreRecord(perfect).score).toBe(100)
    expect(scoreRecord({ ...perfect, criticalPacked: 0, stepsChosen: 0, mythsPicked: ['a', 'b', 'c', 'd', 'e', 'f'], eventsHandled: 0, decoysPacked: 6 }).grade).toBe('caught')
    expect(scoreRun({ criticalTotal: 5, criticalPacked: 5, stepsTotal: 9, stepsDone: 9 }).score).toBe(100)
  })
})

describe('badges (properties)', () => {
  it('only known badges, none for unfinished runs, first_night for every finished run, no duplicates', () => {
    fc.assert(fc.property(record, fc.array(fc.constantFrom('a', 'b', 'c')), (r, before) => {
      const b = earnedBadges(r, before, ['a', 'b', 'c'])
      if (!r.finished) return b.length === 0
      return b.includes('first_night') && b.every((x) => (BADGES as readonly string[]).includes(x)) && new Set(b).size === b.length
    }))
  })
  it('duppy_hard needs hard mode and a ready grade; five_storms needs every storm', () => {
    fc.assert(fc.property(record, (r) => {
      const b = earnedBadges({ ...r, finished: true }, [], ['a', 'b', 'c'])
      const okHard = !b.includes('duppy_hard') || (r.difficulty === 'hard' && scoreRecord(r).grade === 'ready')
      return okHard && !b.includes('five_storms')
    }))
    expect(earnedBadges({ difficulty: 'easy', stormId: 'c', criticalTotal: 1, criticalPacked: 1, stepsShown: 1, stepsChosen: 1, mythsShown: 0, mythsPicked: [], eventsTotal: 0, eventsHandled: 0, decoysPacked: 0, finished: true }, ['a', 'b'], ['a', 'b', 'c'])).toContain('five_storms')
  })
})
