import { DIFFICULTIES } from '../core/game'
import { DEFAULT_PROFILE } from '../core/plan'
import { EMPTY_CARD } from '../core/types'
import { DICTS } from '../i18n'
import type { Persisted } from './ctx'

/**
 * Saved state comes from an older version or a hand-edited store, so trust nothing:
 * keep a saved field only when it has the same shape as the default, field by field.
 */
export function sanitize(raw: unknown, fallback: Persisted): Persisted {
  if (!raw || typeof raw !== 'object') return fallback
  const saved = raw as Record<string, unknown>
  const out: Record<string, unknown> = { ...fallback }
  const same = (a: unknown, b: unknown) =>
    Array.isArray(a) ? Array.isArray(b) : a === null ? b === null || (typeof b === 'object' && !Array.isArray(b)) : typeof a === typeof b && b !== null && !Array.isArray(b)
  for (const k of Object.keys(fallback) as (keyof Persisted)[]) if (k in saved && same(fallback[k], saved[k])) out[k] = saved[k]
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  out.ticked = strings(out.ticked)
  out.badges = strings(out.badges)
  out.stormsDone = strings(out.stormsDone)
  if (!(String(out.lang) in DICTS)) out.lang = fallback.lang
  if (!(String(out.difficulty) in DIFFICULTIES)) out.difficulty = fallback.difficulty
  const pick = <T extends object>(def: T, v: unknown): T => {
    const src = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
    const res: Record<string, unknown> = { ...(def as Record<string, unknown>) }
    for (const k of Object.keys(def)) if (typeof src[k] === typeof (def as Record<string, unknown>)[k]) res[k] = src[k]
    return res as T
  }
  out.profile = pick(DEFAULT_PROFILE, saved.profile)
  out.card = pick(EMPTY_CARD, saved.card)
  const best = saved.best && typeof saved.best === 'object' ? (saved.best as Record<string, unknown>) : {}
  out.best = Object.fromEntries(Object.entries(best).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)))
  const c = saved.custom as { lat?: unknown; lon?: unknown } | null
  out.custom = c && Number.isFinite(c.lat) && Number.isFinite(c.lon) ? { lat: c.lat as number, lon: c.lon as number } : null
  return out as unknown as Persisted
}
