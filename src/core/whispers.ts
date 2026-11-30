import type { Difficulty } from './game'
import { MYTHS, shuffle } from './game'

/** Duppy Whispers: the duppy whispers a piece of storm advice. Truth or trap? Every answer has an official source. */

export interface Whisper {
  id: string
  truth: boolean
  source: string
}

const READY = 'Ready.gov Hurricanes, https://www.ready.gov/hurricanes'
const KIT = 'Ready.gov Build a Kit, https://www.ready.gov/kit'

export const TRUTHS: Whisper[] = [
  { id: 'water_gallon', truth: true, source: `${KIT} (one gallon per person per day for several days)` },
  { id: 'interior_room', truth: true, source: `${READY} (take refuge in a storm shelter or an interior room for high winds)` },
  { id: 'six_inches', truth: true, source: `${READY} (six inches of fast-moving water can knock you down)` },
  { id: 'surge_deadliest', truth: true, source: `${READY} (storm surge is historically the leading cause of hurricane deaths in the United States)` },
  { id: 'season_dates', truth: true, source: `${READY} (Atlantic hurricane season: June 1 to November 30)` },
  { id: 'text_not_call', truth: true, source: `${READY} (save phone calls for emergencies; use text messages)` },
  { id: 'charge_phone', truth: true, source: `${READY} (keep your phone charged and buy backup charging devices)` },
  { id: 'generator_outdoors', truth: true, source: 'NOAA, https://www.noaa.gov/use-caution-after-storms (only use generators outdoors, 20+ feet from your home)' },
  { id: 'check_neighbours', truth: true, source: `${READY} (check with neighbours and senior adults who may need help)` },
  { id: 'supplies_weeks', truth: true, source: `${READY} (you may not have access to supplies for days or even weeks)` },
  { id: 'highest_level', truth: true, source: `${READY} (go to the highest level if trapped by flooding; not a closed attic)` },
]

/** The traps reuse the myths from The Long Night, plus one more. */
export const TRAPS: Whisper[] = [
  ...MYTHS.map((m) => ({ id: m.id, truth: false, source: m.source })),
  { id: 'only_coast', truth: false, source: `${READY} (hurricanes are not just a coastal problem; rain, wind and flooding reach far inland)` },
]

export const WHISPERS: Whisper[] = [...TRUTHS, ...TRAPS]

export interface WhisperSettings {
  questions: number
  lives: number
  /** Seconds to answer each whisper; 0 means no limit. */
  seconds: number
}

export const WHISPER_SETTINGS: Record<Difficulty, WhisperSettings> = {
  easy: { questions: 8, lives: 4, seconds: 0 },
  normal: { questions: 10, lives: 3, seconds: 12 },
  hard: { questions: 12, lives: 2, seconds: 7 },
}

/** Pick `n` different whispers, about half truths and half traps, in a shuffled order. */
export function pickWhispers(n: number, rand: () => number): Whisper[] {
  const count = Math.max(0, Math.min(n, WHISPERS.length))
  // Half and half when both pools allow it; otherwise top up from the bigger pool.
  let nTruth = Math.min(Math.ceil(count / 2), TRUTHS.length)
  const nTrap = Math.min(count - nTruth, TRAPS.length)
  nTruth = Math.min(count - nTrap, TRUTHS.length)
  const truths = shuffle(TRUTHS, rand).slice(0, nTruth)
  const traps = shuffle(TRAPS, rand).slice(0, nTrap)
  return shuffle([...truths, ...traps], rand)
}

export interface WhisperAnswer {
  id: string
  /** null when the time ran out. */
  saidTruth: boolean | null
}

export function isCorrect(w: Whisper, a: WhisperAnswer): boolean {
  return a.saidTruth !== null && a.saidTruth === w.truth
}

/** Score 0..100 from the share of right answers; the run ends early when lives run out. */
export function scoreWhispers(asked: readonly Whisper[], answers: readonly WhisperAnswer[], lives: number) {
  let right = 0
  let wrong = 0
  let best = 0
  let streak = 0
  for (let i = 0; i < answers.length && i < asked.length; i++) {
    if (isCorrect(asked[i], answers[i])) {
      right++
      streak++
      best = Math.max(best, streak)
    } else {
      wrong++
      streak = 0
    }
  }
  const out = wrong >= lives
  return { right, wrong, bestStreak: best, livesLeft: Math.max(0, lives - wrong), out, score: asked.length === 0 ? 0 : Math.round((100 * right) / asked.length) }
}
