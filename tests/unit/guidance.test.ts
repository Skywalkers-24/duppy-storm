import { describe, expect, it } from 'vitest'
import { GUIDANCE } from '../../src/core/guidance'

describe('guidance table', () => {
  it('gives every number a source', () => {
    for (const [key, g] of Object.entries(GUIDANCE)) {
      expect(g.source.length, key).toBeGreaterThan(10)
      expect(Number.isFinite(g.value), key).toBe(true)
    }
  })
  it('marks planning assumptions as illustrative', () => {
    const horizon: { illustrative?: boolean } = GUIDANCE.horizonDays
    expect(horizon.illustrative).toBe(true)
  })
})
