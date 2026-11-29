/** Helpers for the "dread curve" chart on the results screen. Pure and tested. */

/** Pick at most `n` values spread evenly, always keeping the first and the last. */
export function downsample(values: number[], n: number): number[] {
  const max = Math.max(2, Math.floor(n))
  if (values.length <= max) return [...values]
  const out: number[] = []
  for (let i = 0; i < max; i++) out.push(values[Math.round((i * (values.length - 1)) / (max - 1))])
  return out
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** SVG path for dread values (0..100) inside a w x h box with padding. Higher dread is higher on screen. */
export function curvePath(values: number[], w: number, h: number, pad = 4): string {
  if (values.length === 0) return ''
  const innerW = Math.max(1, w - 2 * pad)
  const innerH = Math.max(1, h - 2 * pad)
  return values
    .map((v, i) => {
      const x = pad + (values.length === 1 ? 0 : (i / (values.length - 1)) * innerW)
      const y = pad + (1 - clamp(Number.isFinite(v) ? v : 0, 0, 100) / 100) * innerH
      return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join('')
}

/** x position (0..w) for a progress value 0..1, using the same padding as `curvePath`. */
export function xAt(progress: number, w: number, pad = 4): number {
  return pad + clamp(Number.isFinite(progress) ? progress : 0, 0, 1) * Math.max(1, w - 2 * pad)
}
