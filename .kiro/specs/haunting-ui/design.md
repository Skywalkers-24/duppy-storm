# Design Document: Haunting UI

## Overview
A stack of full-screen, pointer-transparent layers sits over the replay screen. A small state machine (the stage) switches the palette; other layers read dread directly. Calm mode is a single boolean in the app context that every layer checks.

## Architecture
```
┌───────────────────────────── Replay screen ─────────────────────────────┐
│ z 30  Header (language, Sound, Calm)  ·  Disclaimer on the start screen  │
│ z 22  Whisper                                                           │
│ z 21  HUD · controls · "due now" · packing grid                         │
│ z 20  Flashlight / blackout overlay        (landfall; <=45% in Calm)    │
│ z 15  Lightning flash                       (terror, landfall; not Calm)│
│ z 12  Cracks                                (opacity from dread)        │
│ z 10  Rain canvas                           (density from dread)        │
│ z  1  Storm map (SVG)                                                    │
│ body  background colour  ◄── applyTheme(stage) sets CSS variables        │
└─────────────────────────────────────────────────────────────────────────┘
 Synth (Web Audio): wind gain/filter ◄ dread · drone ◄ dread above 50 · thunder ◄ Lightning
```

## Components and Interfaces
```ts
// src/ui/themes.ts
export interface Theme { bg; fg; card; muted; accent; onAccent }
export const THEMES: Record<Stage, Theme>
export function applyTheme(stage: Stage, root?: HTMLElement): void
export function contrast(a: string, b: string): number   // WCAG ratio

// src/ui/effects/Effects.tsx
RainCanvas({ dread, calm })
Lightning({ stage, calm, running, onThunder })   // uses FlashLimiter(3), 140 ms flash
Flashlight({ stage, calm })                      // radial-gradient follows pointer
Cracks({ dread, calm })

// src/ui/audio/synth.ts
class Synth { start(): Promise<void>; stop(): void; update(dread, calm): void; thunder(): void }
```

### Theme table
| Stage | bg | fg | accent | Mood |
|---|---|---|---|---|
| calm | #f4ecdc | #14262c | #0b6b66 | warm sand, teal |
| uneasy | #cfd6d4 | #12222a | #0a5059 | storm grey |
| dread | #26343b | #eef3f2 | #7fe0c8 | slate, mint |
| terror | #0f161a | #f0f4f3 | #b8f2a2 | near black, sick green |
| landfall | #040607 | #e8eeed | #ff9484 | black, coral |

### Behaviour by stage
| Stage | Effects on | Sound |
|---|---|---|
| calm | none | silent |
| uneasy | rain starts above 15% dread | faint wind |
| dread | heavier rain, "due now" card matters most | wind rising |
| terror | lightning, tremble, cracks, whispers, pulsing missing items | wind, drone, thunder |
| landfall | blackout with flashlight | roar (wind at its highest) |

### Calm mode
`html[data-calm="true"]` plus React props. Rain capped to 40 gentle drops; no lightning scheduled; no cracks; Flashlight at 45% opacity; drone 0; wind cap 0.12 vs 0.55; CSS animations disabled for title flicker, pulse, spin and tremble. Default on when `matchMedia('(prefers-reduced-motion: reduce)')` is true. A global `@media (prefers-reduced-motion: reduce)` rule turns off all animation and transition.

### Rain
Drop count `= floor((calm ? 40 : 560) * dread/100)` when dread is above 15, else 0. Slant `= (calm ? 1 : 1.5 + 6*d)` px. Streak alpha `= 0.15 + 0.3 * d`. One `requestAnimationFrame` loop, drops reused (no per-frame allocation beyond growth).

### Lightning
`FlashLimiter(3)`. Wait `3.5 s + rand(3.5 s)` at terror, `1.8 s + rand(3.5 s)` at landfall. On fire: try the limiter, show the white layer for 140 ms at 55% opacity, call thunder after `350 + rand(900)` ms. Single flashes only, so the real rate is under one per 1.8 s.

### Whispers
Every 3.5 s an index increments. The whisper shows the unpacked critical item at `index % missing.length`, in the active language, lowercased inside the `replay.whisper` template. Whispers are `aria-hidden` (the same information is in the packing grid).

## Data Models
Context fields used: `calm`, `lang`, `stage`, `packed[]`. Theme and `data-calm` are written to `<html>` in a single `useEffect`.

## Correctness Properties
1. **Contrast**: for every stage, fg/bg, fg/card, muted/bg, muted/card, accent/bg and onAccent/accent are at least 4.5:1.
2. **Flash limit**: no sequence of attempted flashes yields more than three allowed per second (see dread-engine).
3. **Calm is quiet**: with Calm on, no lightning timer is created, cracks opacity is 0, and the blackout opacity is at most 0.5.
4. **One stage per dread**: `stageFor` is total and ordered (see dread-engine).
5. **Whisper subset**: every whispered item is an unpacked critical item.
6. **Translation parity**: every UI string exists in all four languages with the same placeholders.

## Error Handling
- Web Audio unavailable or blocked: `Synth.start` returns without error; the app stays silent.
- `localStorage` blocked: persistence is skipped, nothing else changes.
- Canvas 2D unavailable: the rain effect returns early.
- Geolocation denied: message and place list.

## Testing Strategy
- Property 1: `tests/unit/contrast.test.ts` (5 stages).
- Properties 2 and 4: `tests/property/dread.property.test.ts`.
- Property 3: `tests/e2e/flow.spec.ts` "calm mode removes flashes and the blackout".
- Property 6: `tests/unit/i18n.test.ts`.
- Visual: screenshots at every stage on a Pixel 7 profile, reviewed by hand and by the `accessibility-reviewer` agent.
