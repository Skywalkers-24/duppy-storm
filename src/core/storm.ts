import { haversineKm } from './geo'
import type { LatLon, Storm } from './types'

export interface Sample extends LatLon {
  kt: number
  tMs: number
  hoursToClosest: number
  distanceKm: number
}

export interface Replay {
  storm: Storm
  user: LatLon
  /** Track moved so its strongest Caribbean point lands on the user ("what if it hit here"). */
  shifted: Storm['points']
  startMs: number
  endMs: number
  closestMs: number
}

const CARIBBEAN = { latMin: 8, latMax: 30, lonMin: -90, lonMax: -55 }
const inCaribbean = (p: LatLon) =>
  p.lat >= CARIBBEAN.latMin && p.lat <= CARIBBEAN.latMax && p.lon >= CARIBBEAN.lonMin && p.lon <= CARIBBEAN.lonMax

const ms = (iso: string) => Date.parse(iso)

export function anchorPoint(storm: Storm): Storm['points'][number] {
  const local = storm.points.filter(inCaribbean)
  const pool = local.length ? local : storm.points
  return pool.reduce((a, b) => (b.kt > a.kt ? b : a))
}

/** Build a replay in which the storm hits `user` at its strongest Caribbean point. */
export function buildReplay(storm: Storm, user: LatLon): Replay {
  const a = anchorPoint(storm)
  const dLat = user.lat - a.lat
  const dLon = user.lon - a.lon
  const shifted = storm.points.map((p) => ({ ...p, lat: p.lat + dLat, lon: p.lon + dLon }))
  let ci = 0
  let best = Infinity
  shifted.forEach((p, i) => {
    const d = haversineKm(p, user)
    if (d < best) {
      best = d
      ci = i
    }
  })
  let si = 0
  for (let i = 0; i <= ci; i++) {
    if (haversineKm(shifted[i], user) <= 1500) {
      si = i
      break
    }
  }
  let ei = ci
  for (let i = shifted.length - 1; i >= ci; i--) {
    if (haversineKm(shifted[i], user) <= 1000) {
      ei = i
      break
    }
  }
  if (ei === ci && ci < shifted.length - 1) ei = ci + 1
  return {
    storm,
    user,
    shifted,
    startMs: ms(shifted[si].t),
    endMs: ms(shifted[ei].t),
    closestMs: ms(shifted[ci].t),
  }
}

/** Interpolated storm state at `progress` (0..1) through the replay window. */
export function sample(r: Replay, progress: number): Sample {
  const p = Math.min(1, Math.max(0, progress))
  const tMs = r.startMs + p * (r.endMs - r.startMs)
  const pts = r.shifted
  let i = 0
  while (i < pts.length - 2 && ms(pts[i + 1].t) <= tMs) i++
  const a = pts[i]
  const b = pts[Math.min(i + 1, pts.length - 1)]
  const span = ms(b.t) - ms(a.t)
  const f = span > 0 ? Math.min(1, Math.max(0, (tMs - ms(a.t)) / span)) : 0
  const pos = { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }
  return {
    ...pos,
    kt: a.kt + (b.kt - a.kt) * f,
    tMs,
    hoursToClosest: (r.closestMs - tMs) / 3_600_000,
    distanceKm: haversineKm(pos, r.user),
  }
}

/** Share of the replay's running time spent before closest approach, for every storm. */
export const BEFORE_SHARE = 0.75
/**
 * Replay progress (real time) to track progress (storm time). Storm windows differ a lot (Ivan has
 * 72 h before and 246 h after), so without this most of a run could be spent after the storm.
 * Maps 0 to 0, 1 to 1, never decreases, and reaches closest approach at BEFORE_SHARE.
 */
export function pace(r: Pick<Replay, 'startMs' | 'endMs' | 'closestMs'>, progress: number): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0))
  const span = r.endMs - r.startMs
  if (!(span > 0)) return p
  const c = Math.min(1, Math.max(0, (r.closestMs - r.startMs) / span))
  return p <= BEFORE_SHARE ? (c * p) / BEFORE_SHARE : c + ((1 - c) * (p - BEFORE_SHARE)) / (1 - BEFORE_SHARE)
}
