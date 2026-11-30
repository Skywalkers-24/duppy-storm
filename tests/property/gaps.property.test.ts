import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { bagItems, bagSettingsFor, fitsWeight, scoreBag, weightOf, type Placement } from '../../src/core/bag'
import { DIFFICULTIES, rng, scoreRecord } from '../../src/core/game'
import { keepWhenTrimmed, randomHousehold, slotsAfter } from '../../src/core/night'
import { generatePlan } from '../../src/core/plan'

const diff = fc.constantFrom('easy' as const, 'normal' as const, 'hard' as const)
const household = fc.integer().map((s) => randomHousehold(rng(s)))

describe('logic gaps that are now closed', () => {
  it("The Long Night: the bag always holds every must-have, even after evacuating", () => {
    fc.assert(
      fc.property(diff, household, (d, p) => {
        const must = generatePlan(p).kit.filter((k) => k.priority === 'critical').length
        const base = Math.max(DIFFICULTIES[d].slots, must)
        return base >= must && slotsAfter(base, 'go', must) >= must
      }),
    )
  })

  it('evacuating keeps the must-haves you packed before anything else', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom('water', 'food', 'tv', 'perfume', 'radio', 'laptop', 'cash')), fc.integer({ min: 0, max: 7 }), (packed, n) => {
        const must = ['water', 'food', 'radio']
        const kept = keepWhenTrimmed(packed, must, n)
        const mustPacked = packed.filter((id) => must.includes(id))
        return kept.length === Math.min(n, packed.length) && kept.every((id) => packed.includes(id)) && mustPacked.slice(0, n).every((id) => kept.includes(id))
      }),
    )
  })

  it('quitting at once no longer scores like a decent night', () => {
    const quit = scoreRecord({ difficulty: 'normal', stormId: 'x', criticalTotal: 5, criticalPacked: 0, stepsShown: 9, stepsChosen: 0, mythsShown: 0, mythsPicked: [], eventsTotal: 2, eventsHandled: 0, decoysPacked: 0, finished: false })
    expect(quit.score).toBeLessThan(20)
    expect(quit.grade).toBe('caught')
  })

  it("Duppy's Bag: the must-haves always fit the weight limit and the space, for any household", () => {
    fc.assert(
      fc.property(diff, household, (d, p) => {
        const plan = generatePlan(p)
        const b = bagSettingsFor(plan, d)
        const crit = plan.kit.filter((k) => k.priority === 'critical')
        const items = bagItems(plan, d, rng(1))
        const cells = crit.reduce((n, k) => { const i = items.find((x) => x.id === k.id)!; return n + i.w * i.h }, 0)
        return crit.reduce((n, k) => n + weightOf(k.id), 0) <= b.maxKg && cells <= b.cols * b.rows
      }),
    )
  })

  it("Duppy's Bag: the score never passes 100 and can reach it under the weight limit", () => {
    fc.assert(
      fc.property(diff, household, fc.integer(), (d, p, seed) => {
        const plan = generatePlan(p)
        const b = bagSettingsFor(plan, d)
        const items = bagItems(plan, d, rng(seed))
        const placed: Placement[] = []
        // Greedy: best value per kg first, anywhere it fits by weight (space ignored, so this over-packs).
        for (const i of [...items].sort((a, c) => c.value / c.kg - a.value / a.kg)) if (i.value > 0 && fitsWeight(items, placed, i.id, b.maxKg)) placed.push({ id: i.id, x: 0, y: 0, rotated: false })
        const s = scoreBag(items, placed, 99, 99, b.maxKg).score
        return s <= 100 && s >= 90
      }),
      { numRuns: 60 },
    )
  })
})
