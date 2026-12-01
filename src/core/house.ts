import type { Difficulty } from './game'
import { shuffle } from './game'
import type { Meters, ShelterChoice } from './night'
import type { HouseholdProfile, Plan } from './types'

/*
 * Hold the House: the household's people are workers, every preparation task costs hours, and
 * shops, water, power and safe outdoor work stop at fixed hours before the storm. Pure and seeded.
 *
 * Every hour and multiplier here is a GAME assumption that sets the pace (safety.md rule 9).
 * The tasks themselves come from the plan and from Ready.gov (https://www.ready.gov/kit,
 * https://www.ready.gov/hurricanes, https://www.ready.gov/power-outages).
 */

export type WorkerKind = 'adult' | 'older' | 'child'
export interface Worker {
  id: string
  kind: WorkerKind
  speed: number
}
export type Effort = 'light' | 'normal' | 'heavy'
export type LockKind = 'shop' | 'outdoor' | 'water' | 'power'
export type MeterBoost = Partial<Meters>

export interface HouseTask {
  id: string
  /** Work-hours at speed 1, already scaled to the storm window, household and difficulty. */
  hours: number
  effort: Effort
  lock: LockKind | null
  /** Kit ids the task provides when done. */
  gives: string[]
  boost: MeterBoost
  /** Gives at least one must-have kit item. */
  critical: boolean
  /** Protects the house; closes when the household evacuates. */
  home: boolean
  trap: boolean
}
export interface HouseSetup {
  workers: Worker[]
  tasks: HouseTask[]
  windowHours: number
}
export interface Job {
  task: string
  worker: string
  /** Work-hours for this attempt, fixed when it starts (a late shop trip stays slow). */
  work: number
}
export interface HouseState {
  jobs: Job[]
  done: string[]
  failed: string[]
  /** Work finished per task, 0..1. Kept when a task is stopped. */
  progress: Record<string, number>
}
export type StartError = 'busy' | 'locked' | 'done' | 'evacuated' | 'unknown'

/** Storm hours at which each kind of task stops (game assumptions). */
export const LOCK_HOURS: Record<LockKind, number> = { shop: 24, outdoor: 12, water: 10, power: 6 }
export const LOCK_ORDER: (LockKind | null)[] = ['shop', 'outdoor', 'water', 'power', null]

/** Base hours in the table are multiplied by this (one place to tune the pace). */
export const WORK_UNIT = 3
export const SPEED: Record<WorkerKind, number> = { adult: 1, older: 0.6, child: 0.5 }
/** Work-time multiplier per difficulty. */
export const HOUSE_DIFFICULTY: Record<Difficulty, { factor: number; traps: number }> = {
  easy: { factor: 0.55, traps: 1 },
  normal: { factor: 0.95, traps: 3 },
  hard: { factor: 1.25, traps: 4 },
}

interface Def {
  id: string
  base: number
  effort: Effort
  lock: LockKind | null
  gives?: string[]
  boost?: MeterBoost
  home?: boolean
  trap?: boolean
}

