import { useEffect, useRef, useState } from 'react'
import {
  COLS,
  COUNTERS,
  GHOST_ART,
  GHOST_EMOJI,
  ROWS,
  costOf,
  incoming,
  isDecoy,
  lanternsOut,
  onYard,
  tally,
  wardAt,
  type DefenseSetup,
  type DefenseState,
  type GhostKind,
} from '../../core/defense'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { DecoyIcon, KitIcon } from './KitIcon'
import { YARD_THEMES, type YardTheme } from '../yard-themes'
import { YardDeco } from './YardDeco'

const THEME_KEY = 'duppy.yard'
const loadTheme = (): YardTheme => {
  try {
    const v = localStorage.getItem(THEME_KEY) as YardTheme | null
    return v && YARD_THEMES.includes(v) ? v : 'village'
  } catch {
    return 'village'
  }
}

export interface DefenseBoardProps {
  t: (k: Key, vars?: Record<string, string | number>) => string
  setup: DefenseSetup
  state: DefenseState
  /** Run progress, 0..1. */
  progress: number
  /** 0..100: drives the storm over the yard. */
  dread: number
  calm: boolean
  started: boolean
  note: string
  onPlace: (item: string, row: number, col: number) => void
  onCollect: (id: number) => void
}

/** Narrowest packet that still shows its icon, a short name and the cost. */
const PACKET_MIN = 76
const PACKET_GAP = 6

/**
 * Every packet stays visible: the bar wraps into as few rows as the width allows, and the rows are
 * balanced (10 packets that need two rows become 5 + 5, not 9 + 1). Without ResizeObserver the CSS
 * auto-fill grid is the fallback.
 */
