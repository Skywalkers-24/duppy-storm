import type { Stage } from './types'

/** Distance (km) beyond which a storm causes no dread. Illustrative game tuning. */
export const DREAD_RADIUS_KM = 900

export const STAGES: { stage: Stage; min: number }[] = [
  { stage: 'calm', min: 0 },
  { stage: 'uneasy', min: 20 },
  { stage: 'dread', min: 40 },
  { stage: 'terror', min: 60 },
  { stage: 'landfall', min: 85 },
]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Dread meter 0..100. Rises as the storm gets closer and as it gets stronger.
 * Non-increasing in distance, non-decreasing in wind speed.
 */
export function dreadFor(distanceKm: number, windKt: number): number {
  const d = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : Infinity
  const w = Number.isFinite(windKt) ? Math.max(0, windKt) : 0
  const proximity = clamp(1 - d / DREAD_RADIUS_KM, 0, 1) ** 1.2
  const intensity = 0.6 + 0.4 * clamp(w / 110, 0, 1)
  return Math.round(clamp(100 * proximity * intensity, 0, 100))
}

export function stageFor(dread: number): Stage {
  const v = clamp(Number.isFinite(dread) ? dread : 0, 0, 100)
  let current: Stage = 'calm'
  for (const s of STAGES) if (v >= s.min) current = s.stage
  return current
}

/** Saffir-Simpson category from 1-minute sustained wind in knots (0 = below hurricane). */
export function categoryFor(kt: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (kt >= 137) return 5
  if (kt >= 113) return 4
  if (kt >= 96) return 3
  if (kt >= 83) return 2
  if (kt >= 64) return 1
  return 0
}
