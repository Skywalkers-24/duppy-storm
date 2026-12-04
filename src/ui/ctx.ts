import { createContext, useContext } from 'react'
import type { EmergencyCard, HouseholdProfile, LatLon, Lang, Plan, Stage } from '../core/types'
import type { Key } from '../i18n'
import type { Badge, Difficulty, GameId, RunResult } from '../core/game'

export type Screen = 'intro' | 'start' | 'games' | 'questions' | 'replay' | 'bag' | 'flood' | 'plan' | 'survived'

export interface Persisted {
  lang: Lang
  calm: boolean
  /** The header Sound switch. Audio still waits for a tap (browser rule). */
  sound: boolean
  placeId: string
  custom: LatLon | null
  /** Place name for the custom location (OpenStreetMap), if it could be looked up. */
  customName: string | null
  stormId: string
  profile: HouseholdProfile
  ticked: string[]
  hasPlan: boolean
  card: EmergencyCard
  difficulty: Difficulty
  /** Best storm score per 'stormId:difficulty'. */
  best: Record<string, number>
  badges: Badge[]
  stormsDone: string[]
}

export interface AppCtx extends Persisted {
  screen: Screen
  go: (s: Screen) => void
  t: (k: Key, vars?: Record<string, string | number>) => string
  set: (patch: Partial<Persisted>) => void
  plan: Plan
  user: LatLon
  placeName: string
  toggleTick: (id: string) => void
  stage: Stage
  setStage: (s: Stage) => void
  /** Items the player packed during the storm game (not saved). */
  packed: string[]
  togglePacked: (id: string) => void
  /** Add kit items (Duppy Defense: stopping a ghost with the right item packs that item). */
  addPacked: (ids: string[]) => void
  resetPacked: () => void
  /** Keep only these packed items (evacuating halves the bag). */
  trimPacked: (keep: string[]) => void
  /** Storm ids open on the ladder. */
  openStorms: Set<string>
  /** Dread value sampled through the replay (about 100 points), for the results chart. */
  history: number[]
  setHistory: (h: number[]) => void
  /** Replay progress (0..1) at which the player packed an item. */
  packMarks: number[]
  addPackMark: (p: number) => void
  /** The last finished (or abandoned) run, for the results screen. */
  run: RunResult | null
  /** Which game the household screen leads to. */
  nextGame: GameId
  setNextGame: (g: GameId) => void
  /** Save a finished game's result: best score per key and any new badges. Returns true for a new best. */
  saveResult: (bestKeyName: string, score: number, badges?: Badge[], stormDone?: string) => boolean
  setRun: (r: RunResult | null) => void
}

export const Ctx = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}
