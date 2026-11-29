import type { AdviceRequest, AdviceResponse } from './advice'
import { checkOutput } from './advice'

const TEMPLATE: AdviceResponse = { source: 'template' }

/**
 * Asks the optional advice endpoint. ANY problem (offline, timeout, bad status, bad JSON, bad text)
 * returns the template marker, so the caller never needs an error path.
 */
export async function fetchAdvice(
  req: AdviceRequest,
  opts: { url?: string; timeoutMs?: number; fetchImpl?: typeof fetch; online?: boolean } = {},
): Promise<AdviceResponse> {
  const { url = '/api/advice', timeoutMs = 12_000, fetchImpl = globalThis.fetch, online = true } = opts
  if (!online || typeof fetchImpl !== 'function') return TEMPLATE
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    })
    if (!res.ok) return TEMPLATE
    const data = (await res.json()) as { source?: string; text?: unknown }
    if ((data.source === 'ai' || data.source === 'cache') && checkOutput(data.text)) {
      return { source: data.source, text: data.text }
    }
    return TEMPLATE
  } catch {
    return TEMPLATE
  } finally {
    clearTimeout(timer)
  }
}
