import type { Difficulty } from './game'
import { DECOYS, shuffle } from './game'
import type { Plan } from './types'

/*
 * Grab & Go (replaces Duppy's Bag). The storm is minutes away. Things you own drift through the dark
 * house and fade. Tap to grab them into a bag with limited room before the time runs out.
 * Must-haves first; decoys waste room. Pure and seeded; times in seconds.
 */

export interface GrabSettings {
  seconds: number
  /** How long an item stays before it fades. */
  life: number
  slots: number
  decoys: number
  /** Must-haves appear this many times (a miss is not always the end). */
  repeats: number
}
export const GRAB_SETTINGS: Record<Difficulty, GrabSettings> = {
  easy: { seconds: 40, life: 4.2, slots: 12, decoys: 4, repeats: 2 },
  normal: { seconds: 34, life: 3.2, slots: 9, decoys: 6, repeats: 2 },
  hard: { seconds: 28, life: 2.5, slots: 7, decoys: 8, repeats: 1 },
}
/** Gentle mode: items stay this much longer. */
export const GENTLE_LIFE = 1.6
/** At most this many items float at once. */
export const MAX_ON_SCREEN = 4

export interface Floater {
  /** Unique per appearance. */
  key: number
  item: string
  kind: 'critical' | 'high' | 'normal' | 'decoy'
  /** Seconds after start. */
  at: number
  life: number
  /** Start position as a share of the field (0..1). */
  x: number
  y: number
  /** Drift over its life, as a share of the field. */
  dx: number
  dy: number
}
export interface GrabSetup {
  floaters: Floater[]
  slots: number
  seconds: number
  critical: string[]
  high: string[]
}

export function setupGrab(plan: Pick<Plan, 'kit'>, difficulty: Difficulty, rand: () => number, gentle = false): GrabSetup {
  const s = GRAB_SETTINGS[difficulty] ?? GRAB_SETTINGS.normal
  const life = s.life * (gentle ? GENTLE_LIFE : 1)
  const critical = plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id)
  const high = plan.kit.filter((k) => k.priority === 'high').map((k) => k.id)
  const normal = plan.kit.filter((k) => k.priority === 'normal').map((k) => k.id)
  // The bag always fits every must-have, plus a little room to choose.
  const slots = Math.max(s.slots, critical.length + 2)
  const pool: { item: string; kind: Floater['kind'] }[] = [
    ...Array.from({ length: s.repeats }, () => critical.map((item) => ({ item, kind: 'critical' as const }))).flat(),
    ...high.map((item) => ({ item, kind: 'high' as const })),
    ...shuffle(normal, rand).slice(0, 4).map((item) => ({ item, kind: 'normal' as const })),
    ...shuffle(DECOYS, rand).slice(0, s.decoys).map((item) => ({ item, kind: 'decoy' as const })),
  ]
  // First appearances of every must-have come in the first two thirds of the time, repeats later.
  const firsts = shuffle(pool.filter((x, i) => x.kind === 'critical' && pool.findIndex((y) => y.item === x.item) === i), rand)
  const rest = shuffle(pool.filter((x) => !firsts.includes(x)), rand)
  const order = interleave(firsts, rest)
  // Even spacing so no more than MAX_ON_SCREEN float at once, ending with time to grab the last one.
  const usable = Math.max(1, s.seconds - life * 0.6)
  const gap = Math.max(life / MAX_ON_SCREEN, usable / Math.max(1, order.length))
  const floaters: Floater[] = []
  order.forEach((o, i) => {
    const at = 0.6 + i * gap
    if (at + life * 0.6 > s.seconds) return
    floaters.push({
      key: i + 1,
      item: o.item,
      kind: o.kind,
      at: Math.round(at * 100) / 100,
      life,
      x: 0.08 + 0.74 * rand(),
      y: 0.12 + 0.62 * rand(),
      dx: (rand() - 0.5) * 0.16,
      dy: -0.06 - 0.08 * rand(),
    })
  })
  return { floaters, slots, seconds: s.seconds, critical, high }
}

function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = []
  const n = Math.max(a.length, b.length)
  for (let i = 0; i < n; i++) {
    if (i < a.length) out.push(a[i])
    if (i < b.length) out.push(b[i])
  }
  return out
}

/** Visible at time t (seconds): appeared, not faded, not grabbed. */
export const visibleAt = (setup: GrabSetup, grabbed: readonly number[], t: number) =>
  setup.floaters.filter((f) => !grabbed.includes(f.key) && t >= f.at && t < f.at + f.life)

/** Opacity and position of a floater at time t. Fades in fast, fades out over the last third. */
export function floaterView(f: Floater, t: number) {
  const k = Math.max(0, Math.min(1, (t - f.at) / f.life))
  const fade = k < 0.1 ? k / 0.1 : k > 0.67 ? Math.max(0, (1 - k) / 0.33) : 1
  return { x: f.x + f.dx * k, y: f.y + f.dy * k, opacity: fade, k }
}

export interface GrabState {
  /** Floater keys grabbed. */
  grabbed: number[]
  /** Distinct item ids in the bag, in grab order. */
  bag: string[]
}
export const emptyGrab = (): GrabState => ({ grabbed: [], bag: [] })

export type GrabResult = 'ok' | 'full' | 'gone' | 'again'
/** Grab a floater. Grabbing the same item twice takes no extra room. */
export function grab(setup: GrabSetup, st: GrabState, key: number, t: number): { state: GrabState; result: GrabResult } {
  const f = setup.floaters.find((x) => x.key === key)
  if (!f || st.grabbed.includes(key) || t < f.at || t >= f.at + f.life) return { state: st, result: 'gone' }
  if (st.bag.includes(f.item)) return { state: { ...st, grabbed: [...st.grabbed, key] }, result: 'again' }
  if (st.bag.length >= setup.slots) return { state: st, result: 'full' }
  return { state: { grabbed: [...st.grabbed, key], bag: [...st.bag, f.item] }, result: 'ok' }
}

export interface GrabScore {
  score: number
  criticalGot: number
  criticalTotal: number
  highGot: number
  highTotal: number
  decoys: string[]
  missing: string[]
}
/** 70 for must-haves + 30 for the useful extras, minus 6 per decoy. 0..100. */
export function scoreGrab(setup: GrabSetup, st: GrabState): GrabScore {
  const has = new Set(st.bag)
  const criticalGot = setup.critical.filter((id) => has.has(id)).length
  const highGot = setup.high.filter((id) => has.has(id)).length
  const decoys = st.bag.filter((id) => (DECOYS as readonly string[]).includes(id))
  const ratio = (a: number, b: number) => (b === 0 ? 1 : a / b)
  const raw = 70 * ratio(criticalGot, setup.critical.length) + 30 * ratio(highGot, setup.high.length) - 6 * decoys.length
  return {
    score: Math.max(0, Math.min(100, Math.round(raw))),
    criticalGot,
    criticalTotal: setup.critical.length,
    highGot,
    highTotal: setup.high.length,
    decoys,
    missing: setup.critical.filter((id) => !has.has(id)),
  }
}
