import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { curvePath, downsample, xAt } from '../../src/core/curve'
import { DEFAULT_PROFILE, generatePlan, readiness } from '../../src/core/plan'
import { fetchLiveStorms, parseActiveStorms } from '../../src/core/storms-live'
import type { HouseholdProfile } from '../../src/core/types'

describe('curve helpers (properties)', () => {
  const series = fc.array(fc.double({ min: 0, max: 100, noNaN: true }), { maxLength: 500 })
  it('downsample keeps at most n values and the first and last', () => {
    fc.assert(
      fc.property(series, fc.integer({ min: 2, max: 120 }), (v, n) => {
        const d = downsample(v, n)
        if (v.length === 0) return d.length === 0
        return d.length <= Math.max(n, 2) && d[0] === v[0] && d[d.length - 1] === v[v.length - 1] && d.every((x) => v.includes(x))
      }),
    )
  })
  it('path coordinates always stay inside the box, even for bad numbers', () => {
    fc.assert(
      fc.property(fc.array(fc.double(), { minLength: 1, maxLength: 200 }), fc.integer({ min: 20, max: 800 }), fc.integer({ min: 20, max: 400 }), (v, w, h) => {
        const nums = curvePath(v, w, h).match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
        return nums.every((n, i) => (i % 2 === 0 ? n >= 0 && n <= w : n >= 0 && n <= h))
      }),
    )
    expect(curvePath([], 100, 50)).toBe('')
  })
  it('higher dread is drawn higher (smaller y)', () => {
    expect(curvePath([0, 100], 100, 100)).toMatch(/^M4\.0,96\.0L96\.0,4\.0$/)
  })
  it('xAt stays inside the box for any progress', () => {
    fc.assert(fc.property(fc.double(), (p) => { const x = xAt(p, 300); return x >= 4 && x <= 296 }))
  })
})

describe('readiness score (properties)', () => {
  const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
    adults: fc.integer({ min: 0, max: 8 }), children: fc.integer({ min: 0, max: 8 }), babies: fc.integer({ min: 0, max: 3 }),
    olderAdults: fc.integer({ min: 0, max: 3 }), pets: fc.integer({ min: 0, max: 4 }), medicalNeeds: fc.boolean(),
    mobilityNeeds: fc.boolean(), houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'), hasVehicle: fc.boolean(),
  })
  it('is 0 with nothing ticked and 100 with everything ticked', () => {
    fc.assert(fc.property(profile, (p) => { const plan = generatePlan(p); return readiness(plan, []) === 0 && readiness(plan, plan.kit.map((k) => k.id)) === 100 }))
  })
  it('never goes down when more items are ticked, and stays within 0..100', () => {
    fc.assert(
      fc.property(profile, fc.nat(1000), fc.nat(1000), (p, a, b) => {
        const plan = generatePlan(p)
        const ids = plan.kit.map((k) => k.id)
        const small = ids.slice(0, a % (ids.length + 1))
        const big = ids.slice(0, Math.max(small.length, b % (ids.length + 1)))
        const r1 = readiness(plan, small)
        const r2 = readiness(plan, big)
        return r2 >= r1 && r1 >= 0 && r2 <= 100
      }),
    )
  })
  it('ignores unknown ids and counts a critical item more than a normal one', () => {
    const plan = generatePlan(DEFAULT_PROFILE)
    expect(readiness(plan, ['not_a_real_id'])).toBe(0)
    const crit = plan.kit.find((k) => k.priority === 'critical')!.id
    const norm = plan.kit.find((k) => k.priority === 'normal')!.id
    expect(readiness(plan, [crit])).toBeGreaterThan(readiness(plan, [norm]))
  })
})

describe('live storm watch (properties)', () => {
  it('never throws and always returns a short list of clean names, for any JSON', () => {
    fc.assert(
      fc.property(fc.anything(), (v) => {
        const out = parseActiveStorms(v)
        return out.length <= 10 && out.every((s) => /^[\p{L}\p{N} '-]{1,40}$/u.test(s.name) && (s.kt === null || (Number.isInteger(s.kt) && s.kt >= 0 && s.kt < 400)))
      }),
    )
  })
  it('strips markup from names and reads wind from numbers or numeric strings', () => {
    const out = parseActiveStorms({ activeStorms: [{ name: '<b>Zeta</b>', intensity: '65' }, { name: 'Eta', intensity: 'x' }, { nope: 1 }, null] })
    expect(out).toEqual([{ name: 'bZetab', kt: 65 }, { name: 'Eta', kt: null }])
    expect(parseActiveStorms({ activeStorms: [] })).toEqual([])
    expect(parseActiveStorms(null)).toEqual([])
  })
  it('falls back (ok:false) on every failure and when offline', async () => {
    const f = (impl: typeof fetch) => fetchLiveStorms({ fetchImpl: impl, timeoutMs: 50 })
    expect(await f((() => Promise.reject(new Error('x'))) as typeof fetch)).toEqual({ ok: false })
    expect(await f((async () => new Response('', { status: 502 })) as typeof fetch)).toEqual({ ok: false })
    expect(await f((async () => new Response('nope', { status: 200 })) as typeof fetch)).toEqual({ ok: false })
    expect(await fetchLiveStorms({ online: false })).toEqual({ ok: false })
    expect(await f((async () => new Response(JSON.stringify({ storms: [{ name: 'Iota', intensity: 90 }] }), { status: 200 })) as typeof fetch)).toEqual({ ok: true, storms: [{ name: 'Iota', kt: 90 }] })
  })
})
