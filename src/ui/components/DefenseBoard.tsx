import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  COLS,
  COUNTERS,
  GHOST_ART,
  GHOST_EMOJI,
  RECHARGE,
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
  type PlaceResult,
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
  onPlace: (item: string, row: number, col: number) => PlaceResult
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

/** A mouse or pen starts dragging after this many pixels. */
const DRAG_PX = 6
/** Where the page can scroll, a finger rests this long on a packet before it drags. */
const HOLD_MS = 180

interface LiveDrag {
  id: string
  pid: number
  x0: number
  y0: number
  x: number
  y: number
  on: boolean
  over: string | null
  timer: number
  stop: () => void
}

/**
 * Drag a packet onto a tile. Tapping a packet and then a tile still works, and is the keyboard and
 * single-tap path (WCAG 2.5.7). On the desktop layout the page never scrolls, so a finger drags at
 * once; on phones a swipe still scrolls the page and a short hold starts the drag.
 */
function usePacketDrag(onDrop: (id: string, r: number, c: number) => void) {
  const [drag, setDrag] = useState<{ id: string; over: string | null } | null>(null)
  const live = useRef<LiveDrag | null>(null)
  const float = useRef<HTMLSpanElement>(null)
  const drop = useRef(onDrop)
  /** The click that ends a drag must not also toggle the packet. */
  const quietUntil = useRef(0)
  useEffect(() => {
    drop.current = onDrop
  })
  useEffect(() => () => live.current?.stop(), [])
  useLayoutEffect(() => {
    const d = live.current
    if (d && float.current) float.current.style.transform = `translate(${d.x}px, ${d.y}px)`
  }, [drag])

  const start = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    if (!e.isPrimary || e.button !== 0) return
    live.current?.stop()
    const hold = e.pointerType === 'touch' && getComputedStyle(e.currentTarget).touchAction !== 'none'
    const tileAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.ytile')?.dataset.tile ?? null
    const d: LiveDrag = { id, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false, over: null, timer: 0, stop: () => {} }
    const moved = () => Math.hypot(d.x - d.x0, d.y - d.y0) > DRAG_PX
    const activate = () => {
      if (live.current !== d || d.on) return
      d.on = true
      document.documentElement.classList.add('dragging')
      d.over = tileAt(d.x, d.y)
      setDrag({ id, over: d.over })
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== d.pid) return
      d.x = ev.clientX
      d.y = ev.clientY
      if (!d.on) {
        if (!moved()) return
        // A swipe before the hold is over: let the page scroll.
        if (hold) return d.stop()
        activate()
      }
      if (float.current) float.current.style.transform = `translate(${d.x}px, ${d.y}px)`
      const over = tileAt(d.x, d.y)
      if (over !== d.over) {
        d.over = over
        setDrag({ id, over })
      }
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== d.pid) return
      if (d.on) {
        const over = tileAt(ev.clientX, ev.clientY)
        // A hold released where it started is still a tap; anything else is a drag.
        if (over || moved()) quietUntil.current = performance.now() + 500
        if (over) {
          const [r, c] = over.split(',').map(Number)
          drop.current(id, r, c)
        }
      }
      d.stop()
    }
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId === d.pid) d.stop()
    }
    // While a finger drags, the page must not scroll under it.
    const still = (ev: TouchEvent) => {
      if (d.on && ev.cancelable) ev.preventDefault()
    }
    d.stop = () => {
      clearTimeout(d.timer)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchmove', still)
      document.documentElement.classList.remove('dragging')
      if (live.current === d) {
        live.current = null
        setDrag(null)
      }
    }
    live.current = d
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', still, { passive: false })
    if (hold) d.timer = window.setTimeout(activate, HOLD_MS)
  }
  return { drag, start, float, quiet: () => performance.now() < quietUntil.current }
}

function Badge({ kind }: { kind: GhostKind }) {
  return GHOST_ART.includes(kind) ? (
    <img className="dg-badge" src={img(`event-${kind.replace(/_/g, '-')}.webp`)} alt="" width={36} height={36} />
  ) : (
    <span className="dg-badge dg-badge-emoji">{GHOST_EMOJI[kind]}</span>
  )
}

const Icon = ({ id, size, className }: { id: string; size: number; className: string }) =>
  isDecoy(id) ? <DecoyIcon className={className} id={id} size={size} /> : <KitIcon className={className} id={id} size={size} />

