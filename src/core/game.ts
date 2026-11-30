import type { Meters, ShelterChoice } from './night'
import type { Plan, TimelineStep } from './types'

/* ------------------------------------------------------------------ */
/* Difficulty                                                          */
/* ------------------------------------------------------------------ */

export type Difficulty = 'easy' | 'normal' | 'hard'

export interface DifficultySettings {
  /** Default replay length in seconds (the ?replaySeconds URL parameter overrides it). */
  seconds: number
  /** Bag slots. Infinity means no limit. */
  slots: number
  /** Useless items mixed into the packing grid. */
  decoys: number
  /** Myth options added to each decision card. */
  mythsPerCard: number
  /** Surprise events during the storm. */
  events: number
}

export const DIFFICULTIES: Record<Difficulty, DifficultySettings> = {
  easy: { seconds: 55, slots: 10, decoys: 3, mythsPerCard: 1, events: 1 },
  normal: { seconds: 42, slots: 8, decoys: 6, mythsPerCard: 1, events: 2 },
  hard: { seconds: 30, slots: 6, decoys: 6, mythsPerCard: 2, events: 3 },
}

/* ------------------------------------------------------------------ */
/* Seeded random numbers, so a run can be replayed and tested          */
/* ------------------------------------------------------------------ */

/** mulberry32: small, fast, deterministic. Returns numbers in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* ------------------------------------------------------------------ */
/* Myths: wrong choices on decision cards, each with an official source */
/* ------------------------------------------------------------------ */

export type Phase = 'before' | 'during' | 'after'

export interface Myth {
  id: string
  phase: Phase
  source: string
}

const READY = 'Ready.gov Hurricanes, https://www.ready.gov/hurricanes'

export const MYTHS: Myth[] = [
  { id: 'wait_and_see', phase: 'before', source: `${READY} ("Start preparing now"; supplies may be unavailable for days or weeks)` },
  { id: 'ignore_evacuation', phase: 'before', source: `${READY} (if officials tell you to evacuate, do so immediately)` },
  { id: 'drive_flood', phase: 'during', source: `${READY} (do not walk, swim or drive through flood waters; one foot of moving water can sweep a vehicle away)` },
  { id: 'attic', phase: 'during', source: `${READY} (do not climb into a closed attic; you may become trapped by rising water)` },
  { id: 'eye_outside', phase: 'during', source: 'NOAA Hurricane safety explained, https://www.noaa.gov/education/explainers/hurricane-safety-explained (the calm eye is surrounded by the eyewall, where winds are strongest)' },
  { id: 'generator_inside', phase: 'after', source: 'US CPSC, https://www.cpsc.gov (never run a portable generator indoors, even with doors or windows open)' },
  { id: 'wet_electrics', phase: 'after', source: `${READY} (do not touch electrical equipment if it is wet or if you are standing in water)` },
  { id: 'phone_calls', phase: 'after', source: `${READY} (save phone calls for emergencies; use text messages)` },
]

/** Right answers for the card after the storm passes (game only, not part of the printed plan). */
export const AFTER_STEPS: TimelineStep[] = [
  { id: 'after_text', hoursBefore: -3, priority: 'high' },
  { id: 'after_floodwater', hoursBefore: -3, priority: 'critical' },
  { id: 'after_neighbours', hoursBefore: -3, priority: 'normal' },
]

export const phaseOf = (hoursBefore: number): Phase => (hoursBefore < 0 ? 'after' : hoursBefore <= 12 ? 'during' : 'before')

/* ------------------------------------------------------------------ */
/* Decision cards                                                      */
/* ------------------------------------------------------------------ */

export interface DecisionCard {
  hoursBefore: number
  steps: TimelineStep[]
}

export interface CardOption {
  id: string
  kind: 'step' | 'myth'
}

