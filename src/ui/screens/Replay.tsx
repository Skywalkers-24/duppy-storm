import { Droplets, Heart, House, Pause, Play, RotateCcw, Volume2, VolumeX, Zap, type LucideIcon } from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { categoryFor, dreadFor, stageFor } from '../../core/dread'
import { buildReplay, sample } from '../../core/storm'
import {
  DECOYS,
  DIFFICULTIES,
  bestKey,
  cardOptions,
  decisionCards,
  earnedBadges,
  pickEvents,
  rng,
  scoreRecord,
  shuffle,
  type DecisionCard,
  type RunRecord,
  type StormEvent,
} from '../../core/game'
import { METER_IDS, PACKING_CLOSES_HOURS, SHELTER_CARD_HOURS, SHELTER_DEADLINE_HOURS, keepWhenTrimmed, meters, shelterAdvice, slotsAfter, type ShelterChoice } from '../../core/night'
import { STORMS } from '../../data/storms'
import type { Key } from '../../i18n'
import { HowTo } from '../components/HowTo'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { loadStormMap } from '../components/load-map'
import { useApp } from '../ctx'
import { playUi } from '../audio/ui-sound'
import { mascotFor, scene } from "../assets"
import { DecoyIcon, KitIcon } from "../components/KitIcon"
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

type Toast = { event: StormEvent; ok: boolean }

const METER_ICON: Record<(typeof METER_IDS)[number], LucideIcon> = { power: Zap, supplies: Droplets, shelter: House, morale: Heart }

