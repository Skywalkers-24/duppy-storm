# Design Document: Optional AI Advice

## Overview
A single serverless function proxies one carefully limited call to the Meta Model API. The browser sends counts only. The function validates, checks cache and caps, calls the model with a strict system prompt, validates the output, caches it and returns it. Any failure returns `{ source: "template" }` and the UI keeps the fixed text.

## Architecture
```
 Plan screen ──POST /api/advice {AdviceRequest}──► api/advice.ts
      ▲                                              │ 1 validate schema (strict) ─ fail ─► 400
      │ shows Template Advice at once                │ 2 cache hit? ───────────────────────► {source:"cache", text}
      │ swaps in text + AI Label when it arrives     │ 3 rate limit per client? ─ no ──────► {source:"template"}
      │                                              │ 4 daily cap reached? ─ yes ─────────► {source:"template"}
      └─────────── {source, text} ◄──────────────────│ 5 call Meta Model API: POST {base}/responses (10 s timeout, max_output_tokens, reasoning low, store false)
                                                     │ 6 validate output ─ bad ────────────► {source:"template"}
                                                     │ 7 cache, count, return {source:"ai", text}
```
The model call is one `fetch` to the Responses API (`POST https://api.meta.ai/v1/responses`, bearer key). No SDK is needed.

## Components and Interfaces

### Environment (server only)
```
MODEL_API_KEY=            # never committed
MODEL_API_BASE_URL=https://api.meta.ai/v1      # default, from the quickstart
MODEL_NAME=muse-spark-1.3                      # default, from the quickstart
AI_DAILY_CAP=200
```
Confirmed on 2026-11-30 by reading https://dev.meta.ai/docs/quickstart and /docs/protocols/responses with the fetch tool: base URL, model id `muse-spark-1.3`, Responses API shape (`output[].content[].text`), `reasoning.effort` values (`none` is rejected), and that `max_output_tokens` includes reasoning tokens.

### Request and response
```ts
interface AdviceRequest { lang: 'en'|'es'|'fr'|'nl'; people: number; babies: number; olderAdults: number; pets: number;
  houseType: 'concrete'|'wood'|'apartment'|'lowlying'; hasVehicle: boolean; medicalNeeds: boolean; mobilityNeeds: boolean }
type AdviceResponse = { source: 'ai' | 'cache'; text: string } | { source: 'template' }
```
Validation: integers 0..50, enums exact, booleans exact, no extra keys.

### Prompt (system)
"You write a short, friendly hurricane-preparation summary for one household. Use only the facts given. Write at most 150 words in {language}. Do not give medical advice or doses. Do not predict the weather or say a storm is coming. Do not tell the reader to evacuate or stay; say to follow local authorities. Do not include links. Use plain words and short sentences."
The user message is the Advice Request as a short sentence list, built from the validated fields only.

### Output checks
Reject if empty, over 1200 characters, contains `http`, `www.`, or `\d+\s?(mg|ml)`.

### Client (`src/core/advice-client.ts`, follow-up)
```ts
export async function fetchAdvice(req: AdviceRequest, signal: AbortSignal): Promise<AdviceResponse>
```
12-second `AbortController`; any exception returns `{ source: 'template' }`. Offline: not called at all.

### Limits
- Daily cap and cache are in memory per function instance (acceptable for a hackathon; documented in the README). A durable store is a follow-up.
- Rate limit: 5 calls per minute per client IP hash.

## Data Models
Cache entry `{ text, at }` keyed by SHA-256 of the canonical JSON of the Advice Request. Daily counter keyed by UTC date.

## Correctness Properties
1. **No personal data**: for any Advice Request the prompt text contains none of the forbidden fields; the request type has no free-text field.
2. **Schema strictness**: any extra key, out-of-range number or wrong enum is rejected with 400.
3. **Fallback totality**: for any failure mode (no key, cap, timeout, network error, bad JSON, bad output) the client result is the template and no error is shown.
4. **Output filter**: for any string containing a URL or a dose pattern, the filter rejects it; for any clean string within the length limit it accepts it.
5. **Idempotent cache**: two identical requests produce one model call.
6. **Cap**: after N model calls in a day no further call is made.
7. **Key isolation**: no file under `src/` references `MODEL_API_KEY`, and the production bundle does not contain the key name.

## Error Handling
Never throws to the UI. Server logs only the failure category (timeout, cap, invalid output), never the body or key.

## Testing Strategy
- Properties 1, 2, 4, 5, 6 with fast-check against the pure helpers (`validate`, `buildPrompt`, `checkOutput`, `Cache`, `Cap`) and a fake model.
- Property 3 with a fake `fetch` that fails in each way.
- Property 7: a unit test that greps the built bundle in the e2e image.
- Manual: sample outputs in four languages reviewed by the `safety-reviewer` agent.
