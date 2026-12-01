import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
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

})
