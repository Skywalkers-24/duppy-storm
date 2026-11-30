import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rng } from '../../core/game'
import { GRAB_SETTINGS, buildGrabRound, scoreGrab, type GrabSpawn } from '../../core/grab'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { KitIcon } from '../components/KitIcon'
import { useApp } from '../ctx'
import { Flashlight, RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'playing' | 'done'

/**
 * Midnight Grab. Items appear in cupboard doors for a moment. Tap the useful ones before they vanish.
 * Gentle mode gives every item 50% more time (WCAG 2.2.1: time limits can be extended).
 */
export function Grab() {
  const { t, go, plan, difficulty, calm, saveResult, best } = useApp()
  const [phase, setPhase] = useState<Phase>('ready')
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const [elapsed, setElapsed] = useState(0)
  const [grabbed, setGrabbed] = useState<number[]>([])
  const [flash, setFlash] = useState<{ index: number; good: boolean } | null>(null)
  // Best score before this round, captured at the start, so the result screen can say 'new best'.
  const [prevBest, setPrevBest] = useState<number>(-1)
  const synth = useRef(new Synth())
  const settings = GRAB_SETTINGS[difficulty]
  const slow = calm ? 1.5 : 1
  const totalMs = settings.seconds * 1000 * slow

  const round = useMemo(
    () => buildGrabRound(plan, difficulty, rng(seed)).map((s) => ({ ...s, atMs: s.atMs * slow, visibleMs: s.visibleMs * slow })),
    [plan, difficulty, seed, slow],
  )

  useEffect(() => {
    if (phase !== 'playing') return
    let raf = 0
    const t0 = performance.now() - elapsed
    const tick = (now: number) => {
      const e = now - t0
      setElapsed(Math.min(e, totalMs))
      if (e >= totalMs) setPhase('done')
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // elapsed is read once when play starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, totalMs])

  useEffect(() => () => synth.current.stop(), [])

  const result = useMemo(() => scoreGrab(plan, round, grabbed), [plan, round, grabbed])
  const newBest = phase === "done" && result.score > prevBest

  useEffect(() => {
    if (phase === 'done') saveResult(`grab:${difficulty}`, result.score)
    // save once when the round ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const start = async () => {
    setSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    setGrabbed([])
    setElapsed(0)
    setPrevBest(best[`grab:${difficulty}`] ?? -1)
    setPhase('playing')
    if (!calm) {
      await synth.current.start()
      synth.current.update(55, false)
    }
  }

  const grab = (s: GrabSpawn) => {
    if (grabbed.includes(s.index)) return
    setGrabbed((g) => [...g, s.index])
    const good = s.item.kind === 'kit'
    setFlash({ index: s.index, good })
    if (!calm && !good) synth.current.knock(1)
    window.setTimeout(() => setFlash((f) => (f?.index === s.index ? null : f)), 500)
  }

  const visible = phase === 'playing' ? round.filter((s) => elapsed >= s.atMs && elapsed < s.atMs + s.visibleMs && !grabbed.includes(s.index)) : []
  const byDoor = new Map(visible.map((s) => [s.door, s]))
  const left = Math.ceil((totalMs - elapsed) / 1000)
  const name = (s: GrabSpawn) => (s.item.kind === 'decoy' ? t(`decoy.${s.item.id}` as Key) : t(`kit.${s.item.id}` as Key))

  return (
    <main className="screen grab-screen" id="main">
      <RainCanvas dread={35} calm={calm} />
      <Flashlight stage={phase === 'playing' ? 'landfall' : 'terror'} calm={calm} />
      <div className="grab-head">
        <h1 className="q-title">{t('grab.title')}</h1>
        {phase === 'playing' && (
          <p className="grab-hud">
            <output>{t('grab.left', { s: left })}</output> · <span>{t('grab.got', { n: grabbed.length })}</span>
          </p>
        )}
      </div>
      {phase === 'playing' && (
        <div className="timer-bar" aria-hidden="true">
          <div style={{ width: `${100 - (100 * elapsed) / totalMs}%` }} />
        </div>
      )}

      {phase === 'ready' && (
        <section className="card grab-intro">
          <img src={img('event-power-out.webp')} alt="" width={640} height={400} />
          <p>{t('grab.hint')}</p>
          <button type="button" className="btn primary big" onClick={() => void start()}>
            {t('grab.start')}
          </button>
        </section>
      )}

      {phase === 'playing' && (
        <div className={`doors doors-${settings.doors}`}>
          {Array.from({ length: settings.doors }, (_, door) => {
            const s = byDoor.get(door)
            return (
              <div key={door} className="door">
                <AnimatePresence>
                  {s && (
                    <motion.button
                      key={s.index}
                      type="button"
                      className={`door-item ${s.item.kind}`}
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      transition={{ duration: 0.15 }}
                      onClick={() => grab(s)}
                    >
                      {s.item.kind === 'decoy' ? (
                        <img src={img(`decoy-${s.item.id.replace(/_/g, '-')}.webp`)} alt="" width={72} height={72} />
                      ) : (
                        <KitIcon id={s.item.id} size={72} />
                      )}
                      <span>{name(s)}</span>
                    </motion.button>
                  )}
                </AnimatePresence>
                {flash && round[flash.index]?.door === door && <span className={`door-flash ${flash.good ? 'good' : 'bad'}`} aria-hidden="true" />}
              </div>
            )
          })}
        </div>
      )}

      {phase === 'done' && (
        <section className="card grab-result" aria-labelledby="gr-h">
          <h2 id="gr-h" className="title">
            {t('score.title', { score: result.score })}
          </h2>
          {newBest && <p className="best">{t('score.newBest')}</p>}
          <p>{t('grab.result', { crit: result.criticalGrabbed, critTotal: result.criticalTotal, high: result.highGrabbed, highTotal: result.highTotal })}</p>
          <p className="muted">{t('grab.decoys', { n: result.decoysGrabbed })}</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => void start()}>
              {t('grab.again')}
            </button>
            <button type="button" className="btn ghost" onClick={() => go('plan')}>
              {t('survived.plan')}
            </button>
            <button type="button" className="btn ghost" onClick={() => go('games')}>
              {t('games.title')}
            </button>
          </div>
        </section>
      )}
    </main>
  )
}
