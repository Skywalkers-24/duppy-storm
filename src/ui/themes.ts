import type { Stage } from '../core/types'

export interface Theme {
  bg: string
  fg: string
  card: string
  muted: string
  accent: string
  onAccent: string
}

/** One palette per dread stage. Contrast is checked in tests/unit/contrast.test.ts. */
export const THEMES: Record<Stage, Theme> = {
  calm: { bg: '#f4ecdc', fg: '#14262c', card: '#ffffff', muted: '#3d5560', accent: '#0b6b66', onAccent: '#ffffff' },
  uneasy: { bg: '#cfd6d4', fg: '#12222a', card: '#e9eeec', muted: '#2f4650', accent: '#0a5059', onAccent: '#ffffff' },
  dread: { bg: '#26343b', fg: '#eef3f2', card: '#31434b', muted: '#c4d6d6', accent: '#7fe0c8', onAccent: '#08201c' },
  terror: { bg: '#0f161a', fg: '#f0f4f3', card: '#1a252a', muted: '#b8caca', accent: '#b8f2a2', onAccent: '#0b1a07' },
  landfall: { bg: '#040607', fg: '#e8eeed', card: '#0c1215', muted: '#b1c3c3', accent: '#ff9484', onAccent: '#1a0503' },
}

export function applyTheme(stage: Stage, root: HTMLElement = document.documentElement): void {
  const t = THEMES[stage]
  root.dataset.stage = stage
  root.style.setProperty('--bg', t.bg)
  root.style.setProperty('--fg', t.fg)
  root.style.setProperty('--card', t.card)
  root.style.setProperty('--muted', t.muted)
  root.style.setProperty('--accent', t.accent)
  root.style.setProperty('--on-accent', t.onAccent)
}

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2.x contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
