import { Droplets, Heart, House, Pause, Play, RotateCcw, Zap, type LucideIcon } from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { categoryFor, dreadFor, stageFor } from '../../core/dread'
import { buildReplay, pace, sample } from '../../core/storm'
import {
  DIFFICULTIES,
  bestKey,
  cardOptions,
  decisionCards,
  earnedBadges,
  rng,
  scoreRecord,
  type DecisionCard,
  type RunRecord,
} from '../../core/game'
import { GHOST_ART, collect, emptyDefense, isDecoy, place, setupDefense, step, tally as defenseTally, type DefenseState, type GhostKind, type PlaceResult } from '../../core/defense'
import { METER_IDS, SHELTER_CARD_HOURS, SHELTER_DEADLINE_HOURS, keepWhenTrimmed, meters, shelterAdvice, slotsAfter, whisperCandidates, type ShelterChoice } from '../../core/night'
import { STORMS } from '../../data/storms'
import type { Key } from '../../i18n'
import { HowTo } from '../components/HowTo'
import { Synth } from '../audio/synth'
import { loadStormMap } from '../components/load-map'
import { useApp } from '../ctx'
import { playUi } from '../audio/ui-sound'
import { img, mascotFor, scene } from '../assets'
import { DefenseBoard } from '../components/DefenseBoard'
import { Cracks, Flashlight, Lightning, RainCanvas } from '../effects/Effects'

// The map brings the 50m world data (the biggest asset), so it loads only when the replay opens.
const StormMap = lazy(() => loadStormMap().then((m) => ({ default: m.StormMap })))

/** `?replaySeconds=8` shortens the replay (tests and quick demos); otherwise the difficulty sets it. */
function replayDuration(defaultSeconds: number): number {
  const v = Number(new URLSearchParams(window.location.search).get('replaySeconds'))
  return (Number.isFinite(v) && v >= 3 && v <= 300 ? v : defaultSeconds) * 1000
}

/** `?cards=0` turns off the decision cards (used by tests that only check the storm effects). */
const cardsEnabled = () => new URLSearchParams(window.location.search).get('cards') !== '0'

type Toast = { kind: GhostKind; ok: boolean }

const METER_ICON: Record<(typeof METER_IDS)[number], LucideIcon> = { power: Zap, supplies: Droplets, shelter: House, morale: Heart }

