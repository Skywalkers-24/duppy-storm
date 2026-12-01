import { useEffect, useMemo, useRef, useState } from 'react'
import { DECOY_REASONS, DECOYS, rng } from '../../core/game'
import { emptyGrab, floaterView, grab, scoreGrab, setupGrab, visibleAt, type GrabState } from '../../core/grab'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { playUi } from '../audio/ui-sound'
import { DecoyIcon, KitIcon } from '../components/KitIcon'
import { HowTo } from '../components/HowTo'
import { useApp } from '../ctx'
import { RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'grabbing' | 'done'

/**
 * Grab & Go: the storm is minutes away and your things drift through the dark house, fading as they go.
 * Tap to grab them into a bag that only holds so much. Every floater is a native button.
 */
export function Grab() {
  const { t, go, plan, difficulty, calm, sound, saveResult, best } = useApp()
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const setup = useMemo(() => setupGrab(plan, difficulty, rng(seed), calm), [plan, difficulty, seed, calm])
  const [phase, setPhase] = useState<Phase>('ready')
  const [time, setTime] = useState(0)
  const [st, setSt] = useState<GrabState>(emptyGrab)
  const stRef = useRef(st)
  const timeRef = useRef(0)
  const [note, setNote] = useState('')
  const [prevBest, setPrevBest] = useState(-1)
  const synth = useRef(new Synth())
  const resultRef = useRef<HTMLHeadingElement>(null)
  const name = (id: string) => t(((DECOYS as readonly string[]).includes(id) ? `decoy.${id}` : `kit.${id}`) as Key)

  // The clock. Ends when time runs out.
  useEffect(() => {
    if (phase !== 'grabbing') return
    let raf = 0
    let last = -1
    const tick = (now: number) => {
      if (last < 0) last = now
      const dt = Math.min(now - last, 100) / 1000
      last = now
      timeRef.current = Math.min(setup.seconds, timeRef.current + dt)
      setTime(timeRef.current)
      if (sound) synth.current.update(calm ? 12 : Math.round(25 + 55 * (timeRef.current / setup.seconds)), calm)
      if (timeRef.current >= setup.seconds) {
        setPhase('done')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, setup.seconds, sound, calm])

  useEffect(() => {
    if (phase !== 'done') return
    const sc = scoreGrab(setup, stRef.current)
    saveResult(`grab:${difficulty}`, sc.score)
    playUi('zip')
    window.setTimeout(() => playUi(sc.missing.length === 0 ? 'win' : 'lose'), 450)
    synth.current.stop()
    resultRef.current?.focus()
  }, [phase, setup, difficulty, saveResult])

  useEffect(() => {
    if (phase === 'grabbing' && sound) void synth.current.start()
    else synth.current.stop()
  }, [sound, phase])
  useEffect(() => {
    const s = synth.current
    return () => s.dispose()
  }, [])

  const start = () => {
    setSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    stRef.current = emptyGrab()
    setSt(stRef.current)
    timeRef.current = 0
    setTime(0)
    setNote('')
    setPrevBest(best[`grab:${difficulty}`] ?? -1)
    setPhase('grabbing')
  }

  const onGrab = (key: number, item: string) => {
    const r = grab(setup, stRef.current, key, timeRef.current)
    stRef.current = r.state
    setSt(r.state)
    if (r.result === 'ok') {
      playUi('place')
      setNote(t('grab.got', { item: name(item) }))
    } else if (r.result === 'full') {
      playUi('error')
      setNote(t('grab.full'))
    } else if (r.result === 'again') setNote(t('grab.already', { item: name(item) }))
  }

  const floating = phase === 'grabbing' ? visibleAt(setup, st.grabbed, time) : []
  const left = Math.max(0, Math.ceil(setup.seconds - time))
  const sc = scoreGrab(setup, st)

  return (
    <main className="screen grab-screen" id="main">
      <RainCanvas dread={phase === 'grabbing' ? 30 + Math.round(50 * (time / setup.seconds)) : 20} calm={calm} />
      <div className="game-top">
        <h1 className="q-title">{t('grab.title')}</h1>
        {phase === 'grabbing' && (
          <p className="game-hud">
            <span>{t('grab.left', { s: left })}</span>
            <output className="sr-only">{left === 20 || left === 10 || left === 5 ? t('grab.left', { s: left }) : ''}</output>
            <span className={st.bag.length >= setup.slots ? 'heavy' : ''}>{t('grab.bag', { used: st.bag.length, max: setup.slots })}</span>
          </p>
        )}
      </div>
      {phase === 'grabbing' && (
        <div className="timer-bar candle" aria-hidden="true">
          <div style={{ width: `${(100 * (setup.seconds - time)) / setup.seconds}%` }} />
        </div>
      )}

      {phase === 'ready' && (
        <section className="card game-intro">
          <img src={img('found-the-gaps.webp')} alt="" width={960} height={640} />
          <HowTo steps={['grab.how1', 'grab.how2', 'grab.how3', 'grab.how4']} />
          <button type="button" className="btn primary big" onClick={start}>
            {t('grab.start')}
          </button>
        </section>
      )}

      {phase === 'grabbing' && (
        <div className="grab-layout">
          <section className="grab-field" aria-label={t('grab.field')}>
            <img className="grab-bg" src={img('hero-haunted-960.webp')} alt="" />
            {floating.map((f) => {
              const v = floaterView(f, time)
              return (
                // The visible item name is the button's name; axe checks it in the e2e tests.
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label
                <button
                  key={f.key}
                  type="button"
                  className={`floater${f.kind === 'decoy' ? ' decoy' : ''}`}
                  style={{ left: `${v.x * 100}%`, top: `${v.y * 100}%`, opacity: v.opacity }}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    onGrab(f.key, f.item)
                  }}
                  onClick={(e) => {
                    // Keyboard (Enter / Space) arrives as a click with no pointer.
                    if (e.detail === 0) onGrab(f.key, f.item)
                  }}
                >
                  {f.kind === 'decoy' ? <DecoyIcon className="pack-icon" id={f.item} size={44} /> : <KitIcon className="pack-icon" id={f.item} size={44} />}
                  <span>{name(f.item)}</span>
                </button>
              )
            })}
          </section>
          <aside className="card grab-side">
            <output className="def-note">{note || t('grab.how2')}</output>
            <h2 className="h3">{t('grab.inBag')}</h2>
            <ul className="grab-bag">
              {st.bag.map((id) => (
                <li key={id} className={(DECOYS as readonly string[]).includes(id) ? 'decoy' : setup.critical.includes(id) ? 'must' : ''}>
                  {(DECOYS as readonly string[]).includes(id) ? <DecoyIcon className="pack-icon" id={id} size={24} /> : <KitIcon className="pack-icon" id={id} size={24} />}
                  {name(id)}
                </li>
              ))}
            </ul>
            <button type="button" className="btn ghost" onClick={() => setPhase('done')}>
              {t('replay.finish')}
            </button>
          </aside>
        </div>
      )}

      {phase === 'done' && (
        <section className="card game-result" aria-labelledby="gr-h">
          <h2 id="gr-h" className="title" tabIndex={-1} ref={resultRef}>
            {t('score.title', { score: sc.score })}
          </h2>
          {sc.score > prevBest && <p className="best">{t('score.newBest')}</p>}
          <p>{t('grab.result', { crit: sc.criticalGot, critTotal: sc.criticalTotal })}</p>
          {sc.missing.length > 0 && (
            <>
              <h3 className="h3">{t('grab.missing')}</h3>
              <ul className="list">
                {sc.missing.map((id) => (
                  <li key={id}>{t(`kit.${id}` as Key)}</li>
                ))}
              </ul>
            </>
          )}
          {sc.decoys.length > 0 && (
            <>
              <h3 className="h3">{t('grab.decoys')}</h3>
              <ul className="list">
                {sc.decoys.map((d) => (
                  <li key={d}>
                    <strong>{t(`decoy.${d}` as Key)}</strong>: {t((DECOY_REASONS.includes(d) ? `decoy.${d}.why` : 'decoy.why') as Key)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="row">
            <button type="button" className="btn primary" onClick={start}>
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