/** Group the plan timeline (plus the after-storm card) into decision cards, earliest first. */
export function decisionCards(timeline: readonly TimelineStep[], includeAfter = false): DecisionCard[] {
  const byHour = new Map<number, TimelineStep[]>()
  for (const s of [...timeline, ...(includeAfter ? AFTER_STEPS : [])]) byHour.set(s.hoursBefore, [...(byHour.get(s.hoursBefore) ?? []), s])
  return [...byHour.entries()].sort((a, b) => b[0] - a[0]).map(([hoursBefore, steps]) => ({ hoursBefore, steps }))
}

/** The earliest unanswered card whose hour has been reached. */
export function dueCard(cards: readonly DecisionCard[], hoursToClosest: number, answered: readonly number[]): DecisionCard | undefined {
  const h = Number.isFinite(hoursToClosest) ? hoursToClosest : Infinity
  return cards.find((c) => !answered.includes(c.hoursBefore) && h <= c.hoursBefore)
}

export function nextCardHour(cards: readonly DecisionCard[], answered: readonly number[]): number | null {
  const c = cards.find((x) => !answered.includes(x.hoursBefore))
  return c ? c.hoursBefore : null
}

/** The options on one card: its real steps plus myths from the same phase, shuffled. */
export function cardOptions(card: DecisionCard, mythsPerCard: number, rand: () => number): CardOption[] {
  const pool = MYTHS.filter((m) => m.phase === phaseOf(card.hoursBefore))
  const myths = shuffle(pool, rand).slice(0, Math.max(0, Math.min(mythsPerCard, pool.length)))
  return shuffle([...card.steps.map((s) => ({ id: s.id, kind: 'step' as const })), ...myths.map((m) => ({ id: m.id, kind: 'myth' as const }))], rand)
}

/* ------------------------------------------------------------------ */
/* Decoys and surprise events                                          */
/* ------------------------------------------------------------------ */

/**
 * Things people grab that do not help in a storm night. The last four are tempting trade-offs:
 * a laptop dies with the power, frozen food spoils, and candles and a charcoal grill indoors are
 * fire and carbon-monoxide risks (Ready.gov Power Outages, https://www.ready.gov/power-outages).
 */
export const DECOYS = ['tv', 'game_console', 'perfume', 'glass_vase', 'garden_hose', 'hair_dryer', 'laptop', 'frozen_food', 'candles', 'charcoal_grill'] as const

/** Decoys with their own reason on the results screen (the rest share one). */
export const DECOY_REASONS: readonly string[] = ['laptop', 'frozen_food', 'candles', 'charcoal_grill']

export interface StormEvent {
  id: string
  /** Kit item that handles it. */
  needs: string
  /** When it happens, in hours to closest approach. */
  atHours: number
}

const EVENT_POOL: { id: string; needs: string }[] = [
  { id: 'power_out', needs: 'flashlights' },
  { id: 'water_off', needs: 'water' },
  { id: 'cut_hand', needs: 'first_aid' },
  { id: 'phone_dying', needs: 'power_bank' },
  { id: 'need_news', needs: 'radio' },
  { id: 'shop_cash_only', needs: 'cash' },
]

/** Pick `count` distinct events that can be handled by an item in this plan, at distinct hours between 18 h before and 6 h after. */
export function pickEvents(plan: Plan, count: number, rand: () => number): StormEvent[] {
  const ids = new Set(plan.kit.map((k) => k.id))
  const pool = shuffle(EVENT_POOL.filter((e) => ids.has(e.needs)), rand).slice(0, Math.max(0, count))
  const hours = shuffle([16, 10, 4, 1, -2, -5], rand).slice(0, pool.length).sort((a, b) => b - a)
  return pool.map((e, i) => ({ ...e, atHours: hours[i] }))
}

/* ------------------------------------------------------------------ */
/* Score and badges                                                    */
/* ------------------------------------------------------------------ */

export type Grade = 'ready' | 'shaken' | 'caught'

export interface RunRecord {
  difficulty: Difficulty
  stormId: string
  criticalTotal: number
  criticalPacked: number
  stepsShown: number
  stepsChosen: number
  mythsShown: number
  mythsPicked: string[]
  eventsTotal: number
  eventsHandled: number
  decoysPacked: number
  finished: boolean
  /** Whether the shelter-or-evacuate answer matched the plan (absent when it never came up). */
  shelterRight?: boolean
}

