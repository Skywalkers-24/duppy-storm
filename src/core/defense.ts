import type { Difficulty } from './game'
import { DECOYS, shuffle } from './game'
import type { Plan } from './types'

/*
 * Duppy Defense: a lane-defense game on a yard of tiles. Storm ghosts walk in from the right toward
 * the house on the left. Each ghost is a real storm problem (darkness, dry taps, a cut hand...) and
 * exactly one kit item answers it. Spend prep points to put kit items on tiles as wards; a ward stops
 * the ghosts it answers (two charges) and is knocked over by any other ghost. Tap lanterns for more points.
 * Pure and seeded. Time is run progress (0..1), so pausing the storm freezes the yard.
 * All numbers here are game assumptions, not guidance.
 */

export const ROWS = 5
export const COLS = 8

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
  row: number
  /** Run progress when it steps onto the yard at the right edge. */
  at: number
  /** Run progress it needs to walk the whole yard. */
  travel: number
}
export interface Lantern {
  id: number
  row: number
  col: number
  at: number
  /** Run progress it stays before it fades. */
  life: number
}

export interface DefenseSettings {
  ghosts: number
  travel: number
  decoys: number
  /** Prep points at the start, gained per whole run, and per lantern. */
  startPrep: number
  prepPerRun: number
  lanterns: number
}
/**
 * travel is the share of the run a ghost needs to cross the yard. With the default run lengths in
 * game.ts (70, 60 and 50 s) a ghost takes about 1.9, 1.35 and 1 second per tile, and a new ghost
 * comes about every 5.5, 3.6 and 2.6 seconds. Each ghost shows the item that stops it, so a quick
 * pace does not turn the choice into a guess.
 */
export const DEFENSE_SETTINGS: Record<Difficulty, DefenseSettings> = {
  easy: { ghosts: 10, travel: 0.22, decoys: 2, startPrep: 150, prepPerRun: 700, lanterns: 10 },
  normal: { ghosts: 13, travel: 0.18, decoys: 3, startPrep: 100, prepPerRun: 650, lanterns: 9 },
  hard: { ghosts: 15, travel: 0.16, decoys: 4, startPrep: 75, prepPerRun: 550, lanterns: 8 },
}
export const WARD_COST = 50
export const DECOY_COST = 25
export const LANTERN_PREP = 25
export const WARD_CHARGES = 2
/** A packet must recharge for this share of the run before it can be planted again. */
export const RECHARGE = 0.035
export const FIRST_AT = 0.04
export const LAST_AT = 0.82
/** Gentle mode: ghosts walk this much slower. */
export const GENTLE_SLOW = 1.5
/** Incoming ghosts are shown at the edge this long before they step in. */
export const WARNING = 0.05

export interface DefenseSetup {
  ghosts: Ghost[]
  lanterns: Lantern[]
  /** Packets on the bar: every counter needed, plus decoys, shuffled. */
  tray: string[]
  settings: DefenseSettings
}

export const isDecoy = (item: string) => (DECOYS as readonly string[]).includes(item)
export const costOf = (item: string) => (isDecoy(item) ? DECOY_COST : WARD_COST)

/** Kinds this household can meet: only problems a kit item in its plan can answer. */
export const kindsFor = (plan: Pick<Plan, 'kit'>): GhostKind[] => {
  const ids = new Set(plan.kit.map((k) => k.id))
  return GHOST_KINDS.filter((k) => ids.has(COUNTERS[k]))
}

