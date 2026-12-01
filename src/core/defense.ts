import type { Difficulty } from './game'
import { DECOYS, shuffle } from './game'
import type { Plan } from './types'

/*
 * Duppy Defense (The Long Night, right panel). Storm ghosts come down three lanes toward the house.
 * Each ghost is a real storm problem (the power goes, the taps stop, a cut hand) and exactly one kit item
 * answers it. Pick the item, tap the lane: the ghost is gone. Miss it and it gets in.
 * Pure and seeded. Times are fractions of the run, so pausing the storm freezes the ghosts.
 */

export const LANES = ['window', 'door', 'roof'] as const
export type Lane = (typeof LANES)[number]

/** Ghost kind -> the one kit item that answers it. The first six reuse the surprise-event art and text. */
export const COUNTERS = {
  power_out: 'flashlights',
  water_off: 'water',
  cut_hand: 'first_aid',
  need_news: 'radio',
  phone_dying: 'power_bank',
  shop_cash_only: 'cash',
  hunger: 'food',
  meds_out: 'medicine',
  baby_hungry: 'baby_supplies',
  pet_hungry: 'pet_food',
} as const
export type GhostKind = keyof typeof COUNTERS
export const GHOST_KINDS = Object.keys(COUNTERS) as GhostKind[]
/** Ghost kinds that have painted art (the old surprise-event pictures). */
export const GHOST_ART: readonly GhostKind[] = ['power_out', 'water_off', 'cut_hand', 'need_news', 'phone_dying', 'shop_cash_only']
export const GHOST_EMOJI: Record<GhostKind, string> = {
  power_out: '🌑', water_off: '🚱', cut_hand: '🩸', need_news: '📵', phone_dying: '🪫',
  shop_cash_only: '💳', hunger: '🍽️', meds_out: '💊', baby_hungry: '🍼', pet_hungry: '🐾',
}

export interface Ghost {
  id: number
  kind: GhostKind
  lane: Lane
  /** Run progress (0..1) when it appears at the far end of the lane. */
  at: number
  /** Run progress it needs to reach the house. */
  travel: number
}

export interface DefenseSettings {
  ghosts: number
  /** Share of the run a ghost needs to cross its lane. */
  travel: number
  /** Decoy items in the tray. */
  decoys: number
}
export const DEFENSE_SETTINGS: Record<Difficulty, DefenseSettings> = {
  easy: { ghosts: 6, travel: 0.16, decoys: 1 },
  normal: { ghosts: 9, travel: 0.12, decoys: 3 },
  hard: { ghosts: 12, travel: 0.09, decoys: 4 },
}
/** Ghosts arrive between these run progress points (closest approach is at 0.75). */
export const FIRST_AT = 0.08
export const LAST_AT = 0.8
/** Gentle mode: ghosts move this much slower. */
export const GENTLE_SLOW = 1.5

export interface DefenseSetup {
  ghosts: Ghost[]
  /** Item ids in the tray: every counter needed, plus decoys, shuffled. */
  tray: string[]
}

/** Kinds this household can meet: only problems a kit item in its plan can answer. */
export const kindsFor = (plan: Pick<Plan, 'kit'>): GhostKind[] => {
  const ids = new Set(plan.kit.map((k) => k.id))
  return GHOST_KINDS.filter((k) => ids.has(COUNTERS[k]))
}

