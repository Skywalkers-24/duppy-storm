import { RotateCw } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { bagItems, bagSettingsFor, bagKg, canPlace, fitsWeight, occupancy, scoreBag, sizeOf, type BagItem, type Placement } from '../../core/bag'
import { rng } from '../../core/game'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { DecoyIcon, KitIcon } from '../components/KitIcon'
import { HowTo } from '../components/HowTo'
import { useApp } from '../ctx'
import { playUi } from '../audio/ui-sound'
import { RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'packing' | 'done'

function ItemIcon({ item, size }: { item: BagItem; size: number }) {
  return item.kind === 'decoy' ? (
    <DecoyIcon id={item.id} size={size} />
  ) : (
    <KitIcon id={item.id} size={size} />
  )
}

/** Shape preview: the item's footprint as little squares. */
function Shape({ w, h }: { w: number; h: number }) {
  return (
    <span className="shape" style={{ gridTemplateColumns: `repeat(${w}, 8px)` }} aria-hidden="true">
      {Array.from({ length: w * h }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  )
}

/**
 * Duppy's Bag: a packing puzzle. Tap an item, then a space in the bag (works with touch, mouse and keyboard).
 * R or the Rotate button turns the item. The storm timer is off in gentle mode.
 */
export function Bag() {
  const { t, go, plan, difficulty, calm, sound, saveResult, best } = useApp()
  const { cols, rows, seconds, maxKg } = useMemo(() => bagSettingsFor(plan, difficulty), [plan, difficulty])
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const items = useMemo(() => bagItems(plan, difficulty, rng(seed)), [plan, difficulty, seed])
  const [placed, setPlaced] = useState<Placement[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [rotated, setRotated] = useState(false)
  const [hover, setHover] = useState<[number, number] | null>(null)
  const [phase, setPhase] = useState<Phase>('ready')
  const [left, setLeft] = useState(seconds)
  // Messages are stored as keys, so switching language mid-game re-translates them.
  const [msg, setMsg] = useState<{ k: Key; v?: Record<string, string | number> } | null>(null)
  const resultRef = useRef<HTMLHeadingElement>(null)
  const [prevBest, setPrevBest] = useState(-1)
  const synth = useRef(new Synth())
  const timed = !calm

  const sel = items.find((i) => i.id === selected) ?? null
  const result = scoreBag(items, placed, cols, rows, maxKg)
  const name = (i: BagItem) => t((i.kind === 'decoy' ? `decoy.${i.id}` : `kit.${i.id}`) as Key)

  useEffect(() => {
    if (phase !== 'packing' || !timed) return
    if (left <= 0) {
      finish()
      return
    }
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
    // finish reads the latest state when it runs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, left, timed])

  useEffect(() => {
    if (phase !== 'packing') return
    const onKey = (e: KeyboardEvent) => {
      // Plain R only: not Ctrl/Cmd+R (reload) and not while a form control (the language list) has focus.
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
      if (e.key === 'r' || e.key === 'R') setRotated((r) => !r)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  // The storm gets louder as time runs out.
  useEffect(() => {
    if (phase === "packing") synth.current.update(calm ? 12 : Math.round(80 * (1 - left / seconds)), calm)
  }, [phase, left, seconds, calm])
  // The header Sound switch can mute or unmute the storm mid-game.
  useEffect(() => {
    if (phase !== 'packing') return
    if (sound) void synth.current.start()
    else synth.current.stop()
  }, [sound, phase])
  useEffect(() => {
    const s = synth.current
    return () => s.dispose()
  }, [])
  // When the bag is zipped, move focus to the result so keyboard and screen-reader users hear it.
  useEffect(() => {
    if (phase === 'done') resultRef.current?.focus()
  }, [phase])

  const start = async () => {
    setSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    setPlaced([])
    setSelected(null)
    setRotated(false)
    setLeft(seconds)
    setMsg(null)
    setPrevBest(best[`bag:${difficulty}`] ?? -1)
    setPhase('packing')
    if (!sound) return
    await synth.current.start()
    synth.current.update(calm ? 12 : 10, calm)
  }

  function finish() {
    playUi("zip")
    const won = scoreBag(items, placed, cols, rows, maxKg).score >= 60
    window.setTimeout(() => playUi(won ? "win" : "lose"), 450)
    setPhase('done')
    synth.current.stop()
    saveResult(`bag:${difficulty}`, scoreBag(items, placed, cols, rows, maxKg).score)
  }

  const tryPlace = (x: number, y: number) => {
    if (!sel) return setMsg({ k: 'bag.pick' })
    if (!fitsWeight(items, placed, sel.id, maxKg)) {
      setMsg({ k: 'bag.tooHeavy', v: { kg: sel.kg, max: maxKg } })
      playUi("error")
      return
    }
    if (canPlace(items, placed, cols, rows, sel.id, x, y, rotated)) {
      setPlaced((p) => [...p, { id: sel.id, x, y, rotated }])
      playUi("place")
      setSelected(null)
      setRotated(false)
      setMsg(null)
    } else {
      setMsg({ k: 'bag.noFit' })
      playUi("error")
    }
  }

  const ghost = sel && hover ? { ...sizeOf(sel, rotated), x: hover[0], y: hover[1], ok: canPlace(items, placed, cols, rows, sel.id, hover[0], hover[1], rotated) } : null
  // Spaces under a placed item are hidden, so they leave the tab order (the item itself is the control).
  const taken = occupancy(items, placed, cols, rows)
  const tray = items.filter((i) => !placed.some((p) => p.id === i.id))
  const pct = Math.round((100 * result.cellsUsed) / result.cellsTotal)
  const kg = bagKg(items, placed)
  const kgPct = Math.min(100, Math.round((100 * kg) / maxKg))

  return (
    <main className="screen bag-screen" id="main">
      <RainCanvas dread={phase === 'packing' && timed ? 20 + Math.round(50 * (1 - left / seconds)) : 15} calm={calm} />
      <div className="game-top">
        <h1 className="q-title">{t('bag.title')}</h1>
        {phase === 'packing' && (
          <p className="game-hud">
            {/* The countdown is plain text; only 30, 10 and 5 s are announced (a live region every second is noise). */}
            {timed && <span>{t('bag.left', { s: left })}</span>}
            {timed && <output className="sr-only">{left === 30 || left === 10 || left === 5 ? t('bag.left', { s: left }) : ''}</output>}
            <span>{t('bag.cells', { used: result.cellsUsed, total: result.cellsTotal })}</span>
            <span className={kgPct >= 90 ? 'heavy' : ''}>{t('bag.weight', { kg, max: maxKg })}</span>
          </p>
        )}
      </div>
      {phase === 'packing' && timed && (
        <div className="timer-bar candle" aria-hidden="true">
          <div style={{ width: `${(100 * left) / seconds}%` }} />
        </div>
      )}

      {phase === 'ready' && (
        <section className="card game-intro">
          <img src={img('found-the-gaps.webp')} alt="" width={960} height={640} />
          <HowTo steps={['bag.how1', 'bag.how2', 'bag.how3', 'bag.how4']} />
          <button type="button" className="btn primary big" onClick={() => void start()}>
            {t('bag.start')}
          </button>
        </section>
      )}

      {phase === 'packing' && (
        <div className="bag-layout">
          <section className="card bag-tray" aria-labelledby="tray-h">
            <h2 id="tray-h" className="h2">
              {t('bag.tray')}
            </h2>
            <div className="tray-grid">
              {tray.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  className={`tray-item${selected === i.id ? ' on' : ''}${i.kind === 'decoy' ? ' decoy' : ''}`}
                  aria-pressed={selected === i.id}
                  onClick={() => {
                    setSelected(selected === i.id ? null : i.id)
                    setRotated(false)
                    setMsg(null)
                  }}
                >
                  <ItemIcon item={i} size={36} />
                  <span className="tray-name">
                    {name(i)}
                    <small>{i.kg} kg</small>
                  </span>
                  <Shape {...sizeOf(i, selected === i.id && rotated)} />
                </button>
              ))}
            </div>
          </section>

          <section className="bag-side" aria-labelledby="bag-h">
            <h2 id="bag-h" className="sr-only">
              {t('bag.grid')}
            </h2>
            <div className="bag-tools">
              <output className="bag-status">
                {msg ? t(msg.k, msg.v) : sel ? (ghost ? `${t(ghost.ok ? 'bag.fitsHere' : 'bag.noFitHere')} · ${name(sel)}` : t('bag.selected', { item: name(sel) })) : t('bag.pick')}
              </output>
              <button type="button" className="btn ghost" onClick={() => setRotated((r) => !r)} disabled={!sel}>
                <RotateCw aria-hidden size={18} /> {t('bag.rotate')}
              </button>
            </div>
            <div className="bag-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}` }} onPointerLeave={() => setHover(null)}>
              {Array.from({ length: rows * cols }, (_, k) => {
                const x = k % cols
                const y = Math.floor(k / cols)
                return (
                  <button
                    key={k}
                    type="button"
                    className="bag-cell"
                    style={{ gridColumn: x + 1, gridRow: y + 1 }}
                    aria-label={t('bag.space', { x: x + 1, y: y + 1 })}
                    tabIndex={taken[y]?.[x] ? -1 : undefined}
                    onPointerEnter={() => setHover([x, y])}
                    onFocus={() => setHover([x, y])}
                    onClick={() => tryPlace(x, y)}
                  />
                )
              })}
              {ghost && (
                <div className={`bag-ghost ${ghost.ok ? 'ok' : 'bad'}`} style={{ gridColumn: `${ghost.x + 1} / span ${ghost.w}`, gridRow: `${ghost.y + 1} / span ${ghost.h}` }} aria-hidden="true">
                  {ghost.ok ? '✓' : '✗'}
                </div>
              )}
              {placed.map((p) => {
                const i = items.find((x) => x.id === p.id) as BagItem
                const s = sizeOf(i, p.rotated)
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    className={`bag-placed${i.kind === 'decoy' ? ' decoy' : ''}`}
                    style={{ gridColumn: `${p.x + 1} / span ${s.w}`, gridRow: `${p.y + 1} / span ${s.h}` }}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.18 }}
                    aria-label={t('bag.remove', { item: name(i) })}
                    onClick={() => setPlaced((xs) => xs.filter((x) => x.id !== p.id))}
                  >
                    <ItemIcon item={i} size={40} />
                    <span>{name(i)}</span>
                  </motion.button>
                )
              })}
            </div>
            <div className="bag-meters" aria-hidden="true">
              <span>{t('bag.spaceLabel')}</span>
              <div className="bag-fill"><div style={{ width: `${pct}%` }} /></div>
              <span>{t('bag.weightLabel')}</span>
              <div className={`bag-fill kg${kgPct >= 90 ? ' heavy' : ''}`}><div style={{ width: `${kgPct}%` }} /></div>
            </div>
            <button type="button" className="btn primary big" onClick={finish}>
              {t('bag.zip')}
            </button>
          </section>
        </div>
      )}

      {phase === 'done' && (
        <section className="card game-result" aria-labelledby="br-h">
          <h2 id="br-h" className="title" tabIndex={-1} ref={resultRef}>
            {t('score.title', { score: result.score })}
          </h2>
          {result.score > prevBest && <p className="best">{t('score.newBest')}</p>}
          <p>{t('bag.result', { crit: result.criticalPacked, critTotal: result.criticalTotal })}</p>
          {result.decoysPacked > 0 && <p className="muted">{t('bag.decoys', { n: result.decoysPacked })}</p>}
          {result.missingCritical.length > 0 && (
            <>
              <h3 className="h3">{t('bag.missing')}</h3>
              <ul className="list">
                {result.missingCritical.map((id) => (
                  <li key={id}>{t(`kit.${id}` as Key)}</li>
                ))}
              </ul>
            </>
          )}
          <div className="row">
            <button type="button" className="btn primary" onClick={() => void start()}>
              {t('bag.again')}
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