export function Replay() {
  const { t, go, stormId, user, calm, sound, plan, packed, addPacked, setStage, placeName, setHistory, addPackMark, resetPacked, difficulty, badges, stormsDone, saveResult, setRun, profile, trimPacked } = useApp()
  const storm = STORMS.find((s) => s.id === stormId) ?? STORMS[0]
  const replay = useMemo(() => buildReplay(storm, user), [storm, user])
  const settings = DIFFICULTIES[difficulty]
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [whisperIdx, setWhisperIdx] = useState(0)
  const synth = useRef(new Synth())
  const duration = useMemo(() => replayDuration(settings.seconds), [settings.seconds])
  const historyRef = useRef<number[]>([])

  // ---- The Long Night: one seed per run makes cards, traps, events and decoys repeatable within a run ----
  const [runSeed, setRunSeed] = useState(() => Date.now() >>> 0)
  const cardsOn = useMemo(() => cardsEnabled(), [])
  const cards = useMemo(() => decisionCards(plan.timeline, true), [plan.timeline])
  // ---- Duppy Defense: plant kit items on the yard; each one stops the storm ghosts it answers ----
  const defense0 = useMemo(() => setupDefense(plan, difficulty, rng(runSeed + 1), calm), [plan, difficulty, runSeed, calm])
  const [defense, setDefense] = useState<DefenseState>(() => emptyDefense(defense0))
  const defenseRef = useRef(defense)
  const [defNote, setDefNote] = useState('')
  /** What the player tapped on each choice card, keyed by the card hour. */
  const [picks, setPicks] = useState<Record<number, string[]>>({})
  /** Cards only appear once the player has pressed Play. */
  const [started, setStarted] = useState(false)
  const progressRef = useRef(0)
  const [toast, setToast] = useState<Toast | null>(null)
  /** Card hours that have been on screen. Cards the replay starts past are never shown, so they do not count. */
  const [shown, setShown] = useState<number[]>([])
  /** Shelter or evacuate: null until answered. Past the deadline with no answer, the player stays (see shelterAuto). */
  const [shelterPick, setShelterPick] = useState<ShelterChoice | null>(null)
  const optionsFor = (c: DecisionCard) => cardOptions(c, settings.mythsPerCard, rng(runSeed + Math.round(c.hoursBefore * 7919)))

  // Three quarters of the run happen before closest approach, whatever the storm (see pace()).
  const trackP = pace(replay, progress)
  const s = sample(replay, trackP)
  const dread = dreadFor(s.distanceKm, s.kt)
  const stage = stageFor(dread)
  const cat = categoryFor(s.kt)
  const done = progress >= 1
  // The choice card for this moment: the latest card whose hour has been reached. The storm never stops for it.
  const reached = cardsOn && started ? cards.filter((c) => s.hoursToClosest <= c.hoursBefore) : []
  const card = reached.length ? reached[reached.length - 1] : null
  // Shelter or evacuate: asked once, 24 h out. The storm keeps moving; no answer by 12 h means the roads are closed.
  const shelterAuto = shelterPick === null && cardsOn && started && s.hoursToClosest <= SHELTER_DEADLINE_HOURS
  const shelter: ShelterChoice | null = shelterAuto ? 'stay' : shelterPick
  const mustHaveIds = plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id)
  // At home everything you got stays with you. Evacuating means the car holds only so much, must-haves first.
  const baseSlots = Math.max(settings.slots, mustHaveIds.length)
  const evacuated = shelter === 'go'
  const carSlots = slotsAfter(baseSlots, 'go', mustHaveIds.length)
  const shelterOpen = cardsOn && started && shelter === null && s.hoursToClosest <= SHELTER_CARD_HOURS
  const shelterRight = shelterAdvice(profile)
  const chooseShelter = (c: ShelterChoice) => {
    setShelterPick(c)
    if (c === 'go') {
      trimPacked(keepWhenTrimmed(packed, mustHaveIds, carSlots))
    }
  }

  const kitName = (item: string) => t((isDecoy(item) ? `decoy.${item}` : `kit.${item}`) as Key)
  /** Plant a kit packet on a tile. */
  const onPlace = (item: string, row: number, col: number): PlaceResult => {
    const r = place(defense0, defenseRef.current, item, row, col, progressRef.current)
    if (r.result === 'placed') {
      defenseRef.current = r.state
      setDefense(r.state)
      playUi('place')
      setDefNote(t('def.placed', { item: kitName(item), r: row + 1 }))
    } else {
      playUi('error')
      setDefNote(t(`def.${r.result === 'outside' ? 'occupied' : r.result}` as Key, { item: kitName(item) }))
    }
    return r.result
  }
  const onCollect = (id: number) => {
    defenseRef.current = collect(defense0, defenseRef.current, id, progressRef.current)
    setDefense(defenseRef.current)
    playUi('toggle')
  }
  // A broadcast chime each time a new card comes up.
  const cardKey = shelterOpen ? 'shelter' : card ? String(card.hoursBefore) : ''
  useEffect(() => {
    if (cardKey) playUi('chime')
  }, [cardKey])

  useEffect(() => {
    setStage(stage)
  }, [stage, setStage])
  // A new night starts with an empty bag, however the player got here (Plan, Games or the household form).
  useEffect(() => {
    resetPacked()
  }, [resetPacked])
  // The header Sound switch drives the storm sound. Browsers only allow audio after a tap; the tap on
  // Play (or on the switch itself) counts, so start() is retried there.
  useEffect(() => {
    if (sound) void synth.current.start()
    else synth.current.stop()
  }, [sound])
  useEffect(() => {
    const s = synth.current
    return () => {
      setStage('calm')
      s.dispose()
    }
  }, [setStage])

  // Refs let the animation loop read the latest values without restarting every frame.
  const live = useRef({ packed, sound, calm, cards, shown, cardsOn, defense0, evacuated, carSlots, t, kit: kitName })
  useEffect(() => {
    live.current = { packed, sound, calm, cards, shown, cardsOn, defense0, evacuated, carSlots, t, kit: kitName }
  })

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = -1
    const tick = (now: number) => {
      if (last < 0) last = now
      // Cap the step: a background tab pauses frames, and a huge step would skip every card and event.
      const dt = Math.min(now - last, 100)
      last = now
      const n = Math.min(1, progressRef.current + dt / duration)
      progressRef.current = n
      setProgress(n)
      if (n >= 1) setPlaying(false)
      const h = sample(replay, pace(replay, n)).hoursToClosest
      const L = live.current
      // Duppy Defense: the yard moves with the storm.
      const r = step(L.defense0, defenseRef.current, n)
      defenseRef.current = r.state
      setDefense(r.state)
      for (const b of r.events.banished) {
        const room = L.evacuated ? Math.max(0, L.carSlots - L.packed.length) : Infinity
        if (!L.packed.includes(b.item) && room > 0) {
          L.packed = [...L.packed, b.item]
          addPacked([b.item])
        }
        addPackMark(n)
        playUi('place')
        setDefNote(L.t('def.banished', { ghost: L.t(`ghost.${b.ghost.kind}` as Key), item: L.kit(b.item) }))
      }
      for (const k of r.events.knocked) {
        playUi('error')
        setDefNote(L.t('def.knocked', { ghost: L.t(`ghost.${k.ghost.kind}` as Key), item: L.kit(k.item) }))
      }
      if (r.events.through.length) {
        setToast({ kind: r.events.through[0].kind, ok: false })
        playUi('lose')
        if (L.sound && !L.calm) synth.current.thunder()
      }
      const due = L.cardsOn ? L.cards.filter((c) => h <= c.hoursBefore).at(-1) : undefined
      if (due && !L.shown.includes(due.hoursBefore)) {
        L.shown = [...L.shown, due.hoursBefore]
        setShown(L.shown)
      }
      if (n < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, duration, replay, addPacked, addPackMark])

  // Record dread at about 100 evenly spaced moments, for the chart on the results screen.
  useEffect(() => {
    const idx = Math.floor(progress * 100)
    const h = historyRef.current
    if (idx >= h.length) {
      while (h.length <= idx) h.push(dread)
      setHistory([...h])
    }
  }, [progress, dread, setHistory])

  useEffect(() => {
    if (sound) synth.current.update(dread, calm)
  }, [dread, calm, sound])

  // Heartbeat sound and a matching vibration at terror and landfall. Never in Calm mode, and only if the player turned sound on.
  const beatOn = sound && playing && !calm && (stage === 'terror' || stage === 'landfall')
  // One beat per period. Dread is read from a ref so a rising dread speeds the beat up without restarting it.
  const dreadRef = useRef(dread)
  useEffect(() => {
    dreadRef.current = dread
  }, [dread])
  useEffect(() => {
    if (!beatOn) return
    let id = 0
    const beat = () => {
      const d = dreadRef.current
      synth.current.heartbeat(d / 100)
      if (typeof navigator.vibrate === 'function') navigator.vibrate([35, 90, 25])
      id = window.setTimeout(beat, Math.max(520, 1150 - 6 * d))
    }
    beat()
    return () => window.clearTimeout(id)
  }, [beatOn])

  const restart = () => {
    historyRef.current = []
    resetPacked()
    defenseRef.current = emptyDefense(defense0)
    setDefense(defenseRef.current)
    setDefNote('')
    setRunSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    setPicks({})
    setShown([])
    setShelterPick(null)
    setToast(null)
    progressRef.current = 0
    setProgress(0)
    setStarted(true)
    setPlaying(true)
  }


  const pick = (hour: number, id: string, isMyth: boolean) => {
    if ((picks[hour] ?? []).includes(id)) return
    setPicks((p) => ({ ...p, [hour]: [...(p[hour] ?? []), id] }))
    if (sound && !calm && isMyth) synth.current.thunder()
  }

  // Score every card the storm has passed: steps chosen, steps missed, traps fallen for.
  const tally = useMemo(() => {
    const t = { stepsShown: 0, stepsChosen: 0, mythsShown: 0, mythsPicked: [] as string[], chosen: [] as string[] }
    for (const c of cards.filter((x) => shown.includes(x.hoursBefore))) {
      const opts = optionsFor(c)
      const got = picks[c.hoursBefore] ?? []
      t.stepsShown += opts.filter((o) => o.kind === "step").length
      t.mythsShown += opts.filter((o) => o.kind === "myth").length
      for (const o of opts) if (got.includes(o.id)) (o.kind === "step" ? t.chosen : t.mythsPicked).push(o.id)
    }
    t.stepsChosen = t.chosen.length
    return t
    // optionsFor depends only on runSeed and settings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, shown, picks, runSeed, settings.mythsPerCard])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(id)
  }, [toast])


  const dTally = defenseTally(defense0, defense)
  const critical = plan.kit.filter((k) => k.priority === 'critical')
  const missing = whisperCandidates(plan, packed)
  const gauge = meters({
    packed,
    hours: s.hoursToClosest,
    category: cat,
    houseType: profile.houseType,
    shelter,
    stepsChosen: tally.chosen,
    mythsPicked: tally.mythsPicked.length,
    eventsOk: dTally.banished,
    eventsBad: dTally.through,
  })
  const traps = defense.decoysUsed

  const finish = () => {
    // Quitting early is not a free pass: cards and surprises still ahead count as missed.
    const ahead = cardsOn ? cards.filter((c) => c.hoursBefore < s.hoursToClosest && !shown.includes(c.hoursBefore)) : []
    const stepsAhead = ahead.reduce((n, c) => n + c.steps.length, 0)
    const record: RunRecord = {
      difficulty,
      stormId: storm.id,
      criticalTotal: critical.length,
      criticalPacked: critical.length - missing.length,
      stepsShown: tally.stepsShown + stepsAhead,
      stepsChosen: tally.stepsChosen,
      mythsShown: tally.mythsShown,
      mythsPicked: tally.mythsPicked,
      eventsTotal: dTally.total,
      eventsHandled: dTally.banished,
      decoysPacked: traps.length,
      finished: progress >= 0.9,
      ...(shelter ? { shelterRight: shelter === shelterRight } : {}),
    }
    const earned = earnedBadges(record, stormsDone, STORMS.map((x) => x.id))
    const newBadges = earned.filter((b) => !badges.includes(b))
    const newBest = record.finished ? saveResult(bestKey(storm.id, difficulty), scoreRecord(record).score, earned, storm.id) : false
    // Only cards the player saw or quit before count as skipped; cards the replay started past were never offered.
    const skippedSteps = cards
      .filter((c) => shown.includes(c.hoursBefore) || ahead.includes(c))
      .flatMap((c) => c.steps.map((x) => x.id))
      .filter((id) => !tally.chosen.includes(id))
    const decoyIds = traps
    setRun({ ...record, newBadges, newBest, skippedSteps, decoyIds, shelterChoice: shelter, finalMeters: gauge })
    go('survived')
  }

  useEffect(() => {
    const id = window.setInterval(() => setWhisperIdx((i) => i + 1), 3500)
    return () => window.clearInterval(id)
  }, [])
  const whisperItem = missing.length ? missing[whisperIdx % missing.length] : undefined
  // Whispers only while the night runs: a paused night is still, and a fading word is never read half-visible.
  const showWhisper = whisperItem && playing && (stage === 'terror' || stage === 'landfall')

  // The next plan step that is due at this point in the storm.
  const due = [...plan.timeline].reverse().find((st) => st.hoursBefore >= Math.max(0, s.hoursToClosest))
  const hours = Math.abs(Math.round(s.hoursToClosest))

  return (
    <main className={`screen replay stage-${stage}${!calm && (stage === 'terror' || stage === 'landfall') ? ' tremble' : ''}${!calm && playing && cat >= 4 ? ' quake' : ''}`} id="main">
      {/* The village: calm by day, cross-fading to the haunted night as dread rises. */}
      <div className="scene" aria-hidden="true">
        <img {...scene("hero-calm")} sizes="100vw" alt="" />
        <img {...scene("hero-haunted")} sizes="100vw" alt="" style={{ opacity: Math.min(1, Math.max(0, (dread - 12) / 45)) }} />
      </div>
      <RainCanvas dread={dread} calm={calm} />
      <Cracks dread={dread} calm={calm} />
      <Lightning stage={stage} calm={calm} running={playing} onThunder={() => sound && synth.current.thunder()} />
      <Flashlight stage={stage} calm={calm} />

      <div className="hud">
        <div className="hud-title">
          <img className="hud-duppy" src={mascotFor(stage)} alt="" width={56} height={56} />
        <h1 className="q-title">
          {t('replay.title')} · {storm.name} {storm.year}
        </h1>
        </div>
        <p className="muted">
          {placeName} · {cat > 0 ? t('replay.category', { n: cat }) : t('replay.tropical')} · {Math.round(s.kt)} kt · {t('replay.km', { km: Math.round(s.distanceKm) })} ·{' '}
          {s.hoursToClosest >= 0 ? t('replay.eta', { h: hours }) : t('replay.etaPast', { h: hours })}
        </p>
        <p className="disclaimer-note replay-note">{t('replay.notForecast')}</p>
        <div className="dread">
          <div className="dread-bar" aria-hidden="true">
            <div className="dread-fill" style={{ width: `${dread}%` }} />
          </div>
          <strong className="dread-stage">{t(`stage.${stage}` as Key)}</strong>
        </div>
        <ul className="meters" aria-label={t('meter.title')}>
          {METER_IDS.map((id) => {
            const Icon = METER_ICON[id]
            const v = gauge[id]
            return (
              <li key={id} className={`meter-item${v < 35 ? ' low' : ''}`}>
                <Icon aria-hidden size={14} />
                <span className="meter-label">{t(`meter.${id}` as Key)}</span>
                <meter min={0} max={100} low={35} high={70} optimum={100} value={v} aria-label={t(`meter.${id}` as Key)} />
                <span className="meter-num" aria-hidden="true">{v}</span>
              </li>
            )
          })}
        </ul>
        <meter className="sr-only" min={0} max={100} value={dread} aria-label={t('replay.dread')} />
        <output className="sr-only">{t(`stage.${stage}` as Key)}</output>
        {/* Cards appear on a timer while the storm moves; the chime is audio only, so name the card for screen readers too. */}
        <output className="sr-only">
          {shelterOpen ? t('shelter.title', { h: SHELTER_CARD_HOURS }) : card ? (card.hoursBefore < 0 ? t('event.after') : t('event.title', { h: card.hoursBefore })) : ''}
        </output>
      </div>

      {!started && <HowTo className="card replay-howto" steps={["night.how1", "night.how2", "night.how3", "night.how4"]} />}
      <Suspense fallback={<div className="map map-loading" aria-hidden="true" />}>
        <StormMap replay={replay} progress={trackP} label={`${t('replay.map')}: ${t('replay.km', { km: Math.round(s.distanceKm) })}`} />
      </Suspense>

      <div className="row controls">
        <button type="button" className="btn primary" onClick={() => { if (sound) void synth.current.start(); if (done) restart(); else { setStarted(true); setPlaying(!playing) } }}>
          {playing ? <Pause aria-hidden size={18} /> : done ? <RotateCcw aria-hidden size={18} /> : <Play aria-hidden size={18} />}{' '}
          {playing ? t('replay.pause') : done ? t('replay.restart') : t('replay.play')}
        </button>
        <button type="button" className="btn ghost" onClick={finish}>
          {t('replay.finish')}
        </button>
      </div>
      <p className="whisper-row" aria-hidden="true">
        {showWhisper && (
          <span className="whisper" key={whisperIdx}>
            {t('replay.whisper', { item: t(`kit.${whisperItem.id}` as Key).toLowerCase() })}
          </span>
        )}
      </p>
      {shelterOpen ? (
        <section className="choice-card shelter-card" aria-labelledby="sh-h">
          <h2 id="sh-h" className="choice-head">
            📻 {t('shelter.title', { h: SHELTER_CARD_HOURS })}
            <span className="muted"> · {t('shelter.ask', { h: SHELTER_DEADLINE_HOURS })}</span>
          </h2>
          <div className="choice-options">
            <button type="button" className="choice" onClick={() => chooseShelter('stay')}>
              🏠 {t('shelter.stay')}
            </button>
            <button type="button" className="choice" onClick={() => chooseShelter('go')}>
              🚗 {t('shelter.go', { n: slotsAfter(baseSlots, 'go', mustHaveIds.length) })}
            </button>
          </div>
        </section>
      ) : card ? (
        <section className="choice-card" aria-labelledby="cc-h">
          {shelter && (
            <p className={`shelter-note ${shelter === shelterRight ? 'right' : 'trap'}`}>
              {shelterAuto ? t('shelter.auto') : t(shelter === 'go' ? 'shelter.went' : 'shelter.stayed')}{' '}
              {t(shelter === shelterRight ? 'shelter.right' : shelterRight === 'go' ? 'shelter.shouldGo' : 'shelter.shouldStay')}
            </p>
          )}
          <h2 id="cc-h" className="choice-head">
            ⏱ {card.hoursBefore < 0 ? t('event.after') : t('event.title', { h: card.hoursBefore })}
            <span className="muted"> · {t('event.ask')}</span>
          </h2>
          <div className="choice-options">
            {optionsFor(card).map((o) => {
              const on = (picks[card.hoursBefore] ?? []).includes(o.id)
              const verdict = on ? (o.kind === 'myth' ? 'trap' : 'right') : ''
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`choice${verdict ? ` ${verdict}` : ''}`}
                  aria-pressed={on}
                  onClick={() => pick(card.hoursBefore, o.id, o.kind === 'myth')}
                  title={verdict === 'trap' ? t(`myth.${o.id}.why` as Key) : undefined}
                >
                  {verdict === 'right' ? '✓ ' : verdict === 'trap' ? '✗ ' : ''}
                  {t((o.kind === 'step' ? `step.${o.id}` : `myth.${o.id}`) as Key)}
                </button>
              )
            })}
          </div>
          {optionsFor(card)
            .filter((o) => o.kind === 'myth' && (picks[card.hoursBefore] ?? []).includes(o.id))
            .map((o) => (
              <p key={o.id} className="choice-why">
                <strong>{t('event.wrong')}:</strong> {t(`myth.${o.id}.why` as Key)}
              </p>
            ))}
        </section>
      ) : (
        due && (
          <p className="due" role="note">
            ⏱ {t('plan.hoursBefore', { h: due.hoursBefore })}: {t(`step.${due.id}` as Key)}
          </p>
        )
      )}
      <div className="defense-side">
        <p className="household">
          {t('replay.packed', { done: critical.length - missing.length, total: critical.length })} · {t('replay.household', { n: plan.people })}
          {profile.babies > 0 ? ` · 👶 ${profile.babies}` : ''}
          {profile.pets > 0 ? ` · 🐾 ${profile.pets}` : ''}
          {profile.medicalNeeds ? ` · 💊` : ''}
          {profile.mobilityNeeds ? ` · ♿` : ''} · {t(`house.${profile.houseType}` as Key)}
          {evacuated ? ` · ${t('bag.label', { used: packed.length, max: carSlots })}` : ''}
        </p>
        <DefenseBoard t={t} setup={defense0} state={defense} progress={progress} calm={calm} started={started} note={defNote} dread={dread} onPlace={onPlace} onCollect={onCollect} />
      </div>

      {toast && (
        <output className={`surprise ${toast.ok ? "good" : "bad"}`}>
          {GHOST_ART.includes(toast.kind) && (
          <img src={img(`event-${toast.kind.replace(/_/g, '-')}.webp`)} alt="" width={160} height={100} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          )}
          <div>
            <strong>{t(`ghost.${toast.kind}` as Key)}</strong>
            <p>{t(`ghost.${toast.kind}.bad` as Key)}</p>
          </div>
        </output>
      )}

    </main>
  )
}
