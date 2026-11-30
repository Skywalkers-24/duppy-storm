import type { Difficulty } from './game'
import { DECOYS, shuffle } from './game'
import type { Plan, Priority } from './types'

/** Midnight Grab: items flash in cupboard doors in the dark; grab what matters, leave what does not. */

export interface GrabSettings {
  seconds: number
  doors: number
  /** How long an item stays visible, in ms. */
  visibleMs: number
  /** Time between new items, in ms. */
  gapMs: number
  /** Share of spawns that are useless decoys (0..1). */
  decoyShare: number
}

export const GRAB_SETTINGS: Record<Difficulty, GrabSettings> = {
  easy: { seconds: 40, doors: 6, visibleMs: 2300, gapMs: 950, decoyShare: 0.25 },
  normal: { seconds: 35, doors: 9, visibleMs: 1600, gapMs: 720, decoyShare: 0.35 },
  hard: { seconds: 30, doors: 9, visibleMs: 1100, gapMs: 520, decoyShare: 0.45 },
}

export interface GrabItem {
  id: string
  kind: 'kit' | 'decoy'
  priority?: Priority
}

export interface GrabSpawn {
  index: number
  item: GrabItem
  door: number
  atMs: number
  visibleMs: number
}

/**
 * Build the whole round up front (pure, seeded). Every critical item appears at least once,
 * no door shows two items at the same time, and everything is visible before the round ends.
 */
export function buildGrabRound(plan: Plan, difficulty: Difficulty, rand: () => number): GrabSpawn[] {
  const s = GRAB_SETTINGS[difficulty]
  const total = s.seconds * 1000
  const useful = plan.kit.filter((k) => k.priority !== 'normal').map((k) => ({ id: k.id, kind: 'kit' as const, priority: k.priority }))
  const critical = useful.filter((k) => k.priority === 'critical')
  const decoys = DECOYS.map((id) => ({ id, kind: 'decoy' as const }))
  const doorFree = new Array<number>(s.doors).fill(0)
  const out: GrabSpawn[] = []
  const mustShow = shuffle(critical, rand)
  for (let t = 400; t + s.visibleMs <= total; t += s.gapMs) {
    const free = doorFree.map((f, i) => (f <= t ? i : -1)).filter((i) => i >= 0)
    if (free.length === 0) continue
    // Show each critical item once in the first half, then mix freely.
    let item: GrabItem
    if (mustShow.length > 0 && (t > total / 2 || rand() < 0.5)) item = mustShow.shift() as GrabItem
    else if (rand() < s.decoyShare) item = decoys[Math.floor(rand() * decoys.length)]
    else item = useful[Math.floor(rand() * useful.length)] ?? decoys[0]
    const door = free[Math.floor(rand() * free.length)]
    doorFree[door] = t + s.visibleMs + 150
    out.push({ index: out.length, item, door, atMs: t, visibleMs: s.visibleMs })
  }
  return out
}

export interface GrabResult {
  criticalTotal: number
  criticalGrabbed: number
  highTotal: number
  highGrabbed: number
  decoysGrabbed: number
  score: number
}

/** 70 for critical items, 30 for important ones (each counted once), minus 5 per decoy grabbed. */
export function scoreGrab(plan: Plan, spawns: readonly GrabSpawn[], grabbed: readonly number[]): GrabResult {
  const taken = spawns.filter((s) => grabbed.includes(s.index))
  const ids = new Set(taken.filter((s) => s.item.kind === 'kit').map((s) => s.item.id))
  const critical = plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id)
  const high = plan.kit.filter((k) => k.priority === 'high').map((k) => k.id)
  const criticalGrabbed = critical.filter((id) => ids.has(id)).length
  const highGrabbed = high.filter((id) => ids.has(id)).length
  const decoysGrabbed = taken.filter((s) => s.item.kind === 'decoy').length
  const part = (d: number, t: number) => (t === 0 ? 1 : d / t)
  const raw = 70 * part(criticalGrabbed, critical.length) + 30 * part(highGrabbed, high.length) - 5 * decoysGrabbed
  return {
    criticalTotal: critical.length,
    criticalGrabbed,
    highTotal: high.length,
    highGrabbed,
    decoysGrabbed,
    score: Math.max(0, Math.min(100, Math.round(raw))),
  }
}