function usePacketColumns(count: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const fit = () => {
      const perRow = Math.max(1, Math.floor((el.clientWidth + PACKET_GAP) / (PACKET_MIN + PACKET_GAP)))
      const rows = Math.ceil(count / perRow)
      setCols(Math.max(1, Math.ceil(count / rows)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [count])
  return { ref, cols }
}

function Badge({ kind }: { kind: GhostKind }) {
  return GHOST_ART.includes(kind) ? (
    <img className="dg-badge" src={img(`event-${kind.replace(/_/g, '-')}.webp`)} alt="" width={36} height={36} />
  ) : (
    <span className="dg-badge dg-badge-emoji">{GHOST_EMOJI[kind]}</span>
  )
}

/**
 * Duppy Defense, drawn as a yard of tiles: the house on the left, ghosts walking in from the right,
 * kit packets on top, lanterns to collect. Five yard themes, each with its own storm.
 * Tiles, packets and lanterns are native buttons; the ghosts in each row are also listed in text.
 */
export function DefenseBoard({ t, setup, state, progress, dread, calm, started, note, onPlace, onCollect }: DefenseBoardProps) {
  const [item, setItem] = useState<string | null>(null)
  const [theme, setTheme] = useState<YardTheme>(loadTheme)
  const name = (id: string) => t((isDecoy(id) ? `decoy.${id}` : `kit.${id}`) as Key)
  const ghosts = onYard(setup, state)
  const soon = incoming(setup, state, progress)
  const lanterns = lanternsOut(setup, state, progress)
  const score = tally(setup, state)
  const d = Math.max(0, Math.min(1, dread / 100))
  const bar = usePacketColumns(setup.tray.length)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* private mode */
    }
  }, [theme])

  // A burst where a ghost was sent away, a hit where one reached the house, for a short moment after.
  const poofs = setup.ghosts
    .filter((g) => state.ended[g.id] && progress - state.ended[g.id].p < 0.025)
    .map((g) => ({ id: g.id, row: g.row, x: Math.max(0, state.ended[g.id].x), hit: state.outcome[g.id] === 'through' }))

  const prompt = note || (item ? t('def.nowLane', { item: name(item) }) : started ? t('def.hint') : t('def.ready'))
  // A ghost at x (tiles from the house) is drawn in the tile it is walking through, inside the yard.
  const left = (x: number) => `${(Math.max(0, Math.min(COLS - 1, x - 1)) / COLS) * 100}%`
  const top = (row: number) => `${(row / ROWS) * 100}%`

  return (
    <section
      aria-labelledby="def-h"
      className={`card defense yard-${theme}${calm ? ' calm' : ''}`}
      style={{ '--d': d.toFixed(3), '--sway': `${(2 + 12 * d).toFixed(1)}deg`, '--water': `${(6 + 22 * d).toFixed(1)}%` } as React.CSSProperties}
    >
      <div className="def-head">
        <h2 id="def-h" className="h2">
          {t('def.title')}
        </h2>
        <label className="def-theme">
          <span>{t('def.yard')}</span>
          <select value={theme} onChange={(e) => setTheme(e.target.value as YardTheme)}>
            {YARD_THEMES.map((th) => (
              <option key={th} value={th}>
                {t(`def.theme.${th}` as Key)}
              </option>
            ))}
          </select>
        </label>
        <p className="def-score">{t('def.score', { ok: score.banished, bad: score.through })}</p>
      </div>

      {/* The packet bar: prep points, then one packet per kit item. */}
      <div className="seed-bar">
        <p className="prep" aria-label={t('def.prep', { n: Math.floor(state.prep) })}>
          <span className="prep-orb" aria-hidden="true" />
          <strong>{Math.floor(state.prep)}</strong>
        </p>
        <div className="packets" ref={bar.ref} style={bar.cols ? { gridTemplateColumns: `repeat(${bar.cols}, minmax(0, 1fr))` } : undefined}>
          {setup.tray.map((id) => {
            const cost = costOf(id)
            const wait = Math.max(0, (state.ready[id] ?? 0) - progress)
            const poor = state.prep < cost
            return (
              // The visible packet name is the button's name; axe checks it in the e2e tests.
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label
              <button
                key={id}
                type="button"
                className={`packet${item === id ? ' on' : ''}${poor ? ' poor' : ''}${wait > 0 ? ' wait' : ''}${state.used.includes(id) ? ' used' : ''}`}
                aria-pressed={item === id}
                onClick={() => setItem(item === id ? null : id)}
              >
                {isDecoy(id) ? <DecoyIcon className="packet-icon" id={id} size={40} /> : <KitIcon className="packet-icon" id={id} size={40} />}
                <span className="packet-name">{name(id)}</span>
                <span className="packet-cost">{cost}</span>
                {wait > 0 && <span className="packet-recharge" aria-hidden="true" style={{ height: `${Math.min(100, (100 * wait) / 0.035)}%` }} />}
              </button>
            )
          })}
        </div>
      </div>

      <div className="yard">
        <YardDeco theme={theme} />
        <div className="yard-field">
          <div className="yard-house" aria-hidden="true">
            {Array.from({ length: ROWS }, (_, r) => (
              <span key={r} className={`house-door${poofs.some((p) => p.hit && p.row === r) ? ' hit' : ''}`} />
            ))}
          </div>
          <div className="yard-grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
            {Array.from({ length: ROWS * COLS }, (_, k) => {
              const r = Math.floor(k / COLS)
              const c = k % COLS
              const w = wardAt(state, r, c)
              // A lantern sits on a tile; tapping that tile picks it up first.
              const lamp = lanterns.find((l) => l.row === r && l.col === c)
              const label = (lamp ? `${t('def.lantern', { n: 25 })}. ` : '') + (w
                ? t('def.tileWard', { r: r + 1, c: c + 1, item: name(w.item), n: w.charges })
                : t('def.tile', { r: r + 1, c: c + 1 }))
              return (
                <button key={k} type="button" className={`ytile${(r + c) % 2 ? ' odd' : ''}${item && !w ? ' armed' : ''}`} aria-label={label} onClick={() => (lamp ? onCollect(lamp.id) : item && onPlace(item, r, c))}>
                  {lamp && (
                    <span className="lantern" aria-hidden="true">
                      🏮
                    </span>
                  )}
                  {w && (
                    <span className={`ward${isDecoy(w.item) ? ' decoy' : ''}`} aria-hidden="true">
                      {isDecoy(w.item) ? <DecoyIcon className="ward-icon" id={w.item} size={44} /> : <KitIcon className="ward-icon" id={w.item} size={44} />}
                      <span className="ward-pips">{'●'.repeat(w.charges)}</span>
                    </span>
                  )}
                </button>
              )
            })}
            <div className="yard-layer" aria-hidden="true">
              {ghosts.map((g) => (
                <span key={g.id} className="dg" style={{ left: left(state.x[g.id] ?? COLS), top: top(g.row) }}>
                  <span className="dg-body">
                    <img className="dg-duppy" src={img('duppy-scary.webp')} alt="" width={56} height={56} />
                    <Badge kind={g.kind} />
                  </span>
                  <span className="dg-label">{t(`ghost.${g.kind}` as Key)}</span>
                  {calm && <span className="dg-hint">{name(COUNTERS[g.kind])}</span>}
                </span>
              ))}
              {soon.map((g) => (
                <span key={`w${g.id}`} className="dg-warn" style={{ top: top(g.row) }}>
                  <Badge kind={g.kind} />!
                </span>
              ))}
              {poofs.map((p) => (
                <span key={`p${p.id}`} className={p.hit ? 'dg-hit' : 'dg-poof'} style={{ left: left(p.x), top: top(p.row) }}>
                  {p.hit ? '💥' : '✦'}
                </span>
              ))}
            </div>
          </div>
        </div>
        {/* The storm over the yard: clouds, rain, gusts and flying leaves, all stronger as dread rises. */}
        <div className="yard-storm" aria-hidden="true">
          <span className="storm-clouds" />
          <span className="storm-rain r1" />
          <span className="storm-rain r2" />
          {!calm && d > 0.4 && <span className="storm-gust" />}
          {!calm && d > 0.6 && (
            <span className="storm-debris">
              <i>🍃</i>
              <i>🍂</i>
              <i>🍃</i>
              <i>🌿</i>
            </span>
          )}
        </div>
      </div>

      <output className="yard-note">{prompt}</output>
      <ul className="sr-only">
        {Array.from({ length: ROWS }, (_, r) => {
          const inRow = ghosts.filter((g) => g.row === r)
          return inRow.length ? (
            <li key={r}>{t('def.rowGhost', { r: r + 1, list: inRow.map((g) => `${t(`ghost.${g.kind}` as Key)} (${Math.max(1, Math.ceil(state.x[g.id] ?? COLS))})`).join(', ') })}</li>
          ) : null
        })}
      </ul>
    </section>
  )
}