export function setupDefense(plan: Pick<Plan, 'kit'>, difficulty: Difficulty, rand: () => number, gentle = false): DefenseSetup {
  const s = DEFENSE_SETTINGS[difficulty] ?? DEFENSE_SETTINGS.normal
  const kinds = kindsFor(plan)
  const crit = new Set(plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id))
  const mustKinds = kinds.filter((k) => crit.has(COUNTERS[k]))
  const travel = s.travel * (gentle ? GENTLE_SLOW : 1)
  // Every must-have gets its ghost; must-have ghosts come first, then the others, then repeats.
  const n = Math.max(1, s.ghosts, mustKinds.length)
  const order: GhostKind[] = [...shuffle(mustKinds, rand), ...shuffle(kinds.filter((k) => !mustKinds.includes(k)), rand)]
  while (order.length < n) order.push(...shuffle(kinds, rand))
  const step = (LAST_AT - FIRST_AT) / n
  const rows = Array.from({ length: ROWS }, (_, i) => i)
  const ghosts: Ghost[] = order.slice(0, n).map((kind, i) => ({
    id: i + 1,
    kind,
    row: shuffle(rows, rand)[0],
    at: Math.round((FIRST_AT + step * (i + 0.2 + 0.6 * rand())) * 1e4) / 1e4,
    travel,
  }))
  const lanterns: Lantern[] = Array.from({ length: s.lanterns }, (_, i) => ({
    id: i + 1,
    row: Math.floor(rand() * ROWS),
    col: Math.floor(rand() * (COLS - 1)),
    at: Math.round((0.03 + (0.85 * (i + rand())) / s.lanterns) * 1e4) / 1e4,
    life: 0.08 * (gentle ? GENTLE_SLOW : 1),
  }))
  const counters = [...new Set(order.slice(0, n).map((k) => COUNTERS[k]))]
  const decoys = shuffle(DECOYS, rand).slice(0, s.decoys)
  return { ghosts, lanterns, tray: shuffle([...counters, ...decoys], rand), settings: s }
}

export interface Ward {
  item: string
  row: number
  col: number
  charges: number
}
export type Outcome = 'banished' | 'through'
export interface DefenseState {
  /** Progress already simulated. */
  p: number
  prep: number
  wards: Ward[]
  /** Ghost x in tile units: COLS at the right edge, 0 at the house. Only ghosts on the yard. */
  x: Record<number, number>
  /** Ghosts slowed after knocking over a ward, until this progress. */
  slow: Record<number, number>
  outcome: Record<number, Outcome>
  /** Where and when each ghost ended, for the burst or hit effect. */
  ended: Record<number, { p: number; x: number }>
  collected: number[]
  /** Progress at which each packet is ready again. */
  ready: Record<string, number>
  /** Counters that stopped a ghost (they count as packed). */
  used: string[]
  /** Wards knocked over by a ghost they do not answer. */
  wrong: number
  decoysUsed: string[]
}
export const emptyDefense = (setup?: Pick<DefenseSetup, 'settings'>): DefenseState => ({
  p: 0,
  prep: setup?.settings.startPrep ?? 0,
  wards: [],
  x: {},
  slow: {},
  outcome: {},
  ended: {},
  collected: [],
  ready: {},
  used: [],
  wrong: 0,
  decoysUsed: [],
})

export const wardAt = (st: DefenseState, row: number, col: number) => st.wards.find((w) => w.row === row && w.col === col)
export const onYard = (setup: DefenseSetup, st: DefenseState) => setup.ghosts.filter((g) => st.x[g.id] !== undefined && !st.outcome[g.id])
/** Ghosts about to step in, for the warning marks at the right edge. */
export const incoming = (setup: DefenseSetup, st: DefenseState, p: number) => setup.ghosts.filter((g) => !st.outcome[g.id] && st.x[g.id] === undefined && p >= g.at - WARNING && p < g.at)
export const lanternsOut = (setup: DefenseSetup, st: DefenseState, p: number) => setup.lanterns.filter((l) => !st.collected.includes(l.id) && p >= l.at && p < l.at + l.life)

