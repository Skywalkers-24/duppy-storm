import type { HouseholdProfile, HouseType, Plan, Storm } from './types'

/* ------------------------------------------------------------------ */
/* Live meters for The Long Night                                      */
/* ------------------------------------------------------------------ */

export interface MeterInput {
  /** Kit ids in the bag right now. */
  packed: readonly string[]
  /** Hours to the storm's closest approach (negative once it has passed). */
  hours: number
  /** Saffir-Simpson category at this moment (0 for tropical storm). */
  category: number
  houseType: HouseType
  /** The shelter-or-evacuate answer, once given. */
  shelter: ShelterChoice | null
  /** Plan steps the player chose on the choice cards so far. */
  stepsChosen: readonly string[]
  /** Traps the player fell for so far. */
  mythsPicked: number
  eventsOk: number
  eventsBad: number
  /** Non-negative boosts from finished house tasks (Hold the House). */
  extra?: Partial<Meters>
}

export interface Meters {
  power: number
  supplies: number
  shelter: number
  morale: number
}

export const METER_IDS = ['power', 'supplies', 'shelter', 'morale'] as const

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)))
const frac = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0))

/** The grid goes down this many hours before closest approach. */
export const GRID_DOWN_HOURS = 6

const HOUSE_STRENGTH: Record<HouseType, number> = { concrete: 70, apartment: 65, wood: 45, lowlying: 40 }
const PROTECTIVE_STEPS = ['secure_home', 'outdoor_items', 'safe_room', 'stay_inside', 'leave_early']

/**
 * Four meters, each 0..100. Pure: same input, same meters.
 * Packing more never lowers a meter; falling for a trap or a failed surprise never raises one.
 */
export function meters(i: MeterInput): Meters {
  const has = new Set(i.packed)
  const hours = Number.isFinite(i.hours) ? i.hours : 99
  const cat = Math.max(0, Math.min(5, Math.floor(Number.isFinite(i.category) ? i.category : 0)))
  const myths = Math.max(0, i.mythsPicked)
  const ok = Math.max(0, i.eventsOk)
  const bad = Math.max(0, i.eventsBad)

  // Power: the grid holds until a few hours before the storm, then only what you packed keeps the lights on.
  const backup = 10 + (has.has('flashlights') ? 35 : 0) + (has.has('power_bank') ? 25 : 0) + (has.has('batteries') ? 20 : 0) + (has.has('radio') ? 10 : 0)
  const outage = frac((GRID_DOWN_HOURS - hours) / 30)
  const power = hours > GRID_DOWN_HOURS ? 100 : backup * (1 - 0.5 * outage)

  // Water and food: what is in the bag, slowly used up once the storm has passed.
  const stock = 10 + (has.has('water') ? 50 : 0) + (has.has('food') ? 30 : 0) + (has.has('can_opener') ? 5 : 0) + (has.has('mess_kit') ? 5 : 0)
  const supplies = stock * (1 - 0.4 * frac(-hours / 24))

  // Shelter: the house, the steps you took, minus the wind while the storm is close. A public shelter is safer.
  const steps = i.stepsChosen.filter((s) => PROTECTIVE_STEPS.includes(s)).length
  const near = hours <= 6 && hours >= -6 ? cat * 6 : 0
  const base = i.shelter === 'go' ? 90 : HOUSE_STRENGTH[i.houseType] + 8 * steps + (has.has('plastic_tape') ? 4 : 0)
  const shelter = base - near - 10 * myths

  // Morale: light, news and handled surprises keep people going; failures and traps wear them down.
  const morale = 60 + (has.has('radio') ? 10 : 0) + (has.has('blankets') ? 5 : 0) + (has.has('first_aid') ? 5 : 0) + 8 * ok - 15 * bad - 8 * myths

  const x = (k: keyof Meters) => Math.max(0, Number.isFinite(i.extra?.[k]) ? (i.extra?.[k] as number) : 0)
  return { power: clamp(power + x('power')), supplies: clamp(supplies + x('supplies')), shelter: clamp(shelter + x('shelter')), morale: clamp(morale + x('morale')) }
}

