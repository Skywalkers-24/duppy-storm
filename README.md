# Duppy Storm

*In Caribbean folklore a duppy is a ghost. This one is a hurricane.*

[![CI](https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml/badge.svg)](https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml)

A hurricane-preparedness game for the Caribbean. Pick your town and a real past hurricane. The storm moves toward you on a map, and the closer it gets, the more the app haunts you: rain, lightning, cracks, whispers about what you forgot, then a blackout at landfall. Pack your kit before it hits. At the end you get a real, printable plan for your household that works offline.

Built for **Kiroween 2026**, Costume Contest category.

> A planning aid and a game, not an official warning. Always follow your national weather service and civil protection authorities.

## Features
- **Real storm data**: Ivan 2004, Irma 2017, Maria 2017, Dorian 2019 and Beryl 2024 from NOAA's HURDAT2 best-track database, moved to your location ("what if Maria hit here?").
- **Five dread stages** (calm, uneasy, dread, terror, landfall) drive colours, rain, lightning, cracks, a heartbeat, whispers and a flashlight blackout. Every effect points at something you still need to do.
- **Household plan**: 9 questions give a kit list with quantities, a timeline, shelter and evacuation steps, documents, a readiness score and a family emergency card. Print it or save it as a PDF.
- **Results**: a dread curve showing when you packed each item, and a share card.
- **Works offline** after the first visit (installable PWA). No accounts, no tracking.
- **Four languages**: English, Español, Français, Nederlands.
- **Accessible**: Calm mode (no flashes, shake or loud sound), a large-text setting, a limit of 3 flashes per second, and native form controls. Every screen passes an automated WCAG 2.2 AA check with axe-core.
- **Optional extras** (off by default, need a server): live active-storm list from the US National Hurricane Center, and a short AI-written household summary.

## Run it
Everything runs in Docker. No Node or Python is needed on your machine.

```bash
make image   # build the dev image
make dev     # http://localhost:5173
make check   # lint + unit/property tests + production build
make e2e     # browser tests (Playwright + axe) with screenshots in e2e-artifacts/
make storms  # rebuild storm tracks from NOAA HURDAT2 (Python 3.14)
```

The game also accepts `?replaySeconds=20` to shorten the replay for demos.

## Optional server features
The static build is complete on its own. On a host that runs the functions in `api/` (for example Vercel):

| Variable | Where | Effect |
|---|---|---|
| `VITE_LIVE_ENABLED=true` | build | Show the live storm watch (`api/storms.ts` proxies NHC `CurrentStorms.json`, which has no CORS header) |
| `VITE_ADVICE_ENABLED=true` | build | Ask `api/advice.ts` for a short summary |
| `MODEL_API_KEY` | server only | Meta Model API key (`muse-spark-1.3`, Responses API). Never exposed to the browser |
| `AI_DAILY_CAP` | server only | Maximum model calls per day (default 200) |

The AI receives only counts, flags, house type and language. It never receives location, names or the emergency card. Any failure falls back to fixed text. The in-memory cap and cache reset when a function instance restarts.

## Tests
- **71 unit and property tests** (Vitest + fast-check), covering dread maths, the plan generator, readiness, the chart, the live-storm parser, AI request validation and output filtering, caps, fallbacks, key isolation, colour contrast and translation completeness.
- **6 browser tests** (Playwright, Pixel 7 profile), covering the full flow, every dread stage, offline reload, Calm mode, large text, and axe audits on every screen in four languages.

## Data and credits
- Storm tracks: NOAA National Hurricane Center, HURDAT2 (public domain). https://www.nhc.noaa.gov/data/#hurdat
- Live storms: NOAA NHC `CurrentStorms.json` (public domain).
- Kit guidance: Ready.gov, https://www.ready.gov/kit. Numbers marked "illustrative" in `src/core/guidance.ts` are planning assumptions.
- Map: Natural Earth via `world-atlas` (public domain). Fonts: Nunito and Special Elite (SIL Open Font License) via Fontsource.
- Libraries: React, Vite, d3-geo, topojson-client, lucide-react, motion, canvas-confetti, vite-plugin-pwa, Vitest, fast-check, Playwright, axe-core.

## How Kiro was used
See [docs/KIRO_WRITEUP.md](docs/KIRO_WRITEUP.md) and the `.kiro/` folder: 8 specs, 11 steering files, 9 hooks, 2 custom agents and MCP servers that run in Docker.

## License
MIT. See [LICENSE](LICENSE).
