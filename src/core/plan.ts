import { GUIDANCE } from './guidance'
import type { HouseholdProfile, KitItem, Plan, TimelineStep } from './types'

const g = (k: keyof typeof GUIDANCE) => GUIDANCE[k].value

export const DEFAULT_PROFILE: HouseholdProfile = {
  adults: 2,
  children: 1,
  babies: 0,
  olderAdults: 0,
  pets: 0,
  medicalNeeds: false,
  mobilityNeeds: false,
  houseType: 'concrete',
  hasVehicle: true,
}

const nat = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(50, Math.floor(n))) : 0)

export function normalizeProfile(p: HouseholdProfile): HouseholdProfile {
  const adults = nat(p.adults)
  const children = nat(p.children)
  const babies = nat(p.babies)
  const olderAdults = nat(p.olderAdults)
  // A plan always covers at least one person.
  const total = adults + children + babies + olderAdults
  return {
    ...p,
    adults: total === 0 ? 1 : adults,
    children,
    babies,
    olderAdults,
    pets: nat(p.pets),
  }
}

/** Pure and deterministic: the same profile always gives the same plan. */
export function generatePlan(input: HouseholdProfile, horizonDays: number = g('horizonDays')): Plan {
  const p = normalizeProfile(input)
  const days = Math.max(1, Math.floor(horizonDays))
  const people = p.adults + p.children + p.babies + p.olderAdults
  const kit: KitItem[] = []
  const add = (
    id: string,
    category: KitItem['category'],
    priority: KitItem['priority'],
    quantity: number,
    unit: KitItem['unit'] = 'pcs',
  ) => kit.push({ id, category, priority, quantity: Math.max(1, Math.ceil(quantity)), unit })

  add('water', 'water', 'critical', people * g('waterGallonsPerPersonPerDay') * g('litersPerGallon') * days, 'L')
  add('food', 'food', 'critical', people * g('mealsPerPersonPerDay') * days, 'meals')
  add('can_opener', 'food', 'normal', 1)
  add('first_aid', 'health', 'critical', 1)
  add('sanitation', 'health', 'high', 1)
  add('dust_masks', 'health', 'normal', people)
  const flashlights = Math.max(2, Math.ceil(people / 2))
  add('flashlights', 'light', 'critical', flashlights)
  add('batteries', 'light', 'high', flashlights * g('batteriesPerFlashlight'))
  add('radio', 'light', 'critical', 1)
  add('power_bank', 'light', 'high', Math.max(1, Math.ceil(people / 2)))
  add('whistle', 'tools', 'normal', Math.max(1, p.adults + p.olderAdults))
  add('plastic_tape', 'tools', 'normal', 1)
  add('wrench', 'tools', 'normal', 1)
  add('matches', 'tools', 'normal', 1)
  add('cash', 'tools', 'high', 1)
  add('maps', 'tools', 'normal', 1)
  add('blankets', 'comfort', 'normal', people)
  add('clothes', 'comfort', 'normal', people)
  // More items from the Ready.gov basic and additional supplies lists (https://www.ready.gov/kit).
  add('hygiene', 'health', 'high', 1)
  add('spare_glasses', 'health', 'normal', 1)
  add('mess_kit', 'food', 'normal', people)
  add('fire_extinguisher', 'tools', 'normal', 1)
  add('paper_pencil', 'tools', 'normal', 1)

  if (p.medicalNeeds || p.olderAdults > 0) add('medicine', 'health', 'critical', g('medicationDays'), 'days')
  if (p.medicalNeeds) add('cold_chain', 'health', 'high', 1)
  if (p.babies > 0) add('baby_supplies', 'baby', 'critical', p.babies * g('babySuppliesPerBabyPerDay') * days, 'days')
  if (p.pets > 0) {
    add('pet_food', 'pets', 'high', p.pets * days, 'days')
    add('pet_water', 'pets', 'high', p.pets * g('petWaterLitersPerDay') * days, 'L')
    add('pet_carrier', 'pets', 'high', p.pets)
  }
  if (p.mobilityNeeds) add('mobility_backup', 'health', 'high', 1)

  const early = p.houseType === 'lowlying' || p.houseType === 'wood'
  const timeline: TimelineStep[] = [
    { id: 'stock_kit', hoursBefore: 72, priority: 'critical' },
    { id: 'review_plan', hoursBefore: 72, priority: 'normal' },
    { id: 'documents', hoursBefore: 48, priority: 'high' },
    p.hasVehicle
      ? { id: 'fuel_vehicle', hoursBefore: 48, priority: 'high' }
      : { id: 'arrange_ride', hoursBefore: 48, priority: 'high' },
    early
      ? { id: 'leave_early', hoursBefore: 48, priority: 'critical' }
      : { id: 'secure_home', hoursBefore: 36, priority: 'high' },
    { id: 'outdoor_items', hoursBefore: 36, priority: 'normal' },
    { id: 'charge_devices', hoursBefore: 24, priority: 'high' },
    { id: 'safe_room', hoursBefore: 12, priority: 'critical' },
    { id: 'stay_inside', hoursBefore: 6, priority: 'critical' },
  ]
  if (p.pets > 0) timeline.push({ id: 'pets_ready', hoursBefore: 36, priority: 'high' })
  if (p.mobilityNeeds) timeline.push({ id: 'mobility_help', hoursBefore: 60, priority: 'critical' })
  timeline.sort((a, b) => b.hoursBefore - a.hoursBefore || a.id.localeCompare(b.id))

  const evacuation = early
    ? ['know_shelter', 'route_out', 'leave_early_rule']
    : ['know_shelter', 'shelter_in_place', 'interior_room']
  if (!p.hasVehicle) evacuation.push('no_vehicle')
  if (p.pets > 0) evacuation.push('pet_shelter')

  const documents = ['id_copies', 'insurance', 'bank_records', 'waterproof_bag', 'digital_copies']
  // The disclaimer is always the first note (safety.md rule 1).
  const notes = ['not_official', 'follow_authorities']

  return { people, horizonDays: days, kit, timeline, evacuation, documents, notes }
}

const WEIGHT = { critical: 3, high: 2, normal: 1 } as const

/**
 * Readiness score 0..100: share of the kit that is ticked, weighting critical items 3x and high items 2x.
 * Unknown ids in `ticked` are ignored. 100 only when every item is ticked; 0 only when none are.
 */
export function readiness(plan: Plan, ticked: readonly string[]): number {
  const have = new Set(ticked)
  let total = 0
  let done = 0
  for (const k of plan.kit) {
    const w = WEIGHT[k.priority]
    total += w
    if (have.has(k.id)) done += w
  }
  return total === 0 ? 0 : Math.round((100 * done) / total)
}
