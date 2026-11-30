import fc from 'fast-check'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AdviceCache,
  DailyCap,
  RateLimiter,
  buildPrompt,
  cacheKey,
  checkOutput,
  extractText,
  toAdviceRequest,
  validateRequest,
  type AdviceRequest,
} from '../../src/core/advice'
import { fetchAdvice } from '../../src/core/advice-client'
import { DEFAULT_PROFILE } from '../../src/core/plan'

const req: fc.Arbitrary<AdviceRequest> = fc.record({
  lang: fc.constantFrom('en', 'es', 'fr', 'nl'),
  people: fc.integer({ min: 1, max: 200 }),
  babies: fc.integer({ min: 0, max: 50 }),
  olderAdults: fc.integer({ min: 0, max: 50 }),
  pets: fc.integer({ min: 0, max: 50 }),
  houseType: fc.constantFrom('concrete', 'wood', 'apartment', 'lowlying'),
  hasVehicle: fc.boolean(),
  medicalNeeds: fc.boolean(),
  mobilityNeeds: fc.boolean(),
})

describe('advice request (properties)', () => {
  it('accepts every valid request unchanged', () => {
    fc.assert(fc.property(req, (r) => JSON.stringify(validateRequest(r)) === JSON.stringify(r)))
  })
  it('rejects any extra key (no free text can sneak in)', () => {
    fc.assert(
      fc.property(req, fc.string({ minLength: 1 }).filter((k) => !(k in ({} as object)) && !['lang', 'people', 'babies', 'olderAdults', 'pets', 'houseType', 'hasVehicle', 'medicalNeeds', 'mobilityNeeds'].includes(k)), fc.anything(), (r, k, v) => {
        return validateRequest({ ...r, [k]: v }) === null
      }),
    )
  })
  it('rejects out-of-range numbers, wrong enums, wrong types and non-objects', () => {
    fc.assert(fc.property(req, (r) => validateRequest({ ...r, people: 0 }) === null && validateRequest({ ...r, pets: -1 }) === null && validateRequest({ ...r, babies: 1.5 }) === null))
    fc.assert(fc.property(req, (r) => validateRequest({ ...r, lang: 'de' }) === null && validateRequest({ ...r, houseType: 'tent' }) === null && validateRequest({ ...r, hasVehicle: 'yes' }) === null))
    fc.assert(fc.property(fc.anything(), (v) => validateRequest(v) === null || typeof v === 'object'))
    expect(validateRequest(null)).toBeNull()
    expect(validateRequest([])).toBeNull()
  })
  it('builds the prompt from the request fields only (no personal data can reach it)', () => {
    fc.assert(
      fc.property(req, fc.string(), (r, junk) => {
        const polluted = { ...r, name: junk, lat: 1, lon: 2, place: junk } as AdviceRequest
        const a = buildPrompt(validateRequest(r) as AdviceRequest)
        const b = buildPrompt(validateRequest({ ...r }) as AdviceRequest)
        expect(validateRequest(polluted)).toBeNull()
        return a.input === b.input && a.instructions === b.instructions
      }),
    )
  })
  it('puts the language and the safety instructions in every prompt', () => {
    fc.assert(
      fc.property(req, (r) => {
        const p = buildPrompt(r)
        return p.instructions.includes('150 words') && p.instructions.includes('local authorities') && p.instructions.includes('Do not give medical advice')
      }),
    )
  })
  it('gives the same cache key for the same request in any property order', () => {
    fc.assert(
      fc.property(req, (r) => {
        const reordered = Object.fromEntries(Object.entries(r).reverse()) as unknown as AdviceRequest
        return cacheKey(r) === cacheKey(reordered)
      }),
    )
  })
  it('builds a valid request from any household', () => {
    expect(validateRequest(toAdviceRequest(DEFAULT_PROFILE, 'en'))).not.toBeNull()
    expect(validateRequest(toAdviceRequest({ ...DEFAULT_PROFILE, adults: NaN, children: -4, babies: 1e9 }, 'fr'))).not.toBeNull()
  })
})

