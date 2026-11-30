import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FLOOD_POINTS, FLOOD_SETTINGS, PICKUP_EMOJI, buildFloodMap, depthCm, describeSquare, isFlooded, pathTo, risingSoon, scoreFlood, walkable, type PickupId } from '../../core/flood'
import { FloodTile } from '../components/FloodTile'
import { rng } from '../../core/game'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { HowTo } from '../components/HowTo'
import { useApp } from '../ctx'
import { playUi } from '../audio/ui-sound'
import { Lightning, RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'running' | 'done'
type End = 'won' | 'drowned' | 'caught'

/** How long one tap-to-walk step takes. */
const WALK_MS = 170

/**
 * Flood Run. The village is a grid; water spreads from the sea, low roads first.
 * Tap any dry street to walk there, or use the arrow keys or the pad, one step at a time.
 * Gentle mode slows the water by 60%.
 */
export function Flood() {
  const { t, go, difficulty, calm, sound, saveResult, best } = useApp()
  const settings = FLOOD_SETTINGS[difficulty]
  const tickMs = Math.round(settings.tickMs * (calm ? 1.6 : 1))
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const map = useMemo(() => buildFloodMap(difficulty, rng(seed)), [difficulty, seed])
  const [pos, setPos] = useState<[number, number]>(map.home)
  const [tick, setTick] = useState(0)
  const [steps, setSteps] = useState(0)
  const [helped, setHelped] = useState(false)
  const [got, setGot] = useState<PickupId[]>([])
  const [phase, setPhase] = useState<Phase>('ready')
  const [end, setEnd] = useState<End | null>(null)
  const [prevBest, setPrevBest] = useState(-1)
  const [note, setNote] = useState<Key | null>(null)
  /** Squares still to walk after a tap (drawn as a trail). */
  const [trail, setTrail] = useState<[number, number][]>([])
  const synth = useRef(new Synth())
  const queue = useRef<[number, number][]>([])
  const resultRef = useRef<HTMLHeadingElement>(null)

  const n = map.size

  const stop = useCallback(
    (how: End, s: number, h: boolean, p: number) => {
      queue.current = []
      setTrail([])
      setEnd(how)
      setPhase('done')
      synth.current.stop()
      saveResult(`flood:${difficulty}`, scoreFlood(map, { reached: how === 'won', drowned: how !== 'won', steps: s, helpedNeighbour: h, pickups: p }).score)
    },
    [difficulty, map, saveResult],
  )

  const tickRef = useRef(0)
  // The water clock. If water reaches the square you stand on, the run is over.
  const live = useRef({ pos, steps, helped, got: got.length })
  useEffect(() => {
    live.current = { pos, steps, helped, got: got.length }
  }, [pos, steps, helped, got])
  useEffect(() => {
    if (phase !== 'running') return
    // The next tick is computed here, not inside a state updater: updaters must stay free of side effects.
    let k = tickRef.current
    const id = window.setInterval(() => {
      k += 1
      tickRef.current = k
      setTick(k)
      const [x, y] = live.current.pos
      if (map.tiles[y][x] !== 'shelter' && isFlooded(map, x, y, k)) {
        playUi('lose')
        stop('caught', live.current.steps, live.current.helped, live.current.got)
      }
      synth.current.update(calm ? 15 : Math.min(85, 20 + k * 2), calm)
    }, tickMs)
    return () => window.clearInterval(id)
  }, [phase, tickMs, map, stop, calm])
  // The header Sound switch can mute or unmute the storm mid-run.
  useEffect(() => {
    if (phase !== 'running') return
    if (sound) void synth.current.start()
    else synth.current.stop()
  }, [sound, phase])
  useEffect(() => {
    const s = synth.current
    return () => s.dispose()
  }, [])
  useEffect(() => {
    if (phase === 'done') resultRef.current?.focus()
  }, [phase])

  const move = useCallback(
    (dx: number, dy: number) => {
      if (phase !== 'running') return false
      const [x, y] = pos
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) return false
      const tile = map.tiles[ny][nx]
      if (tile === 'hazard') {
        setNote('flood.blocked')
        playUi('error')
        return false
      }
      if (!walkable(tile) && tile !== 'sea') return false
      const s = steps + 1
      playUi('step')
      setSteps(s)
      setPos([nx, ny])
      setNote(null)
      if (tile === 'sea' || (tile !== 'shelter' && isFlooded(map, nx, ny, tick))) {
        if (!calm) synth.current.thunder()
        playUi('lose')
        stop('drowned', s, helped, got.length)
        return false
      }
      let h = helped
      if (tile === 'neighbour' && !helped) {
        h = true
        setHelped(true)
        if (!calm) synth.current.knock(3)
      }
      let g = got
      const pick = map.pickups.find((p) => p.x === nx && p.y === ny && !got.includes(p.id))
      if (pick) {
        g = [...got, pick.id]
        setGot(g)
        playUi('place')
      }
      if (tile === 'shelter') {
        playUi('win')
        stop('won', s, h, g.length)
      }
      return true
    },
    [phase, pos, n, map, steps, tick, helped, got, calm, stop],
  )

  // Tap-to-walk: one step every WALK_MS. It never walks you into water: it stops and warns instead.
  const moveRef = useRef(move)
  useEffect(() => {
    moveRef.current = move
  }, [move])
  useEffect(() => {
    if (phase !== 'running') return
    const id = window.setInterval(() => {
      const next = queue.current[0]
      if (!next) return
      const [x, y] = live.current.pos
      if (map.tiles[next[1]][next[0]] !== 'shelter' && isFlooded(map, next[0], next[1], tickRef.current)) {
        queue.current = []
        setTrail([])
        setNote('flood.waterAhead')
        playUi('error')
        return
      }
      queue.current = queue.current.slice(1)
      if (!moveRef.current(next[0] - x, next[1] - y)) {
        queue.current = []
        setTrail([])
      }
      setTrail(queue.current)
    }, WALK_MS)
    return () => window.clearInterval(id)
  }, [phase, map])

  const walkTo = (x: number, y: number) => {
    if (phase !== 'running') return
    if (Math.abs(pos[0] - x) + Math.abs(pos[1] - y) === 1) {
      queue.current = []
      setTrail([])
      move(x - pos[0], y - pos[1])
      return
    }
    const path = pathTo(map, pos, [x, y], tick)
    if (!path.length) {
      setNote(map.tiles[y][x] === 'hazard' ? 'flood.blocked' : 'flood.noPath')
      playUi('error')
      return
    }
    queue.current = path
    setTrail(path)
    setNote(null)
  }

  const step = (dx: number, dy: number) => {
    queue.current = []
    setTrail([])
    move(dx, dy)
  }

  useEffect(() => {
    if (phase !== 'running') return
    const onKey = (e: KeyboardEvent) => {
      // Arrow keys only (no single-letter shortcuts, WCAG 2.1.4), and never while a form control has focus.
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return
      const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]
      if (d) {
        e.preventDefault()
        queue.current = []
        setTrail([])
        moveRef.current(d[0], d[1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  const start = async () => {
    const s = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0
    setSeed(s)
    const m = buildFloodMap(difficulty, rng(s))
    queue.current = []
    setTrail([])
    setPos(m.home)
    setTick(0)
    tickRef.current = 0
    setSteps(0)
    setHelped(false)
    setGot([])
    setNote(null)
    setEnd(null)
    setPrevBest(best[`flood:${difficulty}`] ?? -1)
    setPhase('running')
    if (sound) await synth.current.start()
  }

  const result = end ? scoreFlood(map, { reached: end === 'won', drowned: end !== 'won', steps, helpedNeighbour: helped, pickups: got.length }) : null
  const isStreet = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && (walkable(map.tiles[y][x]) || map.tiles[y][x] === 'hazard')
  // How many ticks until water reaches the square you stand on: the danger bar.
  const left = Math.max(0, (map.floodAt[pos[1]]?.[pos[0]] ?? Infinity) - tick)
  const safeHere = map.tiles[pos[1]][pos[0]] === 'shelter' || !Number.isFinite(left)
  const dangerPct = safeHere ? 0 : Math.max(0, Math.min(100, 100 - left * 12))
  // The four squares around the player, in words (the drawn map is hidden from screen readers).
  const word = (dx: number, dy: number) => {
    const d = describeSquare(map, pos[0] + dx, pos[1] + dy, tick, got)
    return t(`flood.sq.${d.word}` as Key, { cm: d.cm ?? 0 })
  }
  const around = t('flood.around', { n: word(0, -1), e: word(1, 0), s: word(0, 1), w: word(-1, 0) })

  return (
    <main className="screen flood-screen" id="main">
      <RainCanvas dread={phase === 'running' ? 60 : 30} calm={calm} />
      <Lightning stage="terror" calm={calm} running={phase === 'running'} onThunder={() => sound && synth.current.thunder()} />
      <div className="game-top">
        <h1 className="q-title">{t('flood.title')}</h1>
      </div>

      {phase === 'ready' && (
        <section className="card game-intro">
          <img src={img('intro-1-warning-960.webp')} alt="" width={960} height={540} />
          <HowTo steps={['flood.how1', 'flood.how2', 'flood.how3', 'flood.how4']} />
          {map.neighbour && <p className="muted">{t('flood.neighbourHint')}</p>}
          <button type="button" className="btn primary big" onClick={() => void start()}>
            {t('flood.start')}
          </button>
        </section>
      )}

      {phase !== 'ready' && (
        <div className="flood-layout">
          <p className="sr-only" aria-live="polite">
            {t('flood.map', { x: pos[0] + 1, y: pos[1] + 1 })} {around}{' '}
            {t('flood.toShelter', { n: Math.abs(map.shelter[0] - pos[0]) + Math.abs(map.shelter[1] - pos[1]) })}
          </p>
          <div className="flood-map" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden="true">
            {map.tiles.map((row, y) =>
              row.map((tile, x) => {
                const here = pos[0] === x && pos[1] === y
                const adj = Math.abs(pos[0] - x) + Math.abs(pos[1] - y) === 1
                const wet = tile !== 'shelter' && isFlooded(map, x, y, tick)
                const canGo = phase === 'running' && adj && walkable(tile) && !wet
                const pickup = map.pickups.find((p) => p.x === x && p.y === y && !got.includes(p.id))?.id
                const onPath = trail.some(([a, b]) => a === x && b === y)
                return (
                  // Tapping a square walks there. The arrow buttons and keys stay the accessible way to move.
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                  <div
                    key={`${x},${y}`}
                    className={`tile t-${tile}${wet ? ' wet' : ''}${canGo ? ' can-go' : ''}${onPath ? ' on-path' : ''}${trail.length > 0 && trail[trail.length - 1][0] === x && trail[trail.length - 1][1] === y ? ' target' : ''}`}
                    onClick={() => walkTo(x, y)}
                  >
                    <FloodTile
                      tile={tile}
                      x={x}
                      y={y}
                      height={map.height[y][x]}
                      links={[isStreet(x, y - 1), isStreet(x + 1, y), isStreet(x, y + 1), isStreet(x - 1, y)]}
                      depthCm={tile === 'shelter' ? 0 : depthCm(map, x, y, tick)}
                      rising={walkable(tile) && tile !== 'shelter' && risingSoon(map, x, y, tick)}
                      showDepth={adj && walkable(tile)}
                      helped={helped}
                      pickup={pickup}
                    />
                    {here && <span className="you">🚶</span>}
                  </div>
                )
              }),
            )}
          </div>

          <aside className="flood-side">
            {phase === 'running' && (
              <section className="card flood-status" aria-label={t('flood.status')}>
                <div className="flood-stats">
                  <div>
                    <small>{t('flood.stepsLabel')}</small>
                    <output>{steps}</output>
                  </div>
                  <div>
                    <small>{t('flood.supplies')}</small>
                    <strong>
                      {map.pickups.map((p) => (
                        <span key={p.id} className={got.includes(p.id) ? 'got' : 'todo'} aria-hidden="true">
                          {PICKUP_EMOJI[p.id]}
                        </span>
                      ))}{' '}
                      {got.length}/{map.pickups.length}
                    </strong>
                  </div>
                  {map.neighbour && (
                    <div>
                      <small>{t('flood.neighbourTile')}</small>
                      <strong>{helped ? '✓ 👵' : '👵 ?'}</strong>
                    </div>
                  )}
                </div>
                <div className="danger">
                  <span>{safeHere ? t('flood.safeHere') : t('flood.waterIn', { n: Math.max(1, Math.round((left * tickMs) / 1000)) })}</span>
                  <div className="danger-bar">
                    <div style={{ width: `${dangerPct}%` }} />
                  </div>
                </div>
                <output className={`flood-note${note ? ' warn' : ''}`}>{note ? t(note) : t('flood.tapHint')}</output>
                <div className="dpad">
                  <button type="button" className="btn round" aria-label={t('flood.up')} onClick={() => step(0, -1)}>
                    <ArrowUp aria-hidden />
                  </button>
                  <div className="dpad-row">
                    <button type="button" className="btn round" aria-label={t('flood.left')} onClick={() => step(-1, 0)}>
                      <ArrowLeft aria-hidden />
                    </button>
                    <button type="button" className="btn round" aria-label={t('flood.right')} onClick={() => step(1, 0)}>
                      <ArrowRight aria-hidden />
                    </button>
                  </div>
                  <button type="button" className="btn round" aria-label={t('flood.down')} onClick={() => step(0, 1)}>
                    <ArrowDown aria-hidden />
                  </button>
                </div>
              </section>
            )}

            {phase === 'done' && result && (
              <section className="card game-result" aria-labelledby="fr-h">
                <h2 id="fr-h" className="title" tabIndex={-1} ref={resultRef}>
                  {t('score.title', { score: result.score })}
                </h2>
                {result.score > prevBest && result.score > 0 && <p className="best">{t('score.newBest')}</p>}
                <p>{end === 'won' ? t('flood.won') : end === 'drowned' ? t('flood.drowned') : t('flood.caught')}</p>
                {end !== 'won' && <p className="lesson">{t('flood.lesson')}</p>}
                {result.reached && (
                  <dl className="breakdown">
                    <dt>{t('flood.scoreShelter')}</dt>
                    <dd>{result.parts.shelter} / {FLOOD_POINTS.shelter}</dd>
                    <dt>{t('flood.scoreSupplies', { got: got.length, total: map.pickups.length })}</dt>
                    <dd>{result.parts.supplies} / {FLOOD_POINTS.supplies}</dd>
                    {map.neighbour && (
                      <>
                        <dt>{t('flood.scoreNeighbour')}</dt>
                        <dd>{result.parts.neighbour} / {FLOOD_POINTS.neighbour}</dd>
                      </>
                    )}
                  </dl>
                )}
                <div className="row">
                  <button type="button" className="btn primary" onClick={() => void start()}>
                    {t('flood.again')}
                  </button>
                  <button type="button" className="btn ghost" onClick={() => go('games')}>
                    {t('games.title')}
                  </button>
                </div>
              </section>
            )}

            <section className="card flood-key" aria-labelledby="fk-h">
              <h2 id="fk-h" className="h3">
                {t('flood.key')}
              </h2>
              <ul className="flood-legend">
                <li><span className="lg">🚶</span> {t('flood.you')}</li>
                <li><span className="lg">🏠</span> {t('flood.home')}</li>
                <li><span className="lg">🏫</span> {t('flood.shelter')}</li>
                {map.neighbour && <li><span className="lg">👵</span> {t('flood.neighbourTile')}</li>}
                <li><span className="lg">🔦</span> {t('flood.pickupKey')}</li>
                <li><span className="lg">⚡</span> {t('flood.hazardKey')}</li>
                <li><span className="swatch low" /> {t('flood.low')}</li>
                <li><span className="swatch rise" /> {t('flood.rising')}</li>
                <li><span className="swatch wet" /> {t('flood.water')}</li>
              </ul>
            </section>
          </aside>
        </div>
      )}
    </main>
  )
}