/* ------------------------------------------------------------------ */
/* Shelter or evacuate                                                 */
/* ------------------------------------------------------------------ */

export type ShelterChoice = 'stay' | 'go'

/** The choice appears this many hours before closest approach. */
export const SHELTER_CARD_HOURS = 24
/** If nobody answers by then, the roads are closed and you stay. */
export const SHELTER_DEADLINE_HOURS = 12

/**
 * The right answer follows the printed plan: wooden and low-lying homes should leave early
 * (Ready.gov: evacuate if told to; mobile, wooden and flood-prone homes are not safe in a hurricane).
 */
export const shelterAdvice = (p: Pick<HouseholdProfile, 'houseType'>): ShelterChoice =>
  p.houseType === 'wood' || p.houseType === 'lowlying' ? 'go' : 'stay'

/** Evacuating means carrying everything: the bag holds half as much (rounded up). */
/** Evacuating halves the bag (rounded up), but never below what the must-haves need: leaving is not a punishment. */
export const slotsAfter = (slots: number, choice: ShelterChoice | null, mustHaves = 1) =>
  choice === 'go' && Number.isFinite(slots) ? Math.max(1, mustHaves, Math.ceil(slots / 2)) : slots

/** Which packed items you keep when the bag shrinks: must-haves first, then the rest in packing order. */
export function keepWhenTrimmed(packed: readonly string[], mustHaves: readonly string[], n: number): string[] {
  const first = packed.filter((id) => mustHaves.includes(id))
  const rest = packed.filter((id) => !mustHaves.includes(id))
  return [...first, ...rest].slice(0, Math.max(0, n))
}

/** Packing closes when the storm is overhead: you cannot go shopping in the eyewall. */
export const PACKING_CLOSES_HOURS = 0

/* ------------------------------------------------------------------ */
/* Storm ladder                                                        */
/* ------------------------------------------------------------------ */

/** The storms from weakest to strongest peak wind (newer first on a tie). */
export function ladder<T extends Pick<Storm, 'id' | 'peakKt' | 'year'>>(storms: readonly T[]): T[] {
  return [...storms].sort((a, b) => a.peakKt - b.peakKt || b.year - a.year || a.id.localeCompare(b.id))
}

/** The first rung is always open; each later rung opens once the one before it has been survived. */
export function unlockedIds(rungs: readonly Pick<Storm, 'id'>[], done: readonly string[]): Set<string> {
  const out = new Set<string>()
  rungs.forEach((r, i) => {
    if (i === 0 || done.includes(r.id) || done.includes(rungs[i - 1].id)) out.add(r.id)
  })
  return out
}

/* ------------------------------------------------------------------ */
/* Random household                                                    */
/* ------------------------------------------------------------------ */

const HOUSES: HouseType[] = ['concrete', 'wood', 'apartment', 'lowlying']

/** A random but plausible household: 1 to 4 adults, up to 3 children, 1 baby, 2 older adults, 2 pets. */
export function randomHousehold(rand: () => number): HouseholdProfile {
  const n = (max: number) => Math.min(max, Math.floor(rand() * (max + 1)))
  return {
    adults: 1 + n(3),
    children: n(3),
    babies: rand() < 0.3 ? 1 : 0,
    olderAdults: rand() < 0.35 ? 1 + n(1) : 0,
    pets: rand() < 0.4 ? 1 + n(1) : 0,
    medicalNeeds: rand() < 0.3,
    mobilityNeeds: rand() < 0.2,
    houseType: HOUSES[Math.min(HOUSES.length - 1, Math.floor(rand() * HOUSES.length))],
    hasVehicle: rand() < 0.6,
  }
}

/**
 * Items the duppy may whisper about: must-haves not yet in the bag, in plan order.
 * A packed item never whispers (haunting-ui spec, Property 5).
 */
export function whisperCandidates(plan: Pick<Plan, 'kit'>, packed: readonly string[]): Plan['kit'] {
  return plan.kit.filter((k) => k.priority === 'critical' && !packed.includes(k.id))
}