const BASE: Def[] = [
  { id: 'shop_food', base: 4, effort: 'normal', lock: 'shop', gives: ['food', 'can_opener', 'mess_kit'] },
  { id: 'hardware', base: 4, effort: 'normal', lock: 'shop', gives: ['flashlights', 'batteries', 'plastic_tape', 'matches', 'whistle', 'wrench', 'fire_extinguisher'] },
  { id: 'pharmacy', base: 3, effort: 'normal', lock: 'shop', gives: ['first_aid', 'sanitation', 'hygiene', 'dust_masks', 'spare_glasses', 'medicine', 'cold_chain'] },
  { id: 'shutters', base: 6, effort: 'heavy', lock: 'outdoor', boost: { shelter: 14 }, home: true },
  { id: 'outdoor', base: 2, effort: 'normal', lock: 'outdoor', boost: { shelter: 6 }, home: true },
  { id: 'drains', base: 2, effort: 'normal', lock: 'outdoor', boost: { shelter: 5 }, home: true },
  { id: 'fill_water', base: 1.5, effort: 'light', lock: 'water', gives: ['water'] },
  { id: 'cash', base: 1.5, effort: 'normal', lock: 'power', gives: ['cash'] },
  { id: 'charge', base: 1, effort: 'light', lock: 'power', gives: ['power_bank'] },
  { id: 'radio', base: 0.5, effort: 'light', lock: null, gives: ['radio'] },
  { id: 'bedding', base: 1.5, effort: 'light', lock: null, gives: ['blankets', 'clothes', 'maps', 'paper_pencil'] },
  { id: 'documents', base: 1, effort: 'light', lock: null, boost: { morale: 6 } },
  { id: 'safe_room', base: 1.5, effort: 'light', lock: null, boost: { shelter: 8 }, home: true },
  { id: 'neighbour', base: 1.5, effort: 'light', lock: null, boost: { morale: 10 } },
]
const OPTIONAL: { when: (p: HouseholdProfile) => boolean; def: Def }[] = [
  { when: (p) => p.babies > 0, def: { id: 'baby', base: 2, effort: 'normal', lock: 'shop', gives: ['baby_supplies'] } },
  { when: (p) => p.pets > 0, def: { id: 'pets', base: 2, effort: 'normal', lock: 'shop', gives: ['pet_food', 'pet_water', 'pet_carrier'] } },
  { when: (p) => p.mobilityNeeds, def: { id: 'mobility', base: 2, effort: 'normal', lock: 'shop', gives: ['mobility_backup'] } },
  { when: (p) => p.hasVehicle, def: { id: 'fuel', base: 1.5, effort: 'normal', lock: 'shop', boost: { morale: 4 } } },
]
/** Tempting tasks that waste the hours (Ready.gov Power Outages; results explain each one). */
export const TRAPS: Def[] = [
  { id: 'frozen_food', base: 2, effort: 'normal', lock: 'shop', trap: true },
  { id: 'candles', base: 1.5, effort: 'normal', lock: 'shop', trap: true },
  { id: 'charcoal_grill', base: 1, effort: 'normal', lock: null, trap: true },
  { id: 'laptop', base: 1.5, effort: 'light', lock: 'power', trap: true },
]
export const TASK_EMOJI: Record<string, string> = {
  shop_food: '🥫', hardware: '🔦', pharmacy: '💊', shutters: '🪟', outdoor: '🪑', drains: '🌧️', fill_water: '🚰', cash: '💵',
  charge: '🔋', radio: '📻', bedding: '🛏️', documents: '📄', safe_room: '🚪', neighbour: '🏘️', baby: '🍼', pets: '🐾',
  mobility: '♿', fuel: '⛽', frozen_food: '🧊', candles: '🕯️', charcoal_grill: '🔥', laptop: '💻',
}

const fin = (n: number, d = 0) => (Number.isFinite(n) ? n : d)

/** Workers: up to 3 adults, 1 older adult and 1 child helper; at least one worker. */
export function workersFor(p: HouseholdProfile): Worker[] {
  const out: Worker[] = []
  const n = (v: number, max: number) => Math.max(0, Math.min(max, Math.floor(fin(v))))
  for (let i = 0; i < n(p.adults, 3); i++) out.push({ id: `adult${i + 1}`, kind: 'adult', speed: SPEED.adult })
  if (n(p.olderAdults, 1)) out.push({ id: 'older1', kind: 'older', speed: SPEED.older })
  if (n(p.children, 1)) out.push({ id: 'child1', kind: 'child', speed: SPEED.child })
  if (out.length === 0) out.push({ id: 'adult1', kind: 'adult', speed: SPEED.adult })
  return out
}

/** Work grows with the hours the storm leaves before outdoor work stops (12 h), so every storm is about as tight. 1 at a 48 h storm. */
export const windowScale = (windowHours: number) => Math.max(0.6, Math.min(2.2, (fin(windowHours, 48) - LOCK_HOURS.outdoor) / 36))

