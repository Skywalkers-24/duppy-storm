import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_PROFILE, generatePlan } from '../core/plan'
import { EMPTY_CARD, type Stage } from '../core/types'
import type { RunRecord } from '../core/game'
import { PLACES } from '../data/locations'
import { STORMS } from '../data/storms'
import { detectLang, translate } from '../i18n'
import { Ctx, type AppCtx, type Persisted, type Screen } from './ctx'
import { applyTheme } from './themes'


const KEY = 'duppy-storm.v1'

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function load(): Persisted {
  const fallback: Persisted = {
    lang: detectLang(),
    calm: prefersReducedMotion(),
    placeId: 'kingston',
    custom: null,
    stormId: STORMS.find((s) => s.name === 'Maria')?.id ?? STORMS[0]?.id ?? '',
    profile: DEFAULT_PROFILE,
    ticked: [],
    hasPlan: false,
    largeText: false,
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




/** The intro plays once per browser session. `?intro=0` skips it (tests, demos). */
function firstScreen(): Screen {
  try {
    if (new URLSearchParams(window.location.search).get('intro') === '0') return 'start'
    if (sessionStorage.getItem('duppy.introSeen')) return 'start'
  } catch {
    /* storage blocked: show the intro */
  }
  return 'intro'
}
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load)
  const [screen, setScreen] = useState<Screen>(firstScreen)
  const [stage, setStage] = useState<Stage>('calm')
  const [packed, setPacked] = useState<string[]>([])
  const [history, setHistory] = useState<number[]>([])
  const [packMarks, setPackMarks] = useState<number[]>([])
  const [run, setRun] = useState<RunRecord | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage may be unavailable (private mode); the app still works */
    }
  }, [state])

  const activeStage: Stage = screen === 'replay' ? stage : screen === 'intro' ? 'terror' : 'calm'
  useEffect(() => {
    applyTheme(activeStage)
    document.documentElement.dataset.calm = state.calm ? 'true' : 'false'
    document.documentElement.lang = state.lang
    document.documentElement.dataset.large = state.largeText ? 'true' : 'false'
  }, [activeStage, state.calm, state.lang, state.largeText])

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
  const addPackMark = useCallback((p: number) => setPackMarks((m) => [...m, p]), [])
  const resetPacked = useCallback(() => {
    setPacked([])
    setHistory([])
    setPackMarks([])
  }, [])
  const plan = useMemo(() => generatePlan(state.profile), [state.profile])
  const place = PLACES.find((p) => p.id === state.placeId) ?? PLACES[0]
  const user = state.custom ?? place
  const placeName = state.custom ? `📍 ${translate(state.lang, 'start.myLocation')}` : place.name
  const t = useCallback<AppCtx['t']>((k, vars) => translate(state.lang, k, vars), [state.lang])

  const value: AppCtx = {
    ...state,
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
    history,
    setHistory,
    packMarks,
    addPackMark,
    run,
    setRun,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
