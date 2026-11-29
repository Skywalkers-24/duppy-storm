import { createContext, useContext } from 'react'
import type { EmergencyCard, HouseholdProfile, LatLon, Lang, Plan, Stage } from '../core/types'
import type { Key } from '../i18n'
import type { Badge, Difficulty, RunRecord } from '../core/game'

export type Screen = 'intro' | 'start' | 'questions' | 'replay' | 'plan' | 'survived'

export interface Persisted {
  lang: Lang
  calm: boolean
  placeId: string
  custom: LatLon | null
  stormId: string
  profile: HouseholdProfile
  ticked: string[]
  hasPlan: boolean
  largeText: boolean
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
  resetPacked: () => void
  /** Dread value sampled through the replay (about 100 points), for the results chart. */
  history: number[]
  setHistory: (h: number[]) => void
  /** Replay progress (0..1) at which the player packed an item. */
  packMarks: number[]
  addPackMark: (p: number) => void
  /** The last finished (or abandoned) run, for the results screen. */
  run: RunRecord | null
  setRun: (r: RunRecord | null) => void
}

export const Ctx = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}