describe('advice output filter (properties)', () => {
  const clean = fc.stringMatching(/^[A-Za-z ,.]{1,600}$/).filter((s) => s.trim().length > 0)
  it('accepts clean short text', () => {
    fc.assert(fc.property(clean, (s) => checkOutput(s)))
  })
  it('rejects links, doses, empty, too long and non-strings', () => {
    fc.assert(fc.property(clean, (s) => !checkOutput(`${s} https://example.com`) && !checkOutput(`${s} www.example.com`)))
    fc.assert(fc.property(clean, fc.integer({ min: 1, max: 999 }), (s, n) => !checkOutput(`${s} ${n}mg`) && !checkOutput(`${s} ${n} ml`)))
    // Spelled-out units and pill counts are doses too (found by the safety-reviewer agent).
    const units = fc.constantFrom('milligrams', 'mcg', 'tablets', 'pills', 'capsules', 'doses', 'millilitres')
    fc.assert(fc.property(clean, fc.integer({ min: 1, max: 999 }), units, (s, n, u) => !checkOutput(`${s} take ${n} ${u}`)))
    fc.assert(fc.property(fc.integer({ min: 1201, max: 3000 }), (n) => !checkOutput('a'.repeat(n))))
    expect(checkOutput('')).toBe(false)
    expect(checkOutput('   ')).toBe(false)
    expect(checkOutput(42)).toBe(false)
  })
  it('extracts text from a Responses API result and ignores reasoning items', () => {
    const body = { output: [{ type: 'reasoning', summary: [] }, { type: 'message', content: [{ type: 'output_text', text: 'Hello there.' }] }] }
    expect(extractText(body)).toBe('Hello there.')
    expect(extractText({ output: [] })).toBeNull()
    fc.assert(fc.property(fc.anything(), (v) => { const t = extractText(v); return t === null || typeof t === 'string' }))
  })
})

describe('advice limits (properties)', () => {
  it('never allows more model calls than the daily cap', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 50 }), fc.integer({ min: 0, max: 200 }), (limit, tries) => {
        const cap = new DailyCap(limit)
        const day = Date.UTC(2026, 11, 1, 12)
        let ok = 0
        for (let i = 0; i < tries; i++) if (cap.tryTake(day + i)) ok++
        return ok === Math.min(limit, tries)
      }),
    )
  })
  it('resets the cap on a new UTC day', () => {
    const cap = new DailyCap(1)
    expect(cap.tryTake(Date.UTC(2026, 11, 1, 23))).toBe(true)
    expect(cap.tryTake(Date.UTC(2026, 11, 1, 23, 30))).toBe(false)
    expect(cap.tryTake(Date.UTC(2026, 11, 2, 0, 1))).toBe(true)
  })
  it('never allows more than 5 calls per minute per client', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 120_000 }), { maxLength: 100 }), (raw) => {
        const times = [...raw].sort((a, b) => a - b)
        const rl = new RateLimiter(5)
        const allowed = times.filter((t) => rl.tryTake('c', t))
        return allowed.every((t) => allowed.filter((u) => u >= t && u < t + 60_000).length <= 5)
      }),
    )
  })
  it('caches by key', () => {
    const c = new AdviceCache(2)
    c.set('a', '1'); c.set('b', '2'); c.set('c', '3')
    expect(c.get('a')).toBeUndefined()
    expect(c.get('c')).toBe('3')
  })
})

describe('advice client always falls back to the template', () => {
  const r = toAdviceRequest(DEFAULT_PROFILE, 'en')
  const fail = (impl: typeof fetch) => fetchAdvice(r, { fetchImpl: impl, timeoutMs: 50 })
  it('on network error, bad status, bad JSON, bad shape and bad text', async () => {
    expect(await fail((() => Promise.reject(new Error('x'))) as typeof fetch)).toEqual({ source: 'template' })
    expect(await fail((async () => new Response('no', { status: 500 })) as typeof fetch)).toEqual({ source: 'template' })
    expect(await fail((async () => new Response('not json', { status: 200 })) as typeof fetch)).toEqual({ source: 'template' })
    expect(await fail((async () => new Response(JSON.stringify({ source: 'ai', text: 5 }), { status: 200 })) as typeof fetch)).toEqual({ source: 'template' })
    expect(await fail((async () => new Response(JSON.stringify({ source: 'ai', text: 'see https://x.io' }), { status: 200 })) as typeof fetch)).toEqual({ source: 'template' })
  })
  it('on timeout and when offline', async () => {
    const hang = ((_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal?.addEventListener('abort', () => rej(new Error('abort'))))) as unknown as typeof fetch
    expect(await fail(hang)).toEqual({ source: 'template' })
    expect(await fetchAdvice(r, { online: false, fetchImpl: (() => { throw new Error('should not be called') }) as unknown as typeof fetch })).toEqual({ source: 'template' })
  })
  it('passes good text through', async () => {
    const ok = (async () => new Response(JSON.stringify({ source: 'ai', text: 'Stock water and food.' }), { status: 200 })) as typeof fetch
    expect(await fail(ok)).toEqual({ source: 'ai', text: 'Stock water and food.' })
  })
})

describe('key isolation', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })
  it('never mentions the API key variable anywhere in src/', () => {
    for (const f of walk('src').filter((p) => /\.(ts|tsx|css|json)$/.test(p))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/MODEL_API_KEY|VITE_MODEL|VITE_META/)
    }
  })
  it('only the api/ folder reads the key', () => {
    const hits = walk('api').filter((p) => readFileSync(p, 'utf8').includes('MODEL_API_KEY'))
    expect(hits).toEqual(['api/advice.ts'])
  })
})