export interface ScoreBreakdown {
  packing: number
  steps: number
  myths: number
  events: number
  decoys: number
  /** -10 for the wrong shelter-or-evacuate answer, otherwise 0. */
  shelter: number
  score: number
  grade: Grade
}

const ratio = (done: number, total: number) => {
  const t = Number.isFinite(total) ? Math.max(0, total) : 0
  const d = Number.isFinite(done) ? Math.min(Math.max(0, done), t) : 0
  return t === 0 ? 1 : d / t
}

/** 40 packing + 30 plan steps + 15 avoiding myths + 15 surprise events, minus 3 per decoy and 10 for a wrong shelter answer. Clamped to 0..100. */
export function scoreRecord(r: RunRecord): ScoreBreakdown {
  const packing = Math.round(40 * ratio(r.criticalPacked, r.criticalTotal))
  const steps = Math.round(30 * ratio(r.stepsChosen, r.stepsShown))
  const myths = Math.round(15 * (1 - ratio(r.mythsPicked.length, r.mythsShown)) + (r.mythsShown === 0 ? 15 : 0))
  const events = Math.round(15 * ratio(r.eventsHandled, r.eventsTotal))
  const decoys = -3 * Math.max(0, Math.floor(Number.isFinite(r.decoysPacked) ? r.decoysPacked : 0))
  const shelter = r.shelterRight === false ? -10 : 0
  const score = Math.max(0, Math.min(100, packing + steps + myths + events + decoys + shelter))
  return { packing, steps, myths, events, decoys, shelter, score, grade: score >= 80 ? 'ready' : score >= 50 ? 'shaken' : 'caught' }
}

/** Kept for the simple score shown without game data. */
export function scoreRun(r: { criticalTotal: number; criticalPacked: number; stepsTotal: number; stepsDone: number }): { score: number; grade: Grade } {
  const score = Math.round(60 * ratio(r.criticalPacked, r.criticalTotal) + 40 * ratio(r.stepsDone, r.stepsTotal))
  return { score, grade: score >= 80 ? 'ready' : score >= 50 ? 'shaken' : 'caught' }
}

export const BADGES = ['first_night', 'ready', 'duppy_hard', 'myth_buster', 'lights_on', 'travel_light', 'five_storms'] as const
export type Badge = (typeof BADGES)[number]

/** Badges earned by this run, given which storms were already finished before it. */
export function earnedBadges(r: RunRecord, stormsFinishedBefore: readonly string[], allStormIds: readonly string[]): Badge[] {
  if (!r.finished) return []
  const s = scoreRecord(r)
  const done = new Set([...stormsFinishedBefore, r.stormId])
  const out: Badge[] = ['first_night']
  if (s.grade === 'ready') out.push('ready')
  if (s.grade === 'ready' && r.difficulty === 'hard') out.push('duppy_hard')
  if (r.mythsShown >= 2 && r.mythsPicked.length === 0) out.push('myth_buster')
  if (r.eventsTotal > 0 && r.eventsHandled === r.eventsTotal) out.push('lights_on')
  if (r.difficulty === 'hard' && r.decoysPacked === 0 && r.criticalPacked >= r.criticalTotal) out.push('travel_light')
  if (allStormIds.length > 0 && allStormIds.every((id) => done.has(id))) out.push('five_storms')
  return out
}

export const bestKey = (stormId: string, difficulty: Difficulty) => `${stormId}:${difficulty}`

/** What the results screen shows: the record plus what was new this time. */
export interface RunResult extends RunRecord {
  newBadges: Badge[]
  newBest: boolean
  /** Plan steps the player did not choose (or never reached). */
  skippedSteps: string[]
  /** Decoys that were in the bag at the end. */
  decoyIds?: string[]
  shelterChoice?: ShelterChoice | null
  /** The four meters when the run ended. */
  finalMeters?: Meters
}

export type GameId = 'night' | 'bag' | 'flood'
