import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { categoryFor, dreadFor, stageFor } from '../../core/dread'
import { buildReplay, sample } from '../../core/storm'
import { STORMS } from '../../data/storms'
import type { Key } from '../../i18n'
import { Synth } from '../audio/synth'
import { loadStormMap } from '../components/load-map'
import { useApp } from '../ctx'
import { kitIcon, mascotFor, scene } from "../assets"
import { Cracks, Flashlight, Lightning, RainCanvas } from '../effects/Effects'

// The map brings the 50m world data (the biggest asset), so it loads only when the replay opens.
const StormMap = lazy(() => loadStormMap().then((m) => ({ default: m.StormMap })))

const DEFAULT_DURATION_MS = 75_000

/** `?replaySeconds=8` shortens the replay (used by the end-to-end tests and for quick demos). */
function replayDuration(): number {
  const v = Number(new URLSearchParams(window.location.search).get('replaySeconds'))
  return Number.isFinite(v) && v >= 3 && v <= 300 ? v * 1000 : DEFAULT_DURATION_MS
}

export function Replay() {
  const { t, go, stormId, user, calm, plan, packed, togglePacked, setStage, placeName, setHistory, addPackMark, resetPacked } = useApp()
  const storm = STORMS.find((s) => s.id === stormId) ?? STORMS[0]
  const replay = useMemo(() => buildReplay(storm, user), [storm, user])
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(false)
  const [whisperIdx, setWhisperIdx] = useState(0)
  const synth = useRef(new Synth())
  const duration = useMemo(() => replayDuration(), [])
  const historyRef = useRef<number[]>([])

  const s = sample(replay, progress)
  const dread = dreadFor(s.distanceKm, s.kt)
  const stage = stageFor(dread)
  const cat = categoryFor(s.kt)
  const done = progress >= 1

  useEffect(() => {
    setStage(stage)
  }, [stage, setStage])
  useEffect(
    () => () => {
      setStage('calm')
      synth.current.stop()
    },
    [setStage],
  )

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      setProgress((p) => {
        const n = Math.min(1, p + dt / duration)
        if (n >= 1) setPlaying(false)
        return n
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, duration])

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
    } else {
      await synth.current.start()
      setSound(true)
    }
  }

  const restart = () => {
    historyRef.current = []
    resetPacked()
    setProgress(0)
    setPlaying(true)
  }

  const pack = (id: string) => {
    if (!packed.includes(id)) addPackMark(progress)
    togglePacked(id)
  }

  const critical = plan.kit.filter((k) => k.priority === 'critical')
  const missing = critical.filter((k) => !packed.includes(k.id))
  const items = [...plan.kit].filter((k) => k.priority !== 'normal').sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'critical' ? -1 : 1))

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
    <main className={`screen replay stage-${stage}${!calm && (stage === 'terror' || stage === 'landfall') ? ' tremble' : ''}`} id="main">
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
          {placeName} · {cat > 0 ? t('replay.category', { n: cat }) : t('replay.tropical')} · {Math.round(s.kt)} kt ·{' '}
          {s.hoursToClosest >= 0 ? t('replay.eta', { h: hours }) : t('replay.etaPast', { h: hours })}
        </p>
        <div className="dread">
          <div className="dread-bar" aria-hidden="true">
            <div className="dread-fill" style={{ width: `${dread}%` }} />
          </div>
          <strong className="dread-stage">{t(`stage.${stage}` as Key)}</strong>
        </div>
        <meter className="sr-only" min={0} max={100} value={dread} aria-label={t('replay.dread')} />
        <output className="sr-only">{t(`stage.${stage}` as Key)}</output>
      </div>

      <Suspense fallback={<div className="map map-loading" aria-hidden="true" />}>
        <StormMap replay={replay} progress={progress} label={t('replay.map')} />
      </Suspense>

      <div className="row controls">
        <button type="button" className="btn primary" onClick={() => (done ? restart() : setPlaying(!playing))}>
          {playing ? <Pause aria-hidden size={18} /> : done ? <RotateCcw aria-hidden size={18} /> : <Play aria-hidden size={18} />}{' '}
          {playing ? t('replay.pause') : done ? t('replay.restart') : t('replay.play')}
        </button>
        <button type="button" className="btn ghost" onClick={toggleSound} aria-pressed={sound}>
          {sound ? <Volume2 aria-hidden size={18} /> : <VolumeX aria-hidden size={18} />} {t(sound ? 'sound.on' : 'sound.off')}
        </button>
        <button type="button" className="btn ghost" onClick={() => go('survived')}>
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
      {due && (
        <p className="due" role="note">
          ⏱ {t('plan.hoursBefore', { h: due.hoursBefore })}: {t(`step.${due.id}` as Key)}
        </p>
      )}
      <section aria-labelledby="pack-h" className="card">
        <h2 id="pack-h" className="h2">
          {t('replay.packed', { done: critical.length - missing.length, total: critical.length })}
        </h2>
        {packed.length === 0 && <p className="muted">{t('replay.tap')}</p>}
        <div className="pack-grid">
          {items.map((k) => (
            // The visible item name and quantity are the button's name; the linter cannot see runtime text. axe checks it in tests/e2e/a11y.spec.ts.
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label
            <button
              key={k.id}
              type="button"
              aria-pressed={packed.includes(k.id)}
              className={`pack${packed.includes(k.id) ? ' on' : ''}${k.priority === 'critical' && !packed.includes(k.id) && (stage === 'terror' || stage === 'landfall') ? ' haunt' : ''}`}
              onClick={() => pack(k.id)}
            >
              <img className="pack-icon" src={kitIcon(k.id)} alt="" width={40} height={40} loading="lazy" />
              <span className="pack-text">
                <span>{t(`kit.${k.id}` as Key)}</span>
                <small>
                  {k.quantity} {t(`unit.${k.unit}` as Key)}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