export type PlaceResult = 'placed' | 'occupied' | 'poor' | 'recharging' | 'outside'
/** Plant a packet on a tile. */
export function place(setup: DefenseSetup, st: DefenseState, item: string, row: number, col: number, p: number): { state: DefenseState; result: PlaceResult } {
  if (!setup.tray.includes(item) || row < 0 || row >= ROWS || col < 0 || col >= COLS) return { state: st, result: 'outside' }
  if (wardAt(st, row, col)) return { state: st, result: 'occupied' }
  if ((st.ready[item] ?? 0) > p) return { state: st, result: 'recharging' }
  const cost = costOf(item)
  if (st.prep < cost) return { state: st, result: 'poor' }
  return {
    state: {
      ...st,
      prep: st.prep - cost,
      wards: [...st.wards, { item, row, col, charges: isDecoy(item) ? 1 : WARD_CHARGES }],
      ready: { ...st.ready, [item]: p + RECHARGE },
      decoysUsed: isDecoy(item) && !st.decoysUsed.includes(item) ? [...st.decoysUsed, item] : st.decoysUsed,
    },
    result: 'placed',
  }
}

export function collect(setup: DefenseSetup, st: DefenseState, id: number, p: number): DefenseState {
  const l = setup.lanterns.find((x) => x.id === id)
  if (!l || st.collected.includes(id) || p < l.at || p >= l.at + l.life) return st
  return { ...st, collected: [...st.collected, id], prep: st.prep + LANTERN_PREP }
}

export interface StepEvents {
  banished: { ghost: Ghost; item: string }[]
  knocked: { ghost: Ghost; item: string }[]
  through: Ghost[]
}

/**
 * Move the yard from st.p to p (never backwards). Steps are cut into small slices so a ghost never
 * jumps over a ward, whatever the frame rate.
 */
export function step(setup: DefenseSetup, st: DefenseState, p: number): { state: DefenseState; events: StepEvents } {
  const events: StepEvents = { banished: [], knocked: [], through: [] }
  if (!(p > st.p)) return { state: st, events }
  const SLICE = 0.002
  let s: DefenseState = { ...st, x: { ...st.x }, slow: { ...st.slow }, outcome: { ...st.outcome }, ended: { ...st.ended }, wards: st.wards.map((w) => ({ ...w })), used: [...st.used] }
  let t = st.p
  while (t < p) {
    const dt = Math.min(SLICE, p - t)
    t += dt
    s.prep += setup.settings.prepPerRun * dt
    for (const g of setup.ghosts) {
      if (s.outcome[g.id]) continue
      if (s.x[g.id] === undefined) {
        if (t >= g.at) s.x[g.id] = COLS
        else continue
      }
      const speed = (COLS / g.travel) * ((s.slow[g.id] ?? 0) > t ? 0.4 : 1)
      const before = s.x[g.id]
      const after = before - speed * dt
      s.x[g.id] = after
      // A ward meets a ghost while the ghost's front is inside the ward's tile, so a ward planted on
      // the tile the ghost is walking through still works. The test is an overlap of the distance
      // walked in this slice with the tile, so no slice size can skip a ward.
      const w = s.wards.find((x) => x.row === g.row && x.charges > 0 && before > x.col && after <= x.col + 1)
      if (w) {
        if (COUNTERS[g.kind] === w.item) {
          s.outcome[g.id] = 'banished'
          s.ended[g.id] = { p: t, x: after }
          w.charges -= 1
          if (!s.used.includes(w.item)) s.used.push(w.item)
          events.banished.push({ ghost: g, item: w.item })
        } else {
          w.charges = 0
          s.wrong += 1
          s.slow[g.id] = t + 0.02
          events.knocked.push({ ghost: g, item: w.item })
        }
        s.wards = s.wards.filter((x) => x.charges > 0)
      }
      if (!s.outcome[g.id] && s.x[g.id] <= 0) {
        s.outcome[g.id] = 'through'
        s.ended[g.id] = { p: t, x: 0 }
        events.through.push(g)
      }
    }
  }
  s = { ...s, p }
  return { state: s, events }
}

export const tally = (setup: DefenseSetup, st: DefenseState) => {
  const vals = setup.ghosts.map((g) => st.outcome[g.id])
  return { total: setup.ghosts.length, banished: vals.filter((v) => v === 'banished').length, through: vals.filter((v) => v === 'through').length }
}
