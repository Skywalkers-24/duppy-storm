/**
 * Scenery for the five Duppy Defense yards, drawn as SVG (no image files, no third-party art).
 * Everything that moves reads CSS variables set on the board: --sway (wind), --water (sea level), --d (dread).
 * Calm mode and prefers-reduced-motion stop the motion in CSS.
 */
import type { YardTheme } from '../yard-themes'

function Palm({ x, h = 1, flip = false }: { x: string; h?: number; flip?: boolean }) {
  return (
    <svg className={`deco palm${flip ? ' flip' : ''}`} style={{ left: x, height: `${90 * h}%` }} viewBox="0 0 60 100" preserveAspectRatio="xMidYMax meet">
      <path d="M30 100 C32 70 28 45 33 22" stroke="#7a5230" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g className="fronds">
        <path d="M33 22 C20 14 8 18 2 28 C14 22 24 22 33 24Z" fill="#2f7d3a" />
        <path d="M33 22 C46 12 56 16 60 26 C50 20 40 21 33 24Z" fill="#3a9447" />
        <path d="M33 22 C28 8 18 2 8 4 C18 8 26 14 32 23Z" fill="#348a40" />
        <path d="M33 22 C40 6 50 2 58 6 C48 8 40 14 34 23Z" fill="#2c7536" />
        <circle cx="33" cy="25" r="3" fill="#5a3a1c" />
      </g>
    </svg>
  )
}
function Fern({ x }: { x: string }) {
  return (
    <svg className="deco fern" style={{ left: x }} viewBox="0 0 60 40" preserveAspectRatio="xMidYMax meet">
      <g className="fronds">
        <path d="M30 40 C20 25 8 22 0 24 C10 28 20 32 28 40Z" fill="#1f5a2a" />
        <path d="M30 40 C40 25 52 22 60 24 C50 28 40 32 32 40Z" fill="#26692f" />
        <path d="M30 40 C28 20 32 8 30 0 C36 10 34 26 32 40Z" fill="#2d7a37" />
      </g>
    </svg>
  )
}
function Boat({ x, color }: { x: string; color: string }) {
  return (
    <svg className="deco boat" style={{ left: x }} viewBox="0 0 60 40">
      <path d="M30 4 L30 28" stroke="#e8e2d0" strokeWidth="2" />
      <path d="M31 6 L48 26 L31 26Z" fill="#f3efe2" />
      <path d="M6 28 L54 28 L46 38 L14 38Z" fill={color} />
    </svg>
  )
}
function Lantern({ x }: { x: string }) {
  return (
    <svg className="deco lamp" style={{ left: x }} viewBox="0 0 20 60">
      <path d="M10 60 L10 18" stroke="#3b3b3b" strokeWidth="2" />
      <rect x="4" y="6" width="12" height="14" rx="3" fill="#ffcc66" className="lamp-glow" />
      <path d="M3 6 L17 6 L10 0Z" fill="#3b3b3b" />
    </svg>
  )
}
function Hills() {
  return (
    <svg className="deco hills" viewBox="0 0 300 60" preserveAspectRatio="none">
      <path d="M0 60 L0 34 C40 10 80 14 120 30 C160 46 190 8 240 18 C270 24 290 34 300 30 L300 60Z" fill="#40524a" />
      <path d="M0 60 L0 44 C50 30 90 36 140 46 C190 56 230 34 300 42 L300 60Z" fill="#2f3f38" />
    </svg>
  )
}
function Fence() {
  return (
    <svg className="deco fence" viewBox="0 0 300 20" preserveAspectRatio="none">
      <path d="M0 8 L300 8 M0 15 L300 15" stroke="#e9dcc0" strokeWidth="2" />
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={i * 15} y="2" width="4" height="18" fill="#efe3c8" />
      ))}
    </svg>
  )
}

/** The strip above the yard (sky, scenery) and, for the sea yards, the water on the right that rises with the storm. */
export function YardDeco({ theme }: { theme: YardTheme }) {
  return (
    <div className="yard-sky" aria-hidden="true">
      {theme === 'village' && (
        <>
          <Fence />
          <Palm x="8%" />
          <Palm x="62%" h={0.85} flip />
          <Palm x="86%" h={1.05} />
        </>
      )}
      {theme === 'beach' && (
        <>
          <Palm x="4%" h={1.1} />
          <Palm x="30%" h={0.8} flip />
          <span className="sea" />
        </>
      )}
      {theme === 'rainforest' && (
        <>
          <Fern x="2%" />
          <Fern x="20%" />
          <Palm x="40%" h={1.1} />
          <Fern x="64%" />
          <Fern x="84%" />
          <span className="mist" />
        </>
      )}
      {theme === 'harbour' && (
        <>
          <span className="sea" />
          <Boat x="58%" color="#c0392b" />
          <Boat x="78%" color="#2e86c1" />
          <Lantern x="14%" />
          <Lantern x="40%" />
        </>
      )}
      {theme === 'hills' && (
        <>
          <Hills />
          <Lantern x="10%" />
          <Lantern x="50%" />
          <Lantern x="88%" />
        </>
      )}
    </div>
  )
}