export function Replay() {
  const { t, go, stormId, user, calm, plan, packed, togglePacked, setStage, placeName, setHistory, addPackMark, resetPacked, difficulty, badges, stormsDone, saveResult, setRun, profile, trimPacked } = useApp()
  const storm = STORMS.find((s) => s.id === stormId) ?? STORMS[0]
  const replay = useMemo(() => buildReplay(storm, user), [storm, user])
  const settings = DIFFICULTIES[difficulty]
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  // Sound is on by default. Browsers only let audio play after a tap, so it starts on the first tap if it could not start at once.
  const [sound, setSound] = useState(true)
  const [muted, setMuted] = useState(false)
  const startSound = async () => {
    if (muted) return
    await synth.current.start()
    setSound(true)
  }
  const [whisperIdx, setWhisperIdx] = useState(0)
  const synth = useRef(new Synth())
  const duration = useMemo(() => replayDuration(settings.seconds), [settings.seconds])
  const historyRef = useRef<number[]>([])

  // ---- The Long Night: one seed per run makes cards, traps, events and decoys repeatable within a run ----
  const [runSeed, setRunSeed] = useState(() => Date.now() >>> 0)
  const cardsOn = useMemo(() => cardsEnabled(), [])
  const cards = useMemo(() => decisionCards(plan.timeline, true), [plan.timeline])
  const events = useMemo(() => pickEvents(plan, settings.events, rng(runSeed + 1)), [plan, settings.events, runSeed])
  const decoys = useMemo(() => shuffle(DECOYS, rng(runSeed + 2)).slice(0, settings.decoys), [settings.decoys, runSeed])
  /** What the player tapped on each choice card, keyed by the card hour. */
  const [picks, setPicks] = useState<Record<number, string[]>>({})
  /** Cards only appear once the player has pressed Play. */
  const [started, setStarted] = useState(false)
  const progressRef = useRef(0)
  const [eventsSeen, setEventsSeen] = useState<{ id: string; ok: boolean }[]>([])
  const [toast, setToast] = useState<Toast | null>(null)
  const [bagMsg, setBagMsg] = useState<Key | null>(null)
  /** Card hours that have been on screen. Cards the replay starts past are never shown, so they do not count. */
  const [shown, setShown] = useState<number[]>([])
  /** Shelter or evacuate: null until answered; `auto` when the deadline passed without an answer. */
  const [shelterPick, setShelterPick] = useState<ShelterChoice | null>(null)
  const optionsFor = (c: DecisionCard) => cardOptions(c, settings.mythsPerCard, rng(runSeed + Math.round(c.hoursBefore * 7919)))

  const s = sample(replay, progress)
  const dread = dreadFor(s.distanceKm, s.kt)
  const stage = stageFor(dread)
  const cat = categoryFor(s.kt)
  const done = progress >= 1
  // The decision card due now (derived, not stored): the storm waits while it is open.
  // The choice card for this moment: the latest card whose hour has been reached. The storm never stops for it.
  const reached = cardsOn && started ? cards.filter((c) => s.hoursToClosest <= c.hoursBefore) : []
  const card = reached.length ? reached[reached.length - 1] : null
  const running = playing
  // Shelter or evacuate: asked once, 24 h out. The storm keeps moving; no answer by 12 h means the roads are closed.
  const shelterAuto = shelterPick === null && cardsOn && started && s.hoursToClosest <= SHELTER_DEADLINE_HOURS
  const shelter: ShelterChoice | null = shelterAuto ? 'stay' : shelterPick
  const mustHaveIds = plan.kit.filter((k) => k.priority === 'critical').map((k) => k.id)
  // The bag always holds at least the must-haves, so a full score is possible on every difficulty.
  const baseSlots = Math.max(settings.slots, mustHaveIds.length)
  const slots = slotsAfter(baseSlots, shelter, mustHaveIds.length)
  const shelterOpen = cardsOn && started && shelter === null && s.hoursToClosest <= SHELTER_CARD_HOURS
  const shelterRight = shelterAdvice(profile)
  const chooseShelter = (c: ShelterChoice) => {
    setShelterPick(c)
    if (c === 'go') trimPacked(keepWhenTrimmed(packed, mustHaveIds, slotsAfter(baseSlots, 'go', mustHaveIds.length)))
  }
  // A broadcast chime each time a new card comes up.
  const cardKey = shelterOpen ? 'shelter' : card ? String(card.hoursBefore) : ''
  useEffect(() => {
    if (cardKey) playUi('chime')
  }, [cardKey])

  useEffect(() => {
    setStage(stage)
  }, [stage, setStage])
  const mutedRef = useRef(muted)
  useEffect(() => {
    mutedRef.current = muted
  }, [muted])
  useEffect(() => {
    const s = synth.current
    void s.start()
    const onTap = () => {
      if (!mutedRef.current) void s.start()
    }
    window.addEventListener('pointerdown', onTap, { once: true })
    window.addEventListener('keydown', onTap, { once: true })
    return () => {
      window.removeEventListener('pointerdown', onTap)
      window.removeEventListener('keydown', onTap)
    }
  }, [])
  useEffect(
    () => () => {
      setStage('calm')
      synth.current.stop()
    },
    [setStage],
  )

  // Refs let the animation loop read the latest values without restarting every frame.
  const live = useRef({ events, eventsSeen, packed, sound, cards, shown, cardsOn })
  useEffect(() => {
    live.current = { events, eventsSeen, packed, sound, cards, shown, cardsOn }
  }, [events, eventsSeen, packed, sound, cards, shown, cardsOn])

  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      const n = Math.min(1, progressRef.current + dt / duration)
      progressRef.current = n
      setProgress(n)
      if (n >= 1) setPlaying(false)
      // Surprise events: the kit packed at that moment decides how it goes.
      const h = sample(replay, n).hoursToClosest
      const L = live.current
      const due = L.cardsOn ? L.cards.filter((c) => h <= c.hoursBefore).at(-1) : undefined
      if (due && !L.shown.includes(due.hoursBefore)) {
        L.shown = [...L.shown, due.hoursBefore]
        setShown(L.shown)
      }
      const e = L.events.find((ev) => h <= ev.atHours && !L.eventsSeen.some((x) => x.id === ev.id))
      if (e) {
        const ok = L.packed.includes(e.needs)
        L.eventsSeen = [...L.eventsSeen, { id: e.id, ok }]
        setEventsSeen(L.eventsSeen)
        setToast({ event: e, ok })
        if (L.sound && !ok) synth.current.thunder()
      }
      if (n < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running, duration, replay])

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
  useEffect(() => {
    if (!beatOn) return
    const period = Math.max(520, 1150 - 6 * dread)
    const beat = () => {
      synth.current.heartbeat(dread / 100)
      if (typeof navigator.vibrate === 'function') navigator.vibrate([35, 90, 25])
    }
    beat()
    const id = window.setInterval(beat, period)
    return () => window.clearInterval(id)
  }, [beatOn, dread])

  const toggleSound = async () => {
    if (sound) {
      synth.current.stop()
      setSound(false)
      setMuted(true)
    } else {
      setMuted(false)
      await synth.current.start()
      setSound(true)
    }
  }

  const restart = () => {
    historyRef.current = []
    resetPacked()
    setRunSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    setPicks({})
    setShown([])
    setShelterPick(null)
    setEventsSeen([])
    setToast(null)
    progressRef.current = 0
    setProgress(0)
    setStarted(true)
    setPlaying(true)
  }


  const pick = (hour: number, id: string, isMyth: boolean) => {
    if ((picks[hour] ?? []).includes(id)) return
    setPicks((p) => ({ ...p, [hour]: [...(p[hour] ?? []), id] }))
    if (sound && isMyth) synth.current.thunder()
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

  const packingClosed = started && s.hoursToClosest <= PACKING_CLOSES_HOURS
  const pack = (id: string) => {
    if (packingClosed) {
      setBagMsg('bag.closed')
      playUi('error')
      window.setTimeout(() => setBagMsg(null), 2500)
      return
    }
    const isIn = packed.includes(id)
    if (!isIn && packed.length >= slots) {
      setBagMsg('bag.full')
      playUi("error")
      window.setTimeout(() => setBagMsg(null), 2500)
      return
    }
    if (!isIn) {
      addPackMark(progress)
      playUi("place")
    }
    togglePacked(id)
  }

  const critical = plan.kit.filter((k) => k.priority === 'critical')
  const missing = critical.filter((k) => !packed.includes(k.id))
  const gauge = meters({
    packed,
    hours: s.hoursToClosest,
    category: cat,
    houseType: profile.houseType,
    shelter,
    stepsChosen: tally.chosen,
    mythsPicked: tally.mythsPicked.length,
    eventsOk: eventsSeen.filter((e) => e.ok).length,
    eventsBad: eventsSeen.filter((e) => !e.ok).length,
  })
  const kitItems = [...plan.kit].filter((k) => k.priority !== 'normal').sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'critical' ? -1 : 1))
  // Useless items are mixed into the grid on Normal and Duppy difficulty.
  const grid = useMemo(() => {
    const kits = kitItems.map((k) => ({ kind: 'kit' as const, k }))
    if (decoys.length === 0) return kits
    return shuffle([...kits, ...decoys.map((id) => ({ kind: 'decoy' as const, id }))], rng(runSeed + 3))
    // kitItems is derived from plan.kit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.kit, decoys, runSeed])

  const finish = () => {
    // Quitting early is not a free pass: cards and surprises still ahead count as missed.
    const ahead = cardsOn ? cards.filter((c) => c.hoursBefore < s.hoursToClosest && !shown.includes(c.hoursBefore)) : []
    const stepsAhead = ahead.reduce((n, c) => n + c.steps.length, 0)
    const eventsAhead = events.filter((e) => e.atHours < s.hoursToClosest && !eventsSeen.some((x) => x.id === e.id)).length
    const record: RunRecord = {
      difficulty,
      stormId: storm.id,
      criticalTotal: critical.length,
      criticalPacked: critical.length - missing.length,
      stepsShown: tally.stepsShown + stepsAhead,
      stepsChosen: tally.stepsChosen,
      mythsShown: tally.mythsShown,
      mythsPicked: tally.mythsPicked,
      eventsTotal: eventsSeen.length + eventsAhead,
      eventsHandled: eventsSeen.filter((e) => e.ok).length,
      decoysPacked: packed.filter((id) => (DECOYS as readonly string[]).includes(id)).length,
      finished: progress >= 0.9,
      ...(shelter ? { shelterRight: shelter === shelterRight } : {}),
    }
    const earned = earnedBadges(record, stormsDone, STORMS.map((x) => x.id))
    const newBadges = earned.filter((b) => !badges.includes(b))
    const newBest = record.finished ? saveResult(bestKey(storm.id, difficulty), scoreRecord(record).score, earned, storm.id) : false
    const skippedSteps = cards.flatMap((c) => c.steps.map((x) => x.id)).filter((id) => !tally.chosen.includes(id))
    const decoyIds = packed.filter((id) => (DECOYS as readonly string[]).includes(id))
    setRun({ ...record, newBadges, newBest, skippedSteps, decoyIds, shelterChoice: shelter, finalMeters: gauge })
    go('survived')
  }

  useEffect(() => {
    const id = window.setInterval(() => setWhisperIdx((i) => i + 1), 3500)
    return () => window.clearInterval(id)
  }, [])
  const whisperItem = missing.length ? missing[whisperIdx % missing.length] : undefined
  const showWhisper = whisperItem && (stage === 'terror' || stage === 'landfall')

  // The next plan step that is due at this point in the storm.
  const due = [...plan.timeline].reverse().find((st) => st.hoursBefore >= Math.max(0, s.hoursToClosest))
  const hours = Math.abs(Math.round(s.hoursToClosest))

  return (
    <main className={`screen replay stage-${stage}${!calm && (stage === 'terror' || stage === 'landfall') ? ' tremble' : ''}${!calm && running && cat >= 4 ? ' quake' : ''}`} id="main">
      {/* The village: calm by day, cross-fading to the haunted night as dread rises. */}
      <div className="scene" aria-hidden="true">
        <img {...scene("hero-calm")} sizes="100vw" alt="" />
        <img {...scene("hero-haunted")} sizes="100vw" alt="" style={{ opacity: Math.min(1, Math.max(0, (dread - 12) / 45)) }} />
      </div>
      <RainCanvas dread={dread} calm={calm} />
      <Cracks dread={dread} calm={calm} />
      <Lightning stage={stage} calm={calm} running={running} onThunder={() => sound && synth.current.thunder()} />
      <Flashlight stage={stage} calm={calm} />

      <div className="hud">
        <div className="hud-title">
          <img className="hud-duppy" src={mascotFor(stage)} alt="" width={56} height={56} />
        <h1 className="q-title">
          {t('replay.title')} · {storm.name} {storm.year}
        </h1>
        </div>
        <p className="muted">
          {placeName} · {cat > 0 ? t('replay.category', { n: cat }) : t('replay.tropical')} · {Math.round(s.kt)} kt ·{' '}
          {s.hoursToClosest >= 0 ? t('replay.eta', { h: hours }) : t('replay.etaPast', { h: hours })}
        </p>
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
      </div>

      {!started && <HowTo className="card replay-howto" steps={["night.how1", "night.how2", "night.how3", "night.how4"]} />}
      <Suspense fallback={<div className="map map-loading" aria-hidden="true" />}>
        <StormMap replay={replay} progress={progress} label={t('replay.map')} />
      </Suspense>

      <div className="row controls">
        <button type="button" className="btn primary" onClick={() => { void startSound(); if (done) restart(); else { setStarted(true); setPlaying(!playing) } }}>
          {playing ? <Pause aria-hidden size={18} /> : done ? <RotateCcw aria-hidden size={18} /> : <Play aria-hidden size={18} />}{' '}
          {playing ? t('replay.pause') : done ? t('replay.restart') : t('replay.play')}
        </button>
        <button type="button" className="btn ghost" onClick={toggleSound} aria-pressed={sound}>
          {sound ? <Volume2 aria-hidden size={18} /> : <VolumeX aria-hidden size={18} />} {t(sound ? 'sound.on' : 'sound.off')}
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
      <section aria-labelledby="pack-h" className="card">
        <div className="pack-head">
          <h2 id="pack-h" className="h2">
            {t('replay.packed', { done: critical.length - missing.length, total: critical.length })}
          </h2>
          {Number.isFinite(slots) && (
            <output className={`bag${packed.length >= slots ? ' full' : ''}`}>{t('bag.label', { used: packed.length, max: slots })}</output>
          )}
        </div>
        <p className="household">
          {t('replay.household', { n: plan.people })}
          {profile.babies > 0 ? ` · 👶 ${profile.babies}` : ''}
          {profile.pets > 0 ? ` · 🐾 ${profile.pets}` : ''}
          {profile.medicalNeeds ? ` · 💊` : ''}
          {profile.mobilityNeeds ? ` · ♿` : ''} · {t(`house.${profile.houseType}` as Key)}
        </p>
        {bagMsg ? <p className="bag-msg">{t(bagMsg)}</p> : packed.length === 0 && <p className="muted">{t('replay.tap')}</p>}
        <div className="pack-grid">
          {grid.map((g) =>
            g.kind === 'decoy' ? (
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label
              <button key={g.id} type="button" aria-pressed={packed.includes(g.id)} className={`pack decoy${packed.includes(g.id) ? ' on' : ''}`} onClick={() => pack(g.id)}>
                <DecoyIcon className="pack-icon" id={g.id} size={40} />
                <span className="pack-text">
                  <span>{t(`decoy.${g.id}` as Key)}</span>
                </span>
              </button>
            ) : (
              // The visible item name and quantity are the button's name; the linter cannot see runtime text. axe checks it in tests/e2e/a11y.spec.ts.
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label
              <button
                key={g.k.id}
                type="button"
                aria-pressed={packed.includes(g.k.id)}
                className={`pack${packed.includes(g.k.id) ? ' on' : ''}${g.k.priority === 'critical' && !packed.includes(g.k.id) && (stage === 'terror' || stage === 'landfall') ? ' haunt' : ''}`}
                onClick={() => pack(g.k.id)}
              >
                <KitIcon className="pack-icon" id={g.k.id} size={40} />
                <span className="pack-text">
                  <span>{t(`kit.${g.k.id}` as Key)}</span>
                  <small>
                    {g.k.quantity} {t(`unit.${g.k.unit}` as Key)}
                    {calm && g.k.priority === 'critical' ? ` · ${t('hint.must')}` : ''}
                  </small>
                </span>
              </button>
            ),
          )}
        </div>
      </section>

      {toast && (
        <output className={`surprise ${toast.ok ? "good" : "bad"}`}>
          <img src={img(`event-${toast.event.id.replace(/_/g, '-')}.webp`)} alt="" width={160} height={100} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <div>
            <strong>{t(`surprise.${toast.event.id}` as Key)}</strong>
            <p>{t(`surprise.${toast.event.id}.${toast.ok ? 'ok' : 'bad'}` as Key)}</p>
          </div>
        </output>
      )}

    </main>
  )
}
