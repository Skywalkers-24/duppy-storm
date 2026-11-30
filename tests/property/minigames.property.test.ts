import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { rng } from '../../src/core/game'
import { GRAB_SETTINGS, buildGrabRound, scoreGrab } from '../../src/core/grab'
import { generatePlan } from '../../src/core/plan'
import type { HouseholdProfile } from '../../src/core/types'
import { TRAPS, TRUTHS, WHISPERS, WHISPER_SETTINGS, isCorrect, pickWhispers, scoreWhispers } from '../../src/core/whispers'

const profile: fc.Arbitrary<HouseholdProfile> = fc.record({
  adults: fc.integer({ min: 0, max: 8 }), children: fc.integer({ min: 0, max: 8 }), babies: fc.integer({ min: 0, max: 3 }),
  olderAdults: fc.integer({ min: 0, max: 3 }), pets: fc.integer({ min: 0, max: 4 }), medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(), houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'), hasVehicle: fc.boolean(),
})
const seed = fc.integer({ min: 0, max: 2 ** 31 - 1 })
const diff = fc.constantFrom('easy', 'normal', 'hard') as fc.Arbitrary<'easy' | 'normal' | 'hard'>

describe('Midnight Grab (properties)', () => {
  it('shows every critical item, never two items in one door at once, all within the round', () => {
    fc.assert(fc.property(profile, diff, seed, (p, d, s) => {
      const plan = generatePlan(p)
      const set = GRAB_SETTINGS[d]
      const round = buildGrabRound(plan, d, rng(s))
      const crit = plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id)
      const shown = new Set(round.map((r) => r.item.id))
      if (!crit.every((id) => shown.has(id))) return false
      for (const a of round) {
        if (a.atMs < 0 || a.atMs + a.visibleMs > set.seconds * 1000 || a.door < 0 || a.door >= set.doors) return false
        for (const b of round) if (a !== b && a.door === b.door && a.atMs < b.atMs + b.visibleMs && b.atMs < a.atMs + a.visibleMs) return false
      }
      return round.every((r, i) => r.index === i && (i === 0 || round[i - 1].atMs < r.atMs))
    }))
  })
  it('score is 0..100, grabbing more useful items never lowers it, grabbing a decoy never raises it', () => {
    fc.assert(fc.property(profile, diff, seed, fc.array(fc.nat(80)), (p, d, s, picks) => {
      const plan = generatePlan(p)
      const round = buildGrabRound(plan, d, rng(s))
      const grabbed = [...new Set(picks.filter((i) => i < round.length))]
      const base = scoreGrab(plan, round, grabbed).score
      if (base < 0 || base > 100 || !Number.isInteger(base)) return false
      const kit = round.find((r) => r.item.kind === 'kit' && !grabbed.includes(r.index))
      const decoy = round.find((r) => r.item.kind === 'decoy' && !grabbed.includes(r.index))
      return (!kit || scoreGrab(plan, round, [...grabbed, kit.index]).score >= base) && (!decoy || scoreGrab(plan, round, [...grabbed, decoy.index]).score <= base)
    }))
  })
  it('grabbing every useful item and no decoys scores 100', () => {
    const plan = generatePlan({ adults: 2, children: 1, babies: 0, olderAdults: 0, pets: 0, medicalNeeds: false, mobilityNeeds: false, houseType: 'concrete', hasVehicle: true })
    const round = buildGrabRound(plan, 'easy', rng(7))
    const good = round.filter((r) => r.item.kind === 'kit').map((r) => r.index)
    const r = scoreGrab(plan, round, good)
    expect(r.criticalGrabbed).toBe(r.criticalTotal)
    if (r.highGrabbed === r.highTotal) expect(r.score).toBe(100)
  })
})

describe('Duppy Whispers (properties)', () => {
  it('every whisper has an official source and ids are unique', () => {
    expect(new Set(WHISPERS.map((w) => w.id)).size).toBe(WHISPERS.length)
    for (const w of WHISPERS) expect(w.source, w.id).toMatch(/ready\.gov|noaa\.gov|cpsc\.gov/)
    expect(TRUTHS.length).toBeGreaterThanOrEqual(WHISPER_SETTINGS.hard.questions / 2)
    expect(TRAPS.length).toBeGreaterThanOrEqual(WHISPER_SETTINGS.hard.questions / 2)
  })
  it('picks n distinct whispers with a near even split of truths and traps', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 20 }), seed, (n, s) => {
      const w = pickWhispers(n, rng(s))
      const t = w.filter((x) => x.truth).length
      const balanced = w.length > 2 * Math.min(TRUTHS.length, TRAPS.length) || Math.abs(t - (w.length - t)) <= 1
      return w.length === Math.min(n, WHISPERS.length) && new Set(w.map((x) => x.id)).size === w.length && balanced
    }))
  })
  it('score counts right answers; a timeout is always wrong; lives end the run', () => {
    fc.assert(fc.property(seed, fc.array(fc.option(fc.boolean(), { nil: null }), { maxLength: 12 }), fc.integer({ min: 1, max: 5 }), (s, said, lives) => {
      const asked = pickWhispers(12, rng(s))
      const answers = said.map((x, i) => ({ id: asked[i].id, saidTruth: x }))
      const r = scoreWhispers(asked, answers, lives)
      const right = answers.filter((a, i) => isCorrect(asked[i], a)).length
      return r.right === right && r.wrong === answers.length - right && r.out === r.wrong >= lives && r.score >= 0 && r.score <= 100 &&
        answers.every((a, i) => a.saidTruth !== null || !isCorrect(asked[i], a))
    }))
  })
})