export function setupDefense(plan: Pick<Plan, 'kit'>, difficulty: Difficulty, rand: () => number, gentle = false): DefenseSetup {
  const s = DEFENSE_SETTINGS[difficulty] ?? DEFENSE_SETTINGS.normal
  const kinds = kindsFor(plan)
  const travel = s.travel * (gentle ? GENTLE_SLOW : 1)
  const crit = new Set(plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id))
  const mustKinds = kinds.filter((k) => crit.has(COUNTERS[k]))
  // Every must-have gets its ghost, so "still missing" on the results is always the player's call.
  const n = Math.max(1, s.ghosts, mustKinds.length)
  // First round: must-have ghosts, then the others; after that every kind repeats in a new order.
  const order: GhostKind[] = [...shuffle(mustKinds, rand), ...shuffle(kinds.filter((k) => !mustKinds.includes(k)), rand)]
  while (order.length < n) order.push(...shuffle(kinds, rand))
  const kindsUsed = order.slice(0, n)
  // Even spacing with a little seeded jitter; a lane never gets a new ghost before the last one has crossed half of it.
  const step = (LAST_AT - FIRST_AT) / n
  const lastAtLane: Record<Lane, number> = { window: -1, door: -1, roof: -1 }
  const ghosts: Ghost[] = kindsUsed.map((kind, i) => {
    const at = FIRST_AT + step * (i + 0.15 + 0.7 * rand())
    const free = LANES.filter((l) => at - lastAtLane[l] >= travel / 2)
    const pool = free.length ? free : [...LANES].sort((a, b) => lastAtLane[a] - lastAtLane[b]).slice(0, 1)
    const lane = pool[Math.floor(rand() * pool.length) % pool.length]
    lastAtLane[lane] = at
    return { id: i + 1, kind, lane, at: Math.round(at * 1e4) / 1e4, travel }
  })
  const counters = [...new Set(kindsUsed.map((k) => COUNTERS[k]))]
  const decoys = shuffle(DECOYS, rand).slice(0, s.decoys)
  return { ghosts, tray: shuffle([...counters, ...decoys], rand) }
}

/** 0 at the far end of the lane, 1 at the house. Below 0: not here yet. */
export const ghostPos = (g: Ghost, p: number) => (p - g.at) / g.travel

export type Outcome = 'banished' | 'through'
export interface DefenseState {
  outcome: Record<number, Outcome>
  /** Kit items that banished a ghost (they count as packed). */
  used: string[]
  wrong: number
  decoysUsed: string[]
}
export const emptyDefense = (): DefenseState => ({ outcome: {}, used: [], wrong: 0, decoysUsed: [] })

/** Ghosts on screen now: appeared, not yet at the house, not resolved. */
export const activeGhosts = (setup: DefenseSetup, st: DefenseState, p: number) =>
  setup.ghosts.filter((g) => !st.outcome[g.id] && ghostPos(g, p) >= 0 && ghostPos(g, p) < 1)

/** The ghost closest to the house in a lane. */
export const frontGhost = (setup: DefenseSetup, st: DefenseState, lane: Lane, p: number): Ghost | undefined =>
  activeGhosts(setup, st, p)
    .filter((g) => g.lane === lane)
    .sort((a, b) => ghostPos(b, p) - ghostPos(a, p))[0]

export type StrikeResult = 'banished' | 'wrong' | 'decoy' | 'empty'

/** Use `item` on `lane`. Only the front ghost can be hit; only its counter banishes it. */
export function strike(setup: DefenseSetup, st: DefenseState, lane: Lane, item: string, p: number): { state: DefenseState; result: StrikeResult; ghost?: Ghost } {
  const g = frontGhost(setup, st, lane, p)
  const isDecoy = (DECOYS as readonly string[]).includes(item)
  if (!g) return { state: st, result: 'empty' }
  if (COUNTERS[g.kind] === item) {
    return {
      state: { ...st, outcome: { ...st.outcome, [g.id]: 'banished' }, used: st.used.includes(item) ? st.used : [...st.used, item] },
      result: 'banished',
      ghost: g,
    }
  }
  if (isDecoy) return { state: { ...st, decoysUsed: st.decoysUsed.includes(item) ? st.decoysUsed : [...st.decoysUsed, item] }, result: 'decoy', ghost: g }
  return { state: { ...st, wrong: st.wrong + 1 }, result: 'wrong', ghost: g }
}

/** Ghosts that reached the house by progress `p` get in. Returns the ones that just did. */
export function settle(setup: DefenseSetup, st: DefenseState, p: number): { state: DefenseState; through: Ghost[] } {
  const through = setup.ghosts.filter((g) => !st.outcome[g.id] && ghostPos(g, p) >= 1)
  if (!through.length) return { state: st, through }
  const outcome = { ...st.outcome }
  for (const g of through) outcome[g.id] = 'through'
  return { state: { ...st, outcome }, through }
}

export const tally = (setup: DefenseSetup, st: DefenseState) => {
  const vals = setup.ghosts.map((g) => st.outcome[g.id])
  return { total: setup.ghosts.length, banished: vals.filter((v) => v === 'banished').length, through: vals.filter((v) => v === 'through').length }
}
