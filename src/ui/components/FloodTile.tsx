import type { ReactNode } from 'react'
import { PICKUP_EMOJI, type PickupId, type Tile } from '../../core/flood'

/**
 * One square of the Flood Run village, drawn top-down like a map: grass that gets lighter on high ground,
 * asphalt streets that join their neighbours, tin roofs, palm trees, the sea, and floodwater with its depth.
 * Pure SVG, no image files, so it stays sharp at any size and works offline.
 */

export interface TileView {
  tile: Tile
  x: number
  y: number
  height: number
  /** Which neighbours are streets (N, E, S, W), so the road joins up. */
  links: [boolean, boolean, boolean, boolean]
  /** Floodwater depth in cm (0 = dry). */
  depthCm: number
  /** Water will reach this square within a couple of ticks. */
  rising: boolean
  /** Show the depth number (squares next to the player). */
  showDepth: boolean
  helped: boolean
  pickup?: PickupId
}

/** A downed power line or a fallen tree across the street. */
function Hazard({ wire }: { wire: boolean }) {
  if (wire)
    return (
      <g>
        <rect x={12} y={12} width={10} height={10} rx={2} fill="#6b4f2a" />
        <path d="M17 17 L40 46 L52 38 L66 64 L84 82" stroke="#1b1b1b" strokeWidth={4} fill="none" strokeLinecap="round" />
        <circle cx={84} cy={82} r={7} fill="#ffd166" className="spark" />
        <rect x={26} y={60} width={48} height={22} rx={5} fill="#ffd166" stroke="#1b1b1b" strokeWidth={2} />
        <text x={50} y={77} textAnchor="middle" fontSize={16} fontWeight={900} fill="#1b1b1b">⚡</text>
      </g>
    )
  return (
    <g>
      <rect x={6} y={44} width={88} height={12} rx={6} fill="#6b4f2a" transform="rotate(-28 50 50)" />
      <circle cx={78} cy={30} r={16} fill="#3f7d3a" />
      <circle cx={66} cy={22} r={11} fill="#4f9446" />
      <circle cx={88} cy={42} r={10} fill="#356b31" />
    </g>
  )
}

const GRASS = ['#36502e', '#41603a', '#4d6e43', '#5a7c4c']
const ROOFS = ['#b5523b', '#3d7ea6', '#c9a227', '#7a9a5a', '#a3485a', '#d8d4c8', '#8a5a3c']
const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0

function Street({ links, low }: { links: TileView['links']; low: boolean }) {
  const asphalt = low ? '#4a4c4f' : '#64676b'
  const [n, e, s, w] = links
  const line = '#e9c46a'
  return (
    <g>
      <rect x={28} y={28} width={44} height={44} fill={asphalt} />
      {n && <rect x={28} y={0} width={44} height={30} fill={asphalt} />}
      {s && <rect x={28} y={70} width={44} height={30} fill={asphalt} />}
      {w && <rect x={0} y={28} width={30} height={44} fill={asphalt} />}
      {e && <rect x={70} y={28} width={30} height={44} fill={asphalt} />}
      {/* Centre lines */}
      <g stroke={line} strokeWidth={2.5} strokeDasharray="7 6" opacity={0.85}>
        {n && <line x1={50} y1={0} x2={50} y2={50} />}
        {s && <line x1={50} y1={50} x2={50} y2={100} />}
        {w && <line x1={0} y1={50} x2={50} y2={50} />}
        {e && <line x1={50} y1={50} x2={100} y2={50} />}
      </g>
      {/* Low ground collects water first: a puddle and drain grate. */}
      {low && (
        <g>
          <ellipse cx={60} cy={62} rx={11} ry={6} fill="#5f86a3" opacity={0.6} />
          <rect x={33} y={34} width={10} height={6} rx={1} fill="#2c2e30" />
        </g>
      )}
    </g>
  )
}

function Roof({ color, big = false }: { color: string; big?: boolean }) {
  const p = big ? 10 : 18
  const s = 100 - 2 * p
  return (
    <g>
      <rect x={p + 4} y={p + 5} width={s} height={s} rx={3} fill="#000" opacity={0.3} />
      <rect x={p} y={p} width={s} height={s} rx={3} fill={color} />
      {/* Gable: two roof faces meeting at the ridge */}
      <rect x={p} y={p} width={s} height={s / 2} rx={3} fill="#fff" opacity={0.12} />
      <line x1={p} y1={50} x2={100 - p} y2={50} stroke="#000" strokeOpacity={0.35} strokeWidth={2} />
      {/* Corrugated tin */}
      {Array.from({ length: 5 }, (_, i) => (
        <line key={i} x1={p + ((i + 1) * s) / 6} y1={p} x2={p + ((i + 1) * s) / 6} y2={100 - p} stroke="#000" strokeOpacity={0.12} strokeWidth={1.5} />
      ))}
    </g>
  )
}

