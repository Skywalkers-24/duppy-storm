import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEFAULT_PROFILE, generatePlan } from '../core/plan'
import { EMPTY_CARD, type Stage } from '../core/types'
import type { Badge, GameId, RunResult } from '../core/game'
import { PLACES } from '../data/locations'
import { RUNGS } from '../data/storms'
import { detectLang, translate } from '../i18n'
import { setUiMuted } from './audio/ui-sound'
import { Ctx, type AppCtx, type Persisted, type Screen } from './ctx'
import { sanitize } from './persist'
import { applyTheme } from './themes'

const KEY = 'duppy-storm.v1'

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function load(): Persisted {
  const fallback: Persisted = {
    lang: detectLang(),
    calm: prefersReducedMotion(),
    sound: true,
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
    return sanitize(JSON.parse(raw), fallback)
  } catch {
    return fallback
  }
}


const SCREEN_KEY = 'duppy.screen'

/**
 * The intro plays on every page load. `?intro=0` skips it (tests, demos) and a refresh returns to the
 * screen you were on (results fall back to the plan, because the game itself is not saved).
 */
function firstScreen(): Screen {
  try {
    const skip = new URLSearchParams(window.location.search).get('intro') === '0'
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
  useEffect(() => setUiMuted(!state.sound), [state.sound])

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
  const addPacked = useCallback((ids: string[]) => setPacked((p) => [...p, ...ids.filter((id) => !p.includes(id))]), [])
  const trimPacked = useCallback((keep: string[]) => setPacked((p) => p.filter((id) => keep.includes(id))), [])
  const addPackMark = useCallback((p: number) => setPackMarks((m) => [...m, p]), [])
  // Read the latest best scores from a ref so two saves in one tick compare against each other.
  const bestRef = useRef(state.best)
  useEffect(() => {
    bestRef.current = state.best
  }, [state.best])
  const saveResult = useCallback((bestKeyName: string, score: number, badges: Badge[] = [], stormDone?: string) => {
    const isBest = score > (bestRef.current[bestKeyName] ?? -1)
    if (isBest) bestRef.current = { ...bestRef.current, [bestKeyName]: score }
    setState((s) => {
      return {
        ...s,
        best: isBest ? { ...s.best, [bestKeyName]: score } : s.best,
        badges: [...new Set([...s.badges, ...badges])],
        stormsDone: stormDone && !s.stormsDone.includes(stormDone) ? [...s.stormsDone, stormDone] : s.stormsDone,
      }
    })
    return isBest
  }, [])
  const resetPacked = useCallback(() => {
    setPacked([])
    setHistory([])
    setPackMarks([])
  }, [])
  // Every storm is open from the start; the list still runs from weakest to strongest.
  const openStorms = useMemo(() => new Set(RUNGS.map((r) => r.id)), [])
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
    addPacked,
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
