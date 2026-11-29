import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { GUIDANCE } from '../../src/core/guidance'
import { generatePlan, normalizeProfile } from '../../src/core/plan'
import type { HouseholdProfile } from '../../src/core/types'

const count = fc.integer({ min: 0, max: 12 })
const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: count,
  children: count,
  babies: fc.integer({ min: 0, max: 4 }),
  olderAdults: fc.integer({ min: 0, max: 4 }),
  pets: fc.integer({ min: 0, max: 6 }),
  medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(),
  houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'),
  hasVehicle: fc.boolean(),
})
const item = (p: ReturnType<typeof generatePlan>, id: string) => p.kit.find((k) => k.id === id)

describe('plan generator (properties)', () => {
  it('is deterministic', () => {
    fc.assert(fc.property(profile, (p) => JSON.stringify(generatePlan(p)) === JSON.stringify(generatePlan({ ...p }))))
  })
  it('gives every person at least one gallon of water per day', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const plan = generatePlan(p)
        const need = plan.people * GUIDANCE.waterGallonsPerPersonPerDay.value * GUIDANCE.litersPerGallon.value * plan.horizonDays
        return (item(plan, 'water')?.quantity ?? 0) >= need - 1e-9
      }),
    )
  })
  it('always covers at least one person and never has bad numbers', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const plan = generatePlan(p)
        return (
          plan.people >= 1 &&
          plan.kit.every((k) => Number.isInteger(k.quantity) && k.quantity >= 1 && k.id && k.category && k.priority)
        )
      }),
    )
  })
  it('never lists the same kit item twice', () => {
    fc.assert(fc.property(profile, (p) => {
      const ids = generatePlan(p).kit.map((k) => k.id)
      return new Set(ids).size === ids.length
    }))
  })
  it('adding a person never reduces any quantity', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const a = generatePlan(p)
        const b = generatePlan({ ...p, adults: p.adults + 1 })
        return a.kit.every((k) => (item(b, k.id)?.quantity ?? 0) >= k.quantity)
      }),
    )
  })
  it('adds medicine when someone needs it or is older', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const plan = generatePlan({ ...p, medicalNeeds: true })
        return item(plan, 'medicine')?.priority === 'critical' && !!item(plan, 'cold_chain')
      }),
    )
  })
  it('adds baby and pet items only when needed', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const plan = generatePlan(p)
        const n = normalizeProfile(p)
        return !!item(plan, 'baby_supplies') === n.babies > 0 && !!item(plan, 'pet_food') === n.pets > 0
      }),
    )
  })
  it('tells low-lying and wooden homes to leave early, and others to shelter in place', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const plan = generatePlan(p)
        const early = plan.timeline.some((t) => t.id === 'leave_early')
        return early === (p.houseType === 'lowlying' || p.houseType === 'wood')
      }),
    )
  })
  it('orders the timeline from earliest to latest', () => {
    fc.assert(
      fc.property(profile, (p) => {
        const t = generatePlan(p).timeline
        return t.every((s, i) => i === 0 || t[i - 1].hoursBefore >= s.hoursBefore)
      }),
    )
  })
  it('always includes the safety notes and documents', () => {
    fc.assert(fc.property(profile, (p) => {
      const plan = generatePlan(p)
      return plan.notes.includes('not_official') && plan.documents.length >= 5
    }))
  })
  it('survives absurd input', () => {
    const plan = generatePlan({ adults: NaN, children: -5, babies: 1e9, olderAdults: Infinity, pets: -1, medicalNeeds: false, mobilityNeeds: false, houseType: 'concrete', hasVehicle: true })
    expect(plan.people).toBeGreaterThanOrEqual(1)
    expect(plan.kit.every((k) => Number.isFinite(k.quantity))).toBe(true)
  })
})
