import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FLOOD_SETTINGS, buildFloodMap, depthCm, isFlooded, risingSoon, scoreFlood, walkable } from '../../core/flood'
import { FloodTile } from '../components/FloodTile'
import { rng } from '../../core/game'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { HowTo } from '../components/HowTo'
import { useApp } from '../ctx'
import { playUi } from '../audio/ui-sound'
import { Lightning, RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'running' | 'done'
type End = 'won' | 'drowned' | 'caught'

/**
 * Flood Run. The village is a grid; water spreads from the sea, low roads first.
 * Arrow keys, the on-screen pad, or tapping a neighbouring square move one step.
 * Gentle mode slows the water by 60%.
 */
export function Flood() {
  const { t, go, difficulty, calm, saveResult, best } = useApp()
  const settings = FLOOD_SETTINGS[difficulty]
  const tickMs = Math.round(settings.tickMs * (calm ? 1.6 : 1))
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const map = useMemo(() => buildFloodMap(difficulty, rng(seed)), [difficulty, seed])
  const [pos, setPos] = useState<[number, number]>(map.home)
  const [tick, setTick] = useState(0)
  const [steps, setSteps] = useState(0)
  const [helped, setHelped] = useState(false)
  const [phase, setPhase] = useState<Phase>('ready')
  const [end, setEnd] = useState<End | null>(null)
  const [prevBest, setPrevBest] = useState(-1)
  const synth = useRef(new Synth())
  const n = map.size

  const stop = useCallback(
    (how: End, s: number, h: boolean) => {
      setEnd(how)
      setPhase('done')
      synth.current.stop()
      saveResult(`flood:${difficulty}`, scoreFlood(map, { reached: how === 'won', drowned: how !== 'won', steps: s, helpedNeighbour: h }).score)
    },
    [difficulty, map, saveResult],
  )

  // The water clock. If water reaches the square you stand on, the run is over.
  const posRef = useRef(pos)
  const stepsRef = useRef(steps)
  const helpedRef = useRef(helped)
  useEffect(() => {
    posRef.current = pos
    stepsRef.current = steps
    helpedRef.current = helped
  }, [pos, steps, helped])
  useEffect(() => {
    if (phase !== 'running') return
    const id = window.setInterval(() => {
      setTick((k) => {
        const next = k + 1
        const [x, y] = posRef.current
        if (map.tiles[y][x] !== "shelter" && isFlooded(map, x, y, next)) {
          playUi("lose")
          stop("caught", stepsRef.current, helpedRef.current)
        }
        synth.current.update(calm ? 15 : Math.min(85, 20 + next * 2), calm)
        return next
      })
    }, tickMs)
    return () => window.clearInterval(id)
  }, [phase, tickMs, map, stop, calm])
  useEffect(() => () => synth.current.stop(), [])

  const move = useCallback(
    (dx: number, dy: number) => {
      if (phase !== 'running') return
      const [x, y] = pos
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) return
      const tile = map.tiles[ny][nx]
      if (!walkable(tile) && tile !== 'sea') return
      const s = steps + 1
      playUi("step")
      setSteps(s)
      setPos([nx, ny])
      if (tile === 'sea' || isFlooded(map, nx, ny, tick)) {
        if (!calm) synth.current.thunder()
        playUi("lose")
        return stop("drowned", s, helped)
      }
      let h = helped
      if (tile === 'neighbour' && !helped) {
        h = true
        setHelped(true)
        if (!calm) synth.current.knock(3)
      }
      if (tile === "shelter") {
        playUi("win")
        stop("won", s, h)
      }
    },
    [phase, pos, n, map, steps, tick, helped, calm, stop],
  )

  useEffect(() => {
    if (phase !== 'running') return
    const onKey = (e: KeyboardEvent) => {
      const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] } as Record<string, [number, number]>)[e.key]
      if (d) {
        e.preventDefault()
        move(d[0], d[1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, move])

  const start = async () => {
    const s = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0
    setSeed(s)
    const m = buildFloodMap(difficulty, rng(s))
    setPos(m.home)
    setTick(0)
    setSteps(0)
    setHelped(false)
    setEnd(null)
    setPrevBest(best[`flood:${difficulty}`] ?? -1)
    setPhase('running')
    await synth.current.start()
  }

  const result = end ? scoreFlood(map, { reached: end === 'won', drowned: end !== 'won', steps, helpedNeighbour: helped }) : null
  const isStreet = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && walkable(map.tiles[y][x])
  const tileClass = (x: number, y: number) => `tile t-${map.tiles[y][x]}${map.tiles[y][x] !== 'shelter' && isFlooded(map, x, y, tick) ? ' wet' : ''}`

  return (
    <main className="screen flood-screen" id="main">
      <RainCanvas dread={phase === 'running' ? 60 : 30} calm={calm} />
      <Lightning stage="terror" calm={calm} running={phase === 'running'} onThunder={() => synth.current.thunder()} />
      <div className="game-top">
        <h1 className="q-title">{t('flood.title')}</h1>
        {phase === 'running' && (
          <p className="game-hud">
            <output>{t('flood.steps', { n: steps })}</output>
            {map.neighbour && <span>{helped ? '✓ ' : ''}{t('flood.neighbourTile')}</span>}
          </p>
        )}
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
          <p className="sr-only" aria-live="polite">{t("flood.map", { x: pos[0] + 1, y: pos[1] + 1 })}</p>
          <div className="flood-map" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden="true">
            {map.tiles.map((row, y) =>
              row.map((tile, x) => {
                const here = pos[0] === x && pos[1] === y
                const adj = Math.abs(pos[0] - x) + Math.abs(pos[1] - y) === 1
                return (
                  // Tapping a neighbouring square is a shortcut for the arrow buttons, which stay the accessible way to move.
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                  <div key={`${x},${y}`} className={tileClass(x, y)} onClick={() => adj && move(x - pos[0], y - pos[1])}>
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
                    />
                    {here && <span className="you">🚶</span>}
                  </div>
                )
              }),
            )}
          </div>

          <aside className="flood-side">
            {phase === 'running' && (
              <div className="dpad">
                <button type="button" className="btn round" aria-label={t('flood.up')} onClick={() => move(0, -1)}>
                  <ArrowUp aria-hidden />
                </button>
                <div className="dpad-row">
                  <button type="button" className="btn round" aria-label={t('flood.left')} onClick={() => move(-1, 0)}>
                    <ArrowLeft aria-hidden />
                  </button>
                  <button type="button" className="btn round" aria-label={t('flood.right')} onClick={() => move(1, 0)}>
                    <ArrowRight aria-hidden />
                  </button>
                </div>
                <button type="button" className="btn round" aria-label={t('flood.down')} onClick={() => move(0, 1)}>
                  <ArrowDown aria-hidden />
                </button>
              </div>
            )}
            <ul className="flood-legend">
              <li><span className="lg">🚶</span> {t('flood.you')}</li>
              <li><span className="lg">🏠</span> {t('flood.home')}</li>
              <li><span className="lg">🏫</span> {t('flood.shelter')}</li>
              {map.neighbour && <li><span className="lg">👵</span> {t('flood.neighbourTile')}</li>}
              <li><span className="swatch low" /> {t('flood.low')}</li>
              <li><span className="swatch rise" /> {t('flood.rising')}</li>
              <li><span className="swatch wet" /> {t('flood.water')}</li>
            </ul>

            {phase === 'done' && result && (
              <section className="card game-result" aria-labelledby="fr-h">
                <h2 id="fr-h" className="title">
                  {t('score.title', { score: result.score })}
                </h2>
                {result.score > prevBest && result.score > 0 && <p className="best">{t('score.newBest')}</p>}
                <p>{end === 'won' ? t('flood.won') : end === 'drowned' ? t('flood.drowned') : t('flood.caught')}</p>
                {end !== 'won' && <p className="lesson">{t('flood.lesson')}</p>}
                {helped && <p>{t('flood.neighbour')}</p>}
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
          </aside>
        </div>
      )}
    </main>
  )
}
