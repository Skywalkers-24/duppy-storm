import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { decisionCards, dueCard, nextCardHour, scoreRun } from '../../src/core/game'
import { generatePlan } from '../../src/core/plan'
import type { HouseholdProfile } from '../../src/core/types'

const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: fc.integer({ min: 0, max: 8 }), children: fc.integer({ min: 0, max: 8 }), babies: fc.integer({ min: 0, max: 3 }),
  olderAdults: fc.integer({ min: 0, max: 3 }), pets: fc.integer({ min: 0, max: 4 }), medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(), houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'), hasVehicle: fc.boolean(),
})

describe('decision cards (properties)', () => {
  it('cover every plan step exactly once, in order from earliest to latest', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const { timeline } = generatePlan(p)
        const cards = decisionCards(timeline)
        const ids = cards.flatMap((c) => c.steps.map((s) => s.id))
        const hours = cards.map((c) => c.hoursBefore)
        return ids.length === timeline.length && new Set(ids).size === ids.length && hours.every((h, i) => i === 0 || hours[i - 1] > h)
      }),
    )
  })
  it('never shows a card before its hour, and never shows an answered card', () => {
    fc.assert(
      fc.property(profile, fc.double({ min: -50, max: 200, noNaN: true }), fc.array(fc.constantFrom(72, 60, 48, 36, 24, 12, 6)), (p, h, answered) => {
        const c = dueCard(decisionCards(generatePlan(p).timeline), h, answered)
        return c === undefined || (h <= c.hoursBefore && !answered.includes(c.hoursBefore))
      }),
    )
  })
  it('playing through and answering every card asks each card exactly once', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const cards = decisionCards(generatePlan(p).timeline)
        const answered: number[] = []
        for (let h = 100; h >= -10; h -= 0.5) {
          let c = dueCard(cards, h, answered)
          while (c) {
            answered.push(c.hoursBefore)
            c = dueCard(cards, h, answered)
          }
        }
        return answered.length === cards.length && new Set(answered).size === answered.length && nextCardHour(cards, answered) === null
      }),
    )
  })
})

describe('storm score (properties)', () => {
  const run = fc.record({ criticalTotal: fc.integer({ min: 0, max: 20 }), criticalPacked: fc.integer({ min: -5, max: 25 }), stepsTotal: fc.integer({ min: 0, max: 20 }), stepsDone: fc.integer({ min: -5, max: 25 }) })
  it('stays within 0..100 and matches its grade', () => {
    fc.assert(
      fc.property(run, (r) => {
        const { score, grade } = scoreRun(r)
        return Number.isInteger(score) && score >= 0 && score <= 100 && grade === (score >= 80 ? 'ready' : score >= 50 ? 'shaken' : 'caught')
      }),
    )
  })
  it('never drops when you pack more or do more steps on time', () => {
    fc.assert(
      fc.property(run, (r) => {
        const base = scoreRun(r).score
        return scoreRun({ ...r, criticalPacked: r.criticalPacked + 1 }).score >= base && scoreRun({ ...r, stepsDone: r.stepsDone + 1 }).score >= base
      }),
    )
  })
  it('is 100 when everything is done and 0 when nothing is', () => {
    expect(scoreRun({ criticalTotal: 5, criticalPacked: 5, stepsTotal: 9, stepsDone: 9 })).toEqual({ score: 100, grade: 'ready' })
    expect(scoreRun({ criticalTotal: 5, criticalPacked: 0, stepsTotal: 9, stepsDone: 0 })).toEqual({ score: 0, grade: 'caught' })
  })
})
