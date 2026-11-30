import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_PROFILE, generatePlan } from '../core/plan'
import { EMPTY_CARD, type Stage } from '../core/types'
import type { Badge, GameId, RunResult } from '../core/game'
import { PLACES } from '../data/locations'
import { RUNGS } from '../data/storms'
import { detectLang, translate } from '../i18n'
import { Ctx, type AppCtx, type Persisted, type Screen } from './ctx'
import { applyTheme } from './themes'
import { unlockedIds } from '../core/night'

/** `?unlock=1` opens every rung of the storm ladder (demos and tests). */
const unlockAll = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('unlock') === '1'


const KEY = 'duppy-storm.v1'

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function load(): Persisted {
  const fallback: Persisted = {
    lang: detectLang(),
    calm: prefersReducedMotion(),
    placeId: 'kingston',
    custom: null,
    customName: null,
    stormId: RUNGS[0]?.id ?? '',
    profile: DEFAULT_PROFILE,
    ticked: [],
    hasPlan: false,
    card: EMPTY_CARD,
    difficulty: 'normal',
    best: {},
    badges: [],
    stormsDone: [],
  }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fallback
    const saved = JSON.parse(raw) as Partial<Persisted>
    return { ...fallback, ...saved, card: { ...EMPTY_CARD, ...(saved.card ?? {}) } }
  } catch {
    return fallback
  }
}





const SCREEN_KEY = 'duppy.screen'

/**
 * The intro plays on every page load. With ?intro=0 a refresh returns to the
 * screen you were on (results fall back to the plan, because the game itself is not saved).
 * `?intro=0` skips the intro (tests, demos).
 */
function firstScreen(): Screen {
  try {
    const skip = new URLSearchParams(window.location.search).get('intro') === '0'
    // The intro opens the site on every page load; ?intro=0 skips it and restores the last screen.
    if (!skip) return 'intro'
    const saved = sessionStorage.getItem(SCREEN_KEY) as Screen | null
    const hasPlan = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Persisted>).hasPlan === true
    if (saved === 'survived' || saved === 'plan') return hasPlan ? 'plan' : 'start'
    if (saved === 'games' || saved === 'questions' || saved === 'replay' || saved === 'bag' || saved === 'flood') return saved
  } catch {
    /* storage blocked: start fresh */
  }
  return 'start'
}
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load)
  const [screen, setScreen] = useState<Screen>(firstScreen)
  const [stage, setStage] = useState<Stage>('calm')
  const [packed, setPacked] = useState<string[]>([])
  const [history, setHistory] = useState<number[]>([])
  const [packMarks, setPackMarks] = useState<number[]>([])
  const [run, setRun] = useState<RunResult | null>(null)
  const [nextGame, setNextGame] = useState<GameId>('night')

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage may be unavailable (private mode); the app still works */
    }
  }, [state])

  useEffect(() => {
    try {
      if (screen !== "intro") sessionStorage.setItem(SCREEN_KEY, screen)
    } catch {
      /* ignore */
    }
  }, [screen])

  // Night from the first screen: the intro, start and household screens use the dark storm palette.
  // The replay starts in the calm days before the storm and darkens; the plan and results are the morning after.
  const activeStage: Stage = screen === "replay" ? stage : screen === "plan" || screen === "survived" ? "calm" : "terror"
  useEffect(() => {
    applyTheme(activeStage)
    document.documentElement.dataset.calm = state.calm ? 'true' : 'false'
    document.documentElement.lang = state.lang
  }, [activeStage, state.calm, state.lang])

  const set = useCallback((patch: Partial<Persisted>) => setState((s) => ({ ...s, ...patch })), [])
  const toggleTick = useCallback(
    (id: string) =>
      setState((s) => ({ ...s, ticked: s.ticked.includes(id) ? s.ticked.filter((x) => x !== id) : [...s.ticked, id] })),
    [],
  )
  const togglePacked = useCallback(
    (id: string) => setPacked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
    [],
  )
  const trimPacked = useCallback((n: number) => setPacked((p) => p.slice(0, Math.max(0, n))), [])
  const addPackMark = useCallback((p: number) => setPackMarks((m) => [...m, p]), [])
  const saveResult = useCallback((bestKeyName: string, score: number, badges: Badge[] = [], stormDone?: string) => {
    const isBest = score > (state.best[bestKeyName] ?? -1)
    setState((s) => {
      return {
        ...s,
        best: isBest ? { ...s.best, [bestKeyName]: score } : s.best,
        badges: [...new Set([...s.badges, ...badges])],
        stormsDone: stormDone && !s.stormsDone.includes(stormDone) ? [...s.stormsDone, stormDone] : s.stormsDone,
      }
    })
    return isBest
  }, [state.best])
  const resetPacked = useCallback(() => {
    setPacked([])
    setHistory([])
    setPackMarks([])
  }, [])
  const openStorms = useMemo(() => (unlockAll() ? new Set(RUNGS.map((r) => r.id)) : unlockedIds(RUNGS, state.stormsDone)), [state.stormsDone])
  const stormId = openStorms.has(state.stormId) ? state.stormId : (RUNGS[0]?.id ?? state.stormId)
  const plan = useMemo(() => generatePlan(state.profile), [state.profile])
  const place = PLACES.find((p) => p.id === state.placeId) ?? PLACES[0]
  const user = state.custom ?? place
  const placeName = state.custom ? `📍 ${state.customName ?? translate(state.lang, 'start.myLocation')}` : place.name
  const t = useCallback<AppCtx['t']>((k, vars) => translate(state.lang, k, vars), [state.lang])

  const value: AppCtx = {
    ...state,
    stormId,
    openStorms,
    screen,
    go: setScreen,
    t,
    set,
    plan,
    user,
    placeName,
    toggleTick,
    stage,
    setStage,
    packed,
    togglePacked,
    resetPacked,
    trimPacked,
    history,
    setHistory,
    packMarks,
    addPackMark,
    run,
    setRun,
    nextGame,
    setNextGame,
    saveResult,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