/**
 * Duppy Defense, drawn as a yard of tiles: the house on the left, ghosts walking in from the right,
 * kit packets on top, lanterns to collect. Five yard themes, each with its own storm.
 * Every ghost shows the kit item that stops it, that packet glows, and while a packet is picked or
 * dragged the tiles where it would work turn green.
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
  const plant = (id: string, r: number, c: number) => {
    if (onPlace(id, r, c) === 'placed') setItem(null)
  }
  const dnd = usePacketDrag(plant)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* private mode */
    }
  }, [theme])

  // Ghosts on the yard or about to step in, with how far they still are from the house.
  const threats = [...ghosts.map((g) => ({ g, x: state.x[g.id] ?? COLS })), ...soon.map((g) => ({ g, x: COLS }))]
  /** Packet -> a ghost that needs it now (the packet glows and wears that ghost's badge). */
  const needed = new Map<string, GhostKind>()
  for (const { g } of threats) if (!needed.has(COUNTERS[g.kind])) needed.set(COUNTERS[g.kind], g.kind)
  const sel = dnd.drag?.id ?? item
  /** Row -> how far out the picked packet can go: every tile in front of a ghost that needs it works. */
  const reach = new Map<number, number>()
  if (sel) for (const { g, x } of threats) if (COUNTERS[g.kind] === sel) reach.set(g.row, Math.max(reach.get(g.row) ?? 0, x))

  // A burst where a ghost was sent away, a hit where one reached the house, for a short moment after.
  const poofs = setup.ghosts
    .filter((g) => state.ended[g.id] && progress - state.ended[g.id].p < 0.025)
    .map((g) => ({ id: g.id, row: g.row, x: Math.max(0, state.ended[g.id].x), hit: state.outcome[g.id] === 'through' }))

  const prompt = sel ? t(reach.size ? 'def.nowLane' : 'def.noNeed', { item: name(sel) }) : note || (started ? t('def.hint') : t('def.ready'))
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
            const need = needed.get(id)
            return (
              // The visible packet name is the button's name; axe checks it in the e2e tests.
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label
              <button
                key={id}
                type="button"
                className={`packet${sel === id ? ' on' : ''}${need ? ' needed' : ''}${poor ? ' poor' : ''}${wait > 0 ? ' wait' : ''}${state.used.includes(id) ? ' used' : ''}`}
                aria-pressed={item === id}
                onPointerDown={(e) => dnd.start(e, id)}
                onDragStart={(e) => e.preventDefault()}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  if (!dnd.quiet()) setItem(item === id ? null : id)
                }}
              >
                <Icon className="packet-icon" id={id} size={40} />
                <span className="packet-name">{name(id)}</span>
                <span className="packet-cost">{cost}</span>
                {need && (
                  <>
                    <span className="packet-need" aria-hidden="true">
                      <Badge kind={need} />
                    </span>
                    <span className="sr-only">{t('def.neededNow')}</span>
                  </>
                )}
                {wait > 0 && <span className="packet-recharge" aria-hidden="true" style={{ height: `${Math.min(100, (100 * wait) / RECHARGE)}%` }} />}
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
          <div className="yard-grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)`, '--cols': COLS } as React.CSSProperties}>
            {Array.from({ length: ROWS * COLS }, (_, k) => {
              const r = Math.floor(k / COLS)
              const c = k % COLS
              const w = wardAt(state, r, c)
              // A lantern sits on a tile; tapping that tile picks it up first.
              const lamp = lanterns.find((l) => l.row === r && l.col === c)
              const label = (lamp ? `${t('def.lantern', { n: 25 })}. ` : '') + (w
                ? t('def.tileWard', { r: r + 1, c: c + 1, item: name(w.item), n: w.charges })
                : t('def.tile', { r: r + 1, c: c + 1 }))
              const match = !w && (reach.get(r) ?? -1) > c
              return (
                <button
                  key={k}
                  type="button"
                  data-tile={`${r},${c}`}
                  className={`ytile${(r + c) % 2 ? ' odd' : ''}${sel && !w ? ' armed' : ''}${match ? ' match' : ''}${dnd.drag?.over === `${r},${c}` ? ' drop' : ''}`}
                  aria-label={label}
                  onClick={() => (lamp ? onCollect(lamp.id) : item && plant(item, r, c))}
                >
                  {lamp && (
                    <span className="lantern" aria-hidden="true">
                      🏮
                    </span>
                  )}
                  {w && (
                    <span className={`ward${isDecoy(w.item) ? ' decoy' : ''}`} aria-hidden="true">
                      <Icon className="ward-icon" id={w.item} size={44} />
                      <span className="ward-pips">{'●'.repeat(w.charges)}</span>
                    </span>
                  )}
                </button>
              )
            })}
            <div className="yard-layer" aria-hidden="true">
              {ghosts.map((g) => (
                <span key={g.id} className={`dg${sel === COUNTERS[g.kind] ? ' target' : ''}`} style={{ left: left(state.x[g.id] ?? COLS), top: top(g.row) }}>
                  <span className="dg-body">
                    <img className="dg-duppy" src={img('duppy-scary.webp')} alt="" width={56} height={56} />
                    <Badge kind={g.kind} />
                  </span>
                  <span className="dg-label">{t(`ghost.${g.kind}` as Key)}</span>
                  {/* What stops this ghost: the same icon as its packet. */}
                  <span className="dg-need">
                    <KitIcon className="dg-need-icon" id={COUNTERS[g.kind]} size={18} />
                    <span className="dg-hint">{name(COUNTERS[g.kind])}</span>
                  </span>
                </span>
              ))}
              {soon.map((g) => (
                <span key={`w${g.id}`} className="dg-warn" style={{ top: top(g.row) }}>
                  <Badge kind={g.kind} />!
                  <KitIcon className="dg-need-icon" id={COUNTERS[g.kind]} size={24} />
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
            <li key={r}>
              {t('def.rowGhost', {
                r: r + 1,
                list: inRow.map((g) => `${t(`ghost.${g.kind}` as Key)}, ${t('def.needs', { item: name(COUNTERS[g.kind]) })} (${Math.max(1, Math.ceil(state.x[g.id] ?? COLS))})`).join('; '),
              })}
            </li>
          ) : null
        })}
      </ul>
      {dnd.drag &&
        createPortal(
          <span ref={dnd.float} className="drag-packet" aria-hidden="true">
            <Icon className="drag-icon" id={dnd.drag.id} size={48} />
          </span>,
          document.body,
        )}
    </section>
  )
}
