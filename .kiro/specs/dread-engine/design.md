# Design Document: Dread Engine

## Overview
Two small pure modules: `src/core/dread.ts` (dread, stage, category) and `src/core/flash.ts` (flash limiter). The replay samples the storm 60 times per second, computes `dreadFor(distanceKm, windKt)`, and feeds the result to the UI, the audio synth and the effects.

## Architecture
```
 StormMap sample ──► { distanceKm, kt } ──► dreadFor() ──► dread 0..100 ──► stageFor() ──► Stage
                                                  │                              │
                                                  ▼                              ▼
                                        RainCanvas density            themes.applyTheme(stage)
                                        Cracks opacity                Lightning (if terror/landfall and not Calm)
                                        Synth wind + drone            Flashlight (landfall)
                                        Dread bar + meter             Whispers (terror/landfall)
```

## Components and Interfaces
```ts
export const DREAD_RADIUS_KM = 900
export const STAGES: { stage: Stage; min: number }[]   // calm 0, uneasy 20, dread 40, terror 60, landfall 85
export function dreadFor(distanceKm: number, windKt: number): number
export function stageFor(dread: number): Stage
export function categoryFor(kt: number): 0 | 1 | 2 | 3 | 4 | 5

export class FlashLimiter {
  constructor(maxPerSecond = 3)
  tryFlash(nowMs: number): boolean
}
```

### Formula
```
d = max(0, distanceKm)           (Infinity if not finite)
w = max(0, windKt)               (0 if not finite)
proximity = clamp(1 - d / 900, 0, 1) ^ 1.2
intensity = 0.6 + 0.4 * clamp(w / 110, 0, 1)
dread     = round(clamp(100 * proximity * intensity, 0, 100))
```
Why these shapes: the exponent 1.2 keeps early dread gentle and makes the last 200 km steep. The intensity floor 0.6 means even a tropical storm directly overhead reaches terror, and a 110 kt hurricane overhead reaches 100.

### Stage table
| Stage | Min dread |
|---|---|
| calm | 0 |
| uneasy | 20 |
| dread | 40 |
| terror | 60 |
| landfall | 85 |

### Category table (kt)
0 below 64, 1 from 64, 2 from 83, 3 from 96, 4 from 113, 5 from 137.

## Data Models
No state except the limiter's list of recent flash times, trimmed to the last 1000 ms on each call.

## Correctness Properties
1. **Range**: for any two doubles (including NaN and infinities) `dreadFor` returns an integer in 0..100.
2. **Distance monotonic**: for any distances a, b and wind w, `dreadFor(min(a,b), w) >= dreadFor(max(a,b), w)`.
3. **Wind monotonic**: for any distance d and winds a, b, `dreadFor(d, max(a,b)) >= dreadFor(d, min(a,b))`.
4. **Far is zero, near is landfall**: `dreadFor(5000, 150) == 0` and `stageFor(dreadFor(0, 130)) == 'landfall'`.
5. **Stage order**: for any dread values a <= b, `index(stageFor(a)) <= index(stageFor(b))`; `stageFor(0) == calm`, `stageFor(100) == landfall`.
6. **Category monotonic**: for any winds a <= b, `categoryFor(a) <= categoryFor(b)`; boundaries 63/64/137 are exact.
7. **Flash limit**: for any sorted list of up to 300 attempt times, the allowed flashes never exceed three in any window `[t, t + 1000)`.

## Error Handling
No exceptions. Non-finite inputs are replaced before the formula runs. `stageFor` clamps to 0..100.

## Testing Strategy
- Properties 1 to 7: `tests/property/dread.property.test.ts` (fast-check).
- Real data: `tests/unit/storm.test.ts` checks that every real replay reaches a direct hit.
- End to end: `tests/e2e/flow.spec.ts` reads the visible stage word and requires the sequence to start at Calm and reach Landfall.
- Accessibility: Calm mode e2e asserts the blackout stays at or under 50% opacity.
