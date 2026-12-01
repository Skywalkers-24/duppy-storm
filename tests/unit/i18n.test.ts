import { describe, expect, it } from 'vitest'
import { DICTS, translate } from '../../src/i18n'
import { generatePlan, DEFAULT_PROFILE } from '../../src/core/plan'

describe('i18n', () => {
  const base = Object.keys(DICTS.en).sort()
  it.each(['es', 'fr', 'nl'] as const)('%s has exactly the English keys', (l) => {
    expect(Object.keys(DICTS[l]).sort()).toEqual(base)
  })
  it.each(['en', 'es', 'fr', 'nl'] as const)('%s has no empty strings except units', (l) => {
    for (const [k, v] of Object.entries(DICTS[l])) {
      if (k !== 'unit.pcs') expect(v.length, `${l}:${k}`).toBeGreaterThan(0)
    }
  })
  it.each(['es', 'fr', 'nl'] as const)('%s keeps the same {placeholders} as English', (l) => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const k of Object.keys(DICTS.en) as (keyof typeof DICTS.en)[]) {
      expect(ph(DICTS[l][k]), `${l}:${k}`).toBe(ph(DICTS.en[k]))
    }
  })
  it('has a translation for every id a plan can produce', () => {
    const profiles = [
      DEFAULT_PROFILE,
      { ...DEFAULT_PROFILE, babies: 1, pets: 2, medicalNeeds: true, mobilityNeeds: true, hasVehicle: false, houseType: 'lowlying' as const, olderAdults: 1 },
      { ...DEFAULT_PROFILE, houseType: 'wood' as const },
      { ...DEFAULT_PROFILE, houseType: 'apartment' as const },
    ]
    for (const p of profiles) {
      const plan = generatePlan(p)
      for (const i of plan.kit) expect(DICTS.en[`kit.${i.id}` as 'kit.water'], i.id).toBeTruthy()
      for (const i of plan.timeline) expect(DICTS.en[`step.${i.id}` as 'step.stock_kit'], i.id).toBeTruthy()
      for (const i of plan.evacuation) expect(DICTS.en[`evac.${i}` as 'evac.know_shelter'], i).toBeTruthy()
      for (const i of plan.documents) expect(DICTS.en[`doc.${i}` as 'doc.id_copies'], i).toBeTruthy()
      for (const i of plan.notes) expect(DICTS.en[`note.${i}` as 'note.not_official'], i).toBeTruthy()
    }
  })
  it('fills placeholders', () => {
    expect(translate('en', 'replay.packed', { done: 2, total: 5 })).toBe('Must-haves 2 of 5')
  })
})
