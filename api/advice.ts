/**
 * Optional AI advice endpoint (Vercel Function, web-standard handler).
 * The ONLY file that reads the API key. Never import it from src/.
 * Docs: https://dev.meta.ai/docs/quickstart (Responses API, base URL https://api.meta.ai/v1).
 */
import {
  AdviceCache,
  DailyCap,
  RateLimiter,
  buildPrompt,
  cacheKey,
  checkOutput,
  extractText,
  validateRequest,
} from '../src/core/advice'

// Caps and cache live in memory per function instance. Parallel or restarted instances each get their own,
// so AI_DAILY_CAP is a per-instance ceiling: also set a spend limit with the model provider.
const cache = new AdviceCache(500)
const cap = new DailyCap(Number(process.env.AI_DAILY_CAP ?? 200))
const limiter = new RateLimiter(5)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

export async function POST(request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'bad request' }, 400)
  }
  const req = validateRequest(body)
  if (!req) return json({ error: 'bad request' }, 400)

  const key = cacheKey(req)
  const cached = cache.get(key)
  if (cached) return json({ source: 'cache', text: cached })

  // Vercel sets x-vercel-forwarded-for itself; a client cannot spoof it. Other headers are fallbacks for local runs.
  const client = (request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim()
  const now = Date.now()
  const apiKey = process.env.MODEL_API_KEY
  if (!apiKey || !limiter.tryTake(client, now) || !cap.tryTake(now)) return json({ source: 'template' })

  const base = process.env.MODEL_API_BASE_URL ?? 'https://api.meta.ai/v1'
  const model = process.env.MODEL_NAME ?? 'muse-spark-1.3'
  const { instructions, input } = buildPrompt(req)
  try {
    const res = await fetch(`${base}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      // max_output_tokens counts reasoning plus visible text; "low" effort keeps both small. store:false keeps nothing on the provider side.
      body: JSON.stringify({ model, instructions, input, max_output_tokens: 1500, reasoning: { effort: 'low' }, store: false }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return json({ source: 'template' })
    const text = extractText(await res.json())
    if (!checkOutput(text)) return json({ source: 'template' })
    cache.set(key, text.trim())
    return json({ source: 'ai', text: text.trim() })
  } catch {
    // Log only the category, never the body or key.
    console.warn('advice: model call failed')
    return json({ source: 'template' })
  }
}
