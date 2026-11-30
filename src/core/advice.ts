/**
 * Optional AI advice: pure helpers shared by the serverless endpoint (api/advice.ts) and the client.
 * The app never depends on this. Only counts and flags are ever sent: no location, names or free text.
 */
import { normalizeProfile } from './plan'
import type { HouseholdProfile, HouseType, Lang } from './types'

export interface AdviceRequest {
  lang: Lang
  people: number
  babies: number
  olderAdults: number
  pets: number
  houseType: HouseType
  hasVehicle: boolean
  medicalNeeds: boolean
  mobilityNeeds: boolean
}

export type AdviceResponse = { source: 'ai' | 'cache'; text: string } | { source: 'template' }

const LANGS: Lang[] = ['en', 'es', 'fr', 'nl']
const HOUSES: HouseType[] = ['concrete', 'wood', 'apartment', 'lowlying']
const KEYS = ['lang', 'people', 'babies', 'olderAdults', 'pets', 'houseType', 'hasVehicle', 'medicalNeeds', 'mobilityNeeds']
const LANG_NAMES: Record<Lang, string> = { en: 'English', es: 'Spanish', fr: 'French', nl: 'Dutch' }

export const MAX_ADVICE_CHARS = 1200

export function toAdviceRequest(profile: HouseholdProfile, lang: Lang): AdviceRequest {
  const p = normalizeProfile(profile)
  return {
    lang,
    people: p.adults + p.children + p.babies + p.olderAdults,
    babies: p.babies,
    olderAdults: p.olderAdults,
    pets: p.pets,
    houseType: p.houseType,
    hasVehicle: p.hasVehicle,
    medicalNeeds: p.medicalNeeds,
    mobilityNeeds: p.mobilityNeeds,
  }
}

const isCount = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max

/** Strict validation: exact keys, integers in range, known enums. Returns null if anything is off. */
export function validateRequest(body: unknown): AdviceRequest | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const o = body as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length !== KEYS.length || !KEYS.every((k) => keys.includes(k))) return null
  if (!LANGS.includes(o.lang as Lang)) return null
  if (!HOUSES.includes(o.houseType as HouseType)) return null
  if (!isCount(o.people, 200) || (o.people as number) < 1) return null
  if (!isCount(o.babies, 50) || !isCount(o.olderAdults, 50) || !isCount(o.pets, 50)) return null
  if (typeof o.hasVehicle !== 'boolean' || typeof o.medicalNeeds !== 'boolean' || typeof o.mobilityNeeds !== 'boolean') return null
  return {
    lang: o.lang as Lang,
    people: o.people as number,
    babies: o.babies as number,
    olderAdults: o.olderAdults as number,
    pets: o.pets as number,
    houseType: o.houseType as HouseType,
    hasVehicle: o.hasVehicle,
    medicalNeeds: o.medicalNeeds,
    mobilityNeeds: o.mobilityNeeds,
  }
}

/** Builds the prompt from validated fields only. */
export function buildPrompt(req: AdviceRequest): { instructions: string; input: string } {
  const instructions =
    `You write a short, friendly hurricane-preparation summary for one household. ` +
    `Use only the facts given. Write at most 150 words in ${LANG_NAMES[req.lang]}. ` +
    `Do not give medical advice, drug names or doses. Do not predict the weather or say a storm is coming. ` +
    `Do not tell the reader to evacuate or to stay; say to follow local authorities. ` +
    `Do not include links. Use plain words and short sentences.`
  const house: Record<HouseType, string> = {
    concrete: 'a concrete house',
    wood: 'a wooden house',
    apartment: 'an apartment',
    lowlying: 'a low-lying home or one near water',
  }
  const facts = [
    `${req.people} people live here`,
    `they live in ${house[req.houseType]}`,
    req.babies > 0 ? `${req.babies} babies under 2` : '',
    req.olderAdults > 0 ? `${req.olderAdults} older adults` : '',
    req.pets > 0 ? `${req.pets} pets` : '',
    req.hasVehicle ? 'they have a vehicle' : 'they have no vehicle',
    req.medicalNeeds ? 'someone needs regular medicine or medical equipment' : '',
    req.mobilityNeeds ? 'someone needs help to move or walk' : '',
  ].filter(Boolean)
  return { instructions, input: `Household facts: ${facts.join('; ')}.` }
}

/** Rejects empty, long, link-bearing or dose-like output. */
export function checkOutput(text: unknown): text is string {
  if (typeof text !== 'string') return false
  const t = text.trim()
  if (t.length === 0 || t.length > MAX_ADVICE_CHARS) return false
  if (/https?:|www\./i.test(t)) return false
  // Doses in any unit or spelled out ("500 mg", "2 tablets", "10 milligrams"): the prompt forbids them, this is the last guard.
  if (/\d+\s?(mg|mcg|µg|ml|milligrams?|micrograms?|millilit(er|re)s?|tablets?|pills?|capsules?|doses?|units?)\b/i.test(t)) return false
  return true
}

/** Pulls the answer text out of a Responses API result: output[].content[] with type output_text. */
export function extractText(json: unknown): string | null {
  const out = (json as { output?: unknown })?.output
  if (!Array.isArray(out)) return null
  const parts: string[] = []
  for (const item of out) {
    const content = (item as { type?: string; content?: unknown })?.content
    if ((item as { type?: string })?.type === 'message' && Array.isArray(content)) {
      for (const c of content) {
        if ((c as { type?: string })?.type === 'output_text' && typeof (c as { text?: unknown }).text === 'string') {
          parts.push((c as { text: string }).text)
        }
      }
    }
  }
  const text = parts.join('\n').trim()
  return text.length ? text : null
}

/** Same request, same key, whatever the property order. */
export function cacheKey(req: AdviceRequest): string {
  return JSON.stringify(KEYS.map((k) => [k, (req as unknown as Record<string, unknown>)[k]]))
}

export class AdviceCache {
  private map = new Map<string, string>()
  private readonly max: number
  constructor(max = 500) {
    this.max = max
  }
  get(key: string): string | undefined {
    return this.map.get(key)
  }
  set(key: string, text: string): void {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value as string)
    this.map.set(key, text)
  }
}

/** At most `limit` model calls per UTC day. */
export class DailyCap {
  private day = ''
  private used = 0
  private readonly limit: number
  constructor(limit: number) {
    this.limit = Number.isFinite(limit) && limit >= 0 ? Math.floor(limit) : 0
  }
  tryTake(nowMs: number): boolean {
    const day = new Date(nowMs).toISOString().slice(0, 10)
    if (day !== this.day) {
      this.day = day
      this.used = 0
    }
    if (this.used >= this.limit) return false
    this.used++
    return true
  }
}

/** At most `max` calls per key in any rolling minute. */
export class RateLimiter {
  private hits = new Map<string, number[]>()
  private readonly max: number
  constructor(max = 5) {
    this.max = max
  }
  tryTake(key: string, nowMs: number): boolean {
    // Forget idle clients now and then, so the map cannot grow with every IP ever seen.
    if (this.hits.size > 1000) for (const [k, ts] of this.hits) if (!ts.some((t) => nowMs - t < 60_000)) this.hits.delete(k)
    const recent = (this.hits.get(key) ?? []).filter((t) => nowMs - t < 60_000)
    if (recent.length >= this.max) {
      this.hits.set(key, recent)
      return false
    }
    recent.push(nowMs)
    this.hits.set(key, recent)
    return true
  }
}
