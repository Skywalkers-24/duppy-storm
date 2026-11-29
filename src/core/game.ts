import type { TimelineStep } from './types'

/** One decision moment in the replay: every plan step due at the same hour, asked together. */
export interface DecisionCard {
  hoursBefore: number
  steps: TimelineStep[]
}

/** Group the plan timeline into decision cards, earliest first (most hours before landfall). */
export function decisionCards(timeline: readonly TimelineStep[]): DecisionCard[] {
  const byHour = new Map<number, TimelineStep[]>()
  for (const s of timeline) byHour.set(s.hoursBefore, [...(byHour.get(s.hoursBefore) ?? []), s])
  return [...byHour.entries()].sort((a, b) => b[0] - a[0]).map(([hoursBefore, steps]) => ({ hoursBefore, steps }))
}

/**
 * The card the player must answer now: the earliest card not yet answered whose hour has been reached
 * (hours to closest approach at or below its hoursBefore). Undefined when nothing is due.
 */
export function dueCard(cards: readonly DecisionCard[], hoursToClosest: number, answered: readonly number[]): DecisionCard | undefined {
  const h = Number.isFinite(hoursToClosest) ? hoursToClosest : Infinity
  return cards.find((c) => !answered.includes(c.hoursBefore) && h <= c.hoursBefore)
}

/** The hour of the next card still to come (for pausing exactly when it is due), or null. */
export function nextCardHour(cards: readonly DecisionCard[], answered: readonly number[]): number | null {
  const c = cards.find((x) => !answered.includes(x.hoursBefore))
  return c ? c.hoursBefore : null
}

export type Grade = 'ready' | 'shaken' | 'caught'

/** Storm score 0..100: 60% from critical items packed, 40% from plan steps done on time. */
export function scoreRun(r: { criticalTotal: number; criticalPacked: number; stepsTotal: number; stepsDone: number }): { score: number; grade: Grade } {
  const ratio = (done: number, total: number) => {
    const t = Number.isFinite(total) ? Math.max(0, total) : 0
    const d = Number.isFinite(done) ? Math.min(Math.max(0, done), t) : 0
    return t === 0 ? 1 : d / t
  }
  const score = Math.round(60 * ratio(r.criticalPacked, r.criticalTotal) + 40 * ratio(r.stepsDone, r.stepsTotal))
  return { score, grade: score >= 80 ? 'ready' : score >= 50 ? 'shaken' : 'caught' }
}
