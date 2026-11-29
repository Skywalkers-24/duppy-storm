import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { STAGES, categoryFor, dreadFor, stageFor } from '../../src/core/dread'
import { FlashLimiter } from '../../src/core/flash'

const dist = fc.double({ min: 0, max: 20000, noNaN: true })
const wind = fc.double({ min: 0, max: 200, noNaN: true })

describe('dread engine (properties)', () => {
  it('stays within 0..100 for any input, even bad ones', () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), (d, w) => {
        const v = dreadFor(d, w)
        return Number.isInteger(v) && v >= 0 && v <= 100
      }),
    )
  })
  it('never decreases as the storm gets closer (wind fixed)', () => {
    fc.assert(fc.property(dist, dist, wind, (a, b, w) => dreadFor(Math.min(a, b), w) >= dreadFor(Math.max(a, b), w)))
  })
  it('never decreases as the storm gets stronger (distance fixed)', () => {
    fc.assert(fc.property(dist, wind, wind, (d, a, b) => dreadFor(d, Math.max(a, b)) >= dreadFor(d, Math.min(a, b))))
  })
  it('is zero far away and high on top of a major hurricane', () => {
    expect(dreadFor(5000, 150)).toBe(0)
    expect(stageFor(dreadFor(0, 130))).toBe('landfall')
  })
  it('maps every dread value to exactly one stage, in order', () => {
    const order = STAGES.map((s) => s.stage)
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
        const lo = Math.min(a, b)
        const hi = Math.max(a, b)
        return order.indexOf(stageFor(lo)) <= order.indexOf(stageFor(hi))
      }),
    )
    expect(stageFor(0)).toBe('calm')
    expect(stageFor(100)).toBe('landfall')
  })
  it('gives hurricane categories that never decrease with wind', () => {
    fc.assert(fc.property(wind, wind, (a, b) => categoryFor(Math.max(a, b)) >= categoryFor(Math.min(a, b))))
    expect(categoryFor(63)).toBe(0)
    expect(categoryFor(64)).toBe(1)
    expect(categoryFor(137)).toBe(5)
  })
})

describe('flash limiter (accessibility, WCAG 2.3.1)', () => {
  it('never allows more than 3 flashes in any one-second window', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 10000 }), { maxLength: 300 }), (raw) => {
        const times = [...raw].sort((a, b) => a - b)
        const lim = new FlashLimiter(3)
        const allowed = times.filter((t) => lim.tryFlash(t))
        for (let i = 0; i < allowed.length; i++) {
          const inWindow = allowed.filter((t) => t >= allowed[i] && t < allowed[i] + 1000).length
          if (inWindow > 3) return false
        }
        return true
      }),
    )
  })
})
