import { createContext, useContext } from 'react'
import type { EmergencyCard, HouseholdProfile, LatLon, Lang, Plan, Stage } from '../core/types'
import type { Key } from '../i18n'

export type Screen = 'start' | 'questions' | 'replay' | 'plan' | 'survived'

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
}

export const Ctx = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}
