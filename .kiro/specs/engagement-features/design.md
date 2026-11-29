# Design Document: Engagement Features

## Overview
Each feature is a small pure function in `src/core` (tested with fast-check) plus a thin UI layer. New packages: `motion` (screen transitions, MIT), `canvas-confetti` (celebration, ISC, loaded with dynamic `import()`), `@axe-core/playwright` (accessibility audits in e2e, MPL-2.0, dev only).

## Components and Interfaces
```ts
// src/core/plan.ts
export function readiness(plan: Plan, ticked: readonly string[]): number

// src/core/curve.ts
export function downsample(values: number[], n: number): number[]
export function curvePath(values: number[], w: number, h: number, pad?: number): string
export function xAt(progress: number, w: number, pad?: number): number

// src/core/storms-live.ts
export interface LiveStorm { name: string; kt: number | null }
export function parseActiveStorms(json: unknown): LiveStorm[]          // max 10, names [\p{L}\p{N} '-]{1,40}
export function fetchLiveStorms(opts?): Promise<{ ok: true; storms: LiveStorm[] } | { ok: false }>

// api/storms.ts    GET -> { storms, updatedAt }, 5 min cache, 502 if NHC is down and nothing cached
// src/ui/audio/synth.ts   heartbeat(strength: number): void   // 62 Hz + 50 Hz sine pulses, 200 ms apart
// src/core/types.ts       EmergencyCard { meeting, contact, shelter, medical }
```

Context additions (`src/ui/ctx.ts`): persisted `largeText`, `card`; session `history: number[]`, `packMarks: number[]`.

## Decisions
- **No exit animation.** The first version used `AnimatePresence mode="wait"`. The e2e suite showed that a tap on "Play" right after the replay opened was lost. A screenshot proved the button was never pressed. Removing the exit phase fixed it, so screens only fade in.
- **Map loads late but without a jump.** `StormMap` is `React.lazy` (the 50m world data is about 780 KB). The questionnaire starts the download early, and the placeholder has the same `aspect-ratio` and `max-height` as the map, so nothing moves when it arrives.
- **Live data through a proxy.** `CurrentStorms.json` sends no `Access-Control-Allow-Origin` header (checked with curl on 2026-11-29), so the browser cannot read it directly.
- **Header above the blackout.** axe found the language, brand and Calm toggle at 1.4:1 contrast under the landfall overlay. The header now has its own background and sits above the effect layers.

## Correctness Properties
1. Readiness bounds and order: 0 when empty, 100 when full, never decreases with more ticks.
2. Readiness weighting: one critical item scores higher than one normal item; unknown ids score 0.
3. Downsample keeps at most n values, keeps the first and the last, and only returns input values.
4. Curve containment: for any doubles (including NaN and infinities) every path coordinate is inside the box.
5. Curve orientation: higher dread has a smaller y.
6. Live parser safety: for any JSON value the parser returns at most 10 entries with clean names and integer winds in 0..399.
7. Live fallback: network error, bad status, bad JSON and offline all return `{ ok: false }`.
8. Accessibility (e2e): axe finds no serious or critical WCAG 2.2 AA issue on every screen, in Calm and normal mode, and in es, fr and nl.

## Testing Strategy
- Properties 1 to 7: `tests/property/features.property.test.ts`.
- Property 8: `tests/e2e/a11y.spec.ts` (axe-core). The landfall audit pauses first so colours are not measured mid-fade.
- Flow: `tests/e2e/flow.spec.ts` selects a storm card, checks the readiness text, fills and restores the emergency card offline.