function Palm() {
  return (
    <g>
      <circle cx={54} cy={56} r={22} fill="#000" opacity={0.25} />
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2
        return <path key={i} d={`M50 50 Q${50 + Math.cos(a + 0.4) * 18} ${50 + Math.sin(a + 0.4) * 18} ${50 + Math.cos(a) * 26} ${50 + Math.sin(a) * 26}`} stroke="#3f7d3a" strokeWidth={7} strokeLinecap="round" fill="none" />
      })}
      <circle cx={50} cy={50} r={5} fill="#6b4f2a" />
    </g>
  )
}

function Badge({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <g>
      <circle cx={50} cy={50} r={20} fill={fill} stroke="#fff" strokeWidth={3} />
      <text x={50} y={58} textAnchor="middle" fontSize={22}>
        {children}
      </text>
    </g>
  )
}

export function FloodTile(v: TileView) {
  const h = hash(v.x, v.y)
  const low = v.height <= 1
  const dryGround = (
    <>
      <rect width={100} height={100} fill={GRASS[Math.max(0, Math.min(3, v.height))]} />
      {/* A little texture so the grass is not flat */}
      <circle cx={(h % 70) + 15} cy={((h >> 4) % 70) + 15} r={3} fill="#000" opacity={0.12} />
      <circle cx={((h >> 8) % 70) + 15} cy={((h >> 12) % 70) + 15} r={2} fill="#fff" opacity={0.08} />
    </>
  )
  let body: ReactNode
  if (v.tile === 'sea') {
    body = (
      <>
        <rect width={100} height={100} fill="#1b4f78" />
        <g className="waves" stroke="#9fd0ef" strokeOpacity={0.55} strokeWidth={3} fill="none" strokeLinecap="round">
          <path d="M-10 30 q12 -8 24 0 t24 0 t24 0 t24 0 t24 0" />
          <path d="M-22 62 q12 -8 24 0 t24 0 t24 0 t24 0 t24 0" />
        </g>
      </>
    )
  } else if (v.tile === 'house') {
    body = (
      <>
        {dryGround}
        {h % 5 === 0 ? <Palm /> : <Roof color={ROOFS[h % ROOFS.length]} />}
      </>
    )
  } else if (v.tile === 'shelter') {
    body = (
      <>
        {dryGround}
        <Roof color="#cfd8dc" big />
        <rect x={38} y={8} width={24} height={10} rx={2} fill="#2e7d32" />
        <Badge fill="#2e7d32">🏫</Badge>
      </>
    )
  } else {
    body = (
      <>
        {dryGround}
        <Street links={v.links} low={low} />
        {v.tile === 'home' && <Badge fill="#f4b942">🏠</Badge>}
        {v.tile === 'hazard' && <Hazard wire={h % 2 === 0} />}
        {v.pickup && (
          <g className="pickup">
            <circle cx={50} cy={50} r={17} fill="#fff" stroke="#f4b942" strokeWidth={4} />
            <text x={50} y={58} textAnchor="middle" fontSize={20}>
              {PICKUP_EMOJI[v.pickup]}
            </text>
          </g>
        )}
        {v.tile === 'neighbour' && <Badge fill={v.helped ? '#2e7d32' : '#c2185b'}>{v.helped ? '✓' : '👵'}</Badge>}
      </>
    )
  }
  const wet = v.depthCm > 0 && v.tile !== 'sea'
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="tile-svg" aria-hidden="true">
      {body}
      {v.rising && !wet && <rect width={100} height={100} fill="#4f8fbf" opacity={0.22} className="rising" />}
      {wet && (
        <g>
          <rect width={100} height={100} fill="#1d5d8a" opacity={Math.min(0.92, 0.5 + v.depthCm / 200)} />
          <g className="waves" stroke="#bfe3f7" strokeOpacity={0.45} strokeWidth={2.5} fill="none" strokeLinecap="round">
            <path d="M-10 40 q12 -6 24 0 t24 0 t24 0 t24 0 t24 0" />
            <path d="M-22 72 q12 -6 24 0 t24 0 t24 0 t24 0 t24 0" />
          </g>
          {v.showDepth && (
            <g>
              <rect x={18} y={36} width={64} height={28} rx={6} fill="#0b2233" opacity={0.85} />
              <text x={50} y={56} textAnchor="middle" fontSize={18} fontWeight={800} fill={v.depthCm >= 15 ? '#ff9484' : '#fff'}>
                {v.depthCm} cm
              </text>
            </g>
          )}
        </g>
      )}
    </svg>
  )
}