export function setupHouse(plan: Pick<Plan, 'kit'>, p: HouseholdProfile, difficulty: Difficulty, windowHours: number, rand: () => number): HouseSetup {
  const d = HOUSE_DIFFICULTY[difficulty] ?? HOUSE_DIFFICULTY.normal
  const scale = windowScale(windowHours) * d.factor
  const kitIds = new Set(plan.kit.map((k) => k.id))
  const critIds = new Set(plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id))
  const traps = shuffle(TRAPS, rand).slice(0, d.traps)
  const defs = [...BASE, ...OPTIONAL.filter((o) => o.when(p)).map((o) => o.def), ...traps]
  const workers = workersFor(p)
  // A bigger team has a bigger household to look after: each job grows with the speed of the people who may
  // do it, so a lone grandparent and a family of six face about the same squeeze.
  const team = (effort: Effort) => {
    const rule = (w: Worker) => (effort === 'light' ? true : effort === 'heavy' ? w.kind === 'adult' : w.kind !== 'child')
    const able = workers.some(rule) ? workers.filter(rule) : workers
    return Math.max(0.25, Math.min(1.5, able.reduce((n, w) => n + w.speed, 0) / 2))
  }
  const tasks = defs.map<HouseTask>((def) => {
    const gives = (def.gives ?? []).filter((id) => kitIds.has(id))
    return {
      id: def.id,
      hours: Math.round(def.base * WORK_UNIT * scale * team(def.effort) * 10) / 10,
      effort: def.effort,
      lock: def.lock,
      gives,
      boost: def.boost ?? {},
      critical: gives.some((id) => critIds.has(id)),
      home: def.home === true,
      trap: def.trap === true,
    }
  })
  // Stable order: by lock (earliest to close first), then a seeded shuffle inside each group so traps blend in.
  const order = new Map(shuffle(tasks.map((t) => t.id), rand).map((id, i) => [id, i]))
  tasks.sort((a, b) => LOCK_ORDER.indexOf(a.lock) - LOCK_ORDER.indexOf(b.lock) || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  return { workers, tasks, windowHours: fin(windowHours, 48) }
}

export const emptyHouse = (): HouseState => ({ jobs: [], done: [], failed: [], progress: {} })
export const lockHour = (t: Pick<HouseTask, 'lock'>) => (t.lock ? LOCK_HOURS[t.lock] : -Infinity)
export const isLocked = (t: Pick<HouseTask, 'lock'>, hours: number) => fin(hours, 99) <= lockHour(t)

/** Queues grow and shelves empty as the storm nears: shop work takes longer after 36 h. Never shorter when started earlier. */
export function queueFactor(t: Pick<HouseTask, 'lock'>, hours: number): number {
  if (t.lock !== 'shop') return 1
  return 1 + Math.max(0, Math.min(1, (36 - fin(hours, 99)) / 24))
}

/** Who may do a task. If nobody in the household could, anyone may (a lone teenager still buys water). */
export function canDo(setup: HouseSetup, task: HouseTask, w: Worker): boolean {
  const rule = (x: Worker) => (task.effort === 'light' ? true : task.effort === 'heavy' ? x.kind === 'adult' : x.kind !== 'child')
  return setup.workers.some(rule) ? rule(w) : true
}

const busyIds = (s: HouseState) => new Set(s.jobs.map((j) => j.worker))

/** The fastest free worker allowed to do the task, or null. */
export function pickWorker(setup: HouseSetup, s: HouseState, task: HouseTask): Worker | null {
  const busy = busyIds(s)
  const free = setup.workers.filter((w) => !busy.has(w.id) && canDo(setup, task, w))
  return free.sort((a, b) => b.speed - a.speed)[0] ?? null
}

export function startTask(setup: HouseSetup, s: HouseState, id: string, hours: number, evacuated = false): { state: HouseState; error?: StartError; worker?: Worker } {
  const task = setup.tasks.find((t) => t.id === id)
  if (!task) return { state: s, error: 'unknown' }
  if (s.done.includes(id)) return { state: s, error: 'done' }
  if (s.jobs.some((j) => j.task === id)) return { state: s }
  if (evacuated && task.home) return { state: s, error: 'evacuated' }
  if (isLocked(task, hours) || s.failed.includes(id)) return { state: s, error: 'locked' }
  const w = pickWorker(setup, s, task)
  if (!w) return { state: s, error: 'busy' }
  return { state: { ...s, jobs: [...s.jobs, { task: id, worker: w.id, work: workFor(task, hours) }] }, worker: w }
}

/** Stop a task: the worker is free and the work done so far is kept. */
export function stopTask(s: HouseState, id: string): HouseState {
  return { ...s, jobs: s.jobs.filter((j) => j.task !== id) }
}

