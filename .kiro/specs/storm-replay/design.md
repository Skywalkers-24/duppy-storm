# Design Document: Storm Replay

## Overview
Data flows from NOAA to a build script to bundled JSON, then through a pure replay module to an SVG map. Everything after the build step runs offline in the browser.

## Architecture
```
 nhc.noaa.gov HURDAT2 (public domain text file)
        │  make storms   (python:3.14-slim in Docker, stdlib only)
        ▼
 src/data/storms/al152017.json ... index.json     {id, name, year, peakKt, source, points[{t,lat,lon,kt,status}]}
        │  import.meta.glob (eager)
        ▼
 src/data/storms.ts  STORMS[]
        │
        ▼
 core/storm.ts  buildReplay(storm, user) ──► Replay { shifted, startMs, endMs, closestMs }
                sample(replay, progress)  ──► { lat, lon, kt, tMs, hoursToClosest, distanceKm }
        │
        ▼
 ui/screens/Replay.tsx  ──► StormMap (d3-geo + topojson + world-atlas 50m)
                        ──► dreadFor / stageFor  (see dread-engine spec)
```

## Components and Interfaces

### Build script `scripts/build_storms.py`
- Downloads `hurdat2-1851-2025-092326.txt` from nhc.noaa.gov (URL looked up on https://www.nhc.noaa.gov/data/ when it changes).
- Parses header lines (`AL152017, MARIA, 67,`) and data lines (`20170916, 1200, , TS, 12.2N, 54.3W, 45, ...`).
- Keeps: Ivan 2004, Irma 2017, Maria 2017, Dorian 2019, Beryl 2024. Drops rows with missing wind.
- Writes compact JSON (no whitespace) plus `index.json` with name, year, peak and point count.

### `src/core/storm.ts`
```ts
export interface Sample extends LatLon { kt: number; tMs: number; hoursToClosest: number; distanceKm: number }
export interface Replay { storm: Storm; user: LatLon; shifted: Storm['points']; startMs: number; endMs: number; closestMs: number }
export function anchorPoint(storm: Storm): Storm['points'][number]
export function buildReplay(storm: Storm, user: LatLon): Replay
export function sample(r: Replay, progress: number): Sample
```
Algorithm:
1. `anchorPoint`: strongest point inside the Caribbean box, else strongest overall.
2. Shift every point by `(user - anchor)`.
3. Closest Approach = index of the minimum haversine distance to the user.
4. Window start = first index (up to closest) within 1500 km; window end = last index (from the end back to closest) within 1000 km; if end equals closest and more points exist, take the next one.
5. `sample` finds the surrounding pair of points by time and interpolates linearly; progress is clamped to 0..1.

### `src/ui/components/StormMap.tsx`
- `geoMercator().fitExtent` to the Window points plus the user, 40 px padding, viewBox 800 x 480.
- `Base` (memoised on `replay` and `projection`) draws sea, land path from `feature(topology.objects.countries)`, dashed track, and the user marker. Only the storm group re-renders each frame.
- Storm symbol: rotating spiral whose radius grows with hurricane category.

### Replay screen `src/ui/screens/Replay.tsx`
- `requestAnimationFrame` loop advances progress by `dt / duration` while playing.
- `duration` from `?replaySeconds` (3..300 s) or 75 s.
- Packing grid: critical and high items as toggle buttons (`aria-pressed`); critical items that are unpacked glow and whisper at terror and landfall.
- "Due now": the earliest plan step whose `hoursBefore >= hoursToClosest`.
- Finish goes to the Survived screen, which lists missing critical items and can render a share card on a canvas.

## Data Models
`Storm { id, name, year, peakKt, source, points[] }`, `Point { t (ISO), lat, lon, kt, status }`. About 60 to 95 points per storm, under 12 KB each.

## Correctness Properties
1. **Real data**: every bundled storm cites HURDAT2, has more than 30 points and a peak of at least 100 kt.
2. **Direct hit**: for every storm and every listed place, the sample at closest approach is within 250 km of the place, and the sample at progress 0 is more than 300 km away.
3. **Smooth**: for any replay, consecutive samples at 1/200 steps are less than 250 km apart.
4. **Window order**: `endMs > startMs` for every storm and place.
5. **Interpolation bounds**: for progress outside 0..1 the sample equals the nearest end.
6. **Shift invariance**: shifting a track never changes wind values or time order.

## Error Handling
- No storms found: the Start screen shows an empty selector and the app still offers the plan.
- Geolocation denied or unavailable: a status message asks the user to choose a place.
- Corrupt or missing JSON cannot happen at runtime (bundled at build time); the unit test guards the data.

## Testing Strategy
- `tests/unit/storm.test.ts` covers properties 1 to 4 on the real data for 5 storms x 18 places.
- Properties 5 and 6 are listed as follow-up property tests.
- `tests/e2e/flow.spec.ts` plays an 8-second replay and screenshots each stage.