/** Effective work-hours for a task started at `hours`. */
export const workFor = (t: HouseTask, startHours: number) => t.hours * queueFactor(t, startHours)

/**
 * Move the clock from `fromH` to `toH` (storm hours count down). Exact for any step size:
 * each job finishes at the hour its remaining work runs out, unless its lock comes first.
 */
export function advance(setup: HouseSetup, s: HouseState, fromH: number, toH: number): { state: HouseState; finished: string[]; failed: string[] } {
  const from = fin(fromH, 0)
  const to = Math.min(from, fin(toH, from))
  if (s.jobs.length === 0 || to === from) return { state: s, finished: [], failed: [] }
  const finished: string[] = []
  const failed: string[] = []
  const jobs: Job[] = []
  const progress = { ...s.progress }
  for (const j of s.jobs) {
    const task = setup.tasks.find((t) => t.id === j.task)
    const w = setup.workers.find((x) => x.id === j.worker)
    if (!task || !w) continue
    const work = Math.max(0.01, j.work)
    const p0 = Math.max(0, Math.min(1, progress[task.id] ?? 0))
    const needH = ((1 - p0) * work) / Math.max(0.01, w.speed)
    const finishAt = from - needH
    const lock = lockHour(task)
    if (finishAt >= to && finishAt > lock) {
      progress[task.id] = 1
      finished.push(task.id)
    } else if (to <= lock) {
      // The lock came before the work was done: the shop shut, the grid went down.
      progress[task.id] = Math.min(1, p0 + ((from - lock) * w.speed) / work)
      failed.push(task.id)
    } else {
      progress[task.id] = Math.min(1, p0 + ((from - to) * w.speed) / work)
      jobs.push(j)
    }
  }
  return {
    state: { jobs, done: [...s.done, ...finished], failed: [...s.failed, ...failed], progress },
    finished,
    failed,
  }
}

/** Tasks that can never be started again: their lock has passed and they were not done. */
export function closeLocked(setup: HouseSetup, s: HouseState, hours: number): HouseState {
  const newly = setup.tasks.filter((t) => isLocked(t, hours) && !s.done.includes(t.id) && !s.failed.includes(t.id) && !s.jobs.some((j) => j.task === t.id))
  return newly.length ? { ...s, failed: [...s.failed, ...newly.map((t) => t.id)] } : s
}

export function provided(setup: HouseSetup, s: HouseState): string[] {
  return [...new Set(setup.tasks.filter((t) => s.done.includes(t.id)).flatMap((t) => t.gives))]
}

export function boosts(setup: HouseSetup, s: HouseState, evacuated = false): MeterBoost {
  const out: Required<MeterBoost> = { power: 0, supplies: 0, shelter: 0, morale: 0 }
  for (const t of setup.tasks)
    if (s.done.includes(t.id) && !(evacuated && t.home))
      for (const [k, v] of Object.entries(t.boost) as [keyof Meters, number][]) out[k] += Math.max(0, v)
  return out
}

export const trapsDone = (setup: HouseSetup, s: HouseState) => setup.tasks.filter((t) => t.trap && s.done.includes(t.id)).map((t) => t.id)

export interface ReportLine {
  id: string
  ok: boolean
}
/** What the storm tested when it reached the house. Consequences only; never blame. */
export function nightReport(setup: HouseSetup, s: HouseState, shelter: ShelterChoice | null): ReportLine[] {
  const done = (id: string) => s.done.includes(id)
  const kit = new Set(provided(setup, s))
  const home: ReportLine[] =
    shelter === 'go'
      ? [{ id: 'evacuated', ok: true }]
      : [
          { id: 'windows', ok: done('shutters') },
          { id: 'outdoor', ok: done('outdoor') },
          { id: 'drains', ok: done('drains') },
          { id: 'safe_room', ok: done('safe_room') },
        ]
  return [
    ...home,
    { id: 'water', ok: kit.has('water') },
    { id: 'food', ok: kit.has('food') },
    { id: 'light', ok: kit.has('flashlights') },
    { id: 'phones', ok: kit.has('power_bank') },
    { id: 'documents', ok: done('documents') },
    { id: 'neighbour', ok: done('neighbour') },
  ]
}
