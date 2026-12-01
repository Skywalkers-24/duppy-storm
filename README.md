# Duppy Storm

*In Caribbean folklore a duppy is a ghost. This one is a hurricane.*

[![CI](https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml/badge.svg)](https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml)

Duppy Storm is a hurricane-preparedness game for the Caribbean that plays like survival horror. Pick your town and a real past hurricane. The closer the storm gets, the more the app haunts you: rain, lightning, cracked glass, a heartbeat, the items you forgot whispering their names, then a blackout at landfall where you only see what your flashlight touches. When the storm passes you get a real, printable plan for your household that works with no signal.

Built with Kiro for **Kiroween 2026**, Costume Contest category.

> A planning aid and a game, not an official warning. Always follow your national weather service and civil protection authorities.

**Play it:** https://skywalkers-24.github.io/duppy-storm/ · **Video:** _YouTube link_ · **How Kiro built it:** [docs/KIRO_WRITEUP.md](docs/KIRO_WRITEUP.md)

## Why

Every season people promise to prepare, then buy water the day before the storm, when the shelves are empty. Checklists are easy to ignore. Dread is not. Every spooky effect in Duppy Storm points at something you still need to do, and the game ends by handing you the checklist you skipped.

## Three games

| Game | What you do | What it teaches |
|---|---|---|
| **The Long Night** | A real NOAA hurricane track closes in on your town on an offline map. Beside it, **Duppy Defense**: a lane-defense yard in five themes (village, beach, rainforest, harbour, hill town), each with its own storm. Storm ghosts (darkness, dry taps, a cut hand, no news, a dying phone) walk toward your house; spend prep points to plant the kit item that stops each one, and tap lanterns for more. Answer timed choice cards where real steps hide among myths and decide to shelter or evacuate. | Each kit item exists to answer a real problem |
| **Grab & Go** | The storm is minutes away. Your belongings drift through the dark house and fade. Tap to grab them into a bag that is always too small; decoys waste room. | Must-haves first, under pressure |
| **Flood Run** | Lead your family through a flooding village to the shelter. Low roads flood first, power lines block streets, a neighbour needs a knock. | Never walk into flood water; leave early, on high ground |

Three difficulties (Easy, Normal, Duppy), five storms on a ladder from weakest to strongest, scores, best runs and seven badges.

## What else is in it

- **Real storm data**: Ivan 2004, Irma 2017, Maria 2017, Dorian 2019 and Beryl 2024 from NOAA's HURDAT2 best-track database, moved to your location ("what if Maria hit here?"). The game says on screen that it is a past storm, not a forecast.
- **Five dread stages** (calm, uneasy, dread, terror, landfall) drive the palette, the painted village, rain, lightning, cracks, sound and whispers. Each effect has a job: missing must-haves glow and whisper, packed items stay calm, the blackout shows why flashlights and charged phones matter.
- **Household plan**: one screen of counters and toggles (or "Skip: typical family") gives a kit list with quantities, a 72-hour timeline, shelter and evacuation steps, documents, a readiness score and a family emergency card. Print it or save it as a PDF.
- **Results**: a dread curve showing when you packed each item, what the storm found missing, and a share card.
- **Works offline** after the first visit (installable PWA). No accounts, no analytics, no tracking.
- **Four languages**: English, Español, Français, Nederlands.
- **Sound** is synthesised with the Web Audio API (wind, thunder, knocks, heartbeat). No audio files.
- **Optional extras** (off by default, need a server): a live active-storm list from the US National Hurricane Center, and a short AI-written household summary with a fixed-text fallback.

## Accessible horror

A horror UI can hurt people, so accessibility is part of the design, not an afterthought:

- **Gentle mode** (header, every screen) removes lightning, shaking, cracks, thunder and the heartbeat, dims the blackout and quiets the sound. It turns on by itself when your system asks for reduced motion.
- **Sound switch** (header, every screen) stops all sound at once.
- Lightning goes through a rate limiter: never more than 3 flashes in a second (WCAG 2.3.1), checked by a property test.
- Every stage palette passes 4.5:1 contrast (unit test). Every screen passes axe-core WCAG 2.2 AA checks in four languages and both modes.
- Both mini-games work with a keyboard. Flood Run describes the four squares around you in words for screen readers ("North: dry street. East: water 20 cm ..."), plus the distance to the shelter.

## Run it

Everything runs in Docker. No Node or Python is needed on your machine.

```bash
make image   # build the dev image
make dev     # http://localhost:5173
make check   # lint + unit/property tests + production build
make e2e     # browser tests (Playwright + axe) with screenshots in e2e-artifacts/
make storms  # rebuild storm tracks from NOAA HURDAT2 (Python 3.14)
```

URL options for demos and tests: `?replaySeconds=20` shortens The Long Night, `?intro=0` skips the intro, `?cards=0` hides the choice cards.

## Optional server features

The static build is complete on its own. On a host that runs the functions in `api/` (for example Vercel):

| Variable | Where | Effect |
|---|---|---|
| `VITE_LIVE_ENABLED=true` | build | Show the live storm watch (`api/storms.ts` proxies NHC `CurrentStorms.json`, which has no CORS header) |
| `VITE_ADVICE_ENABLED=true` | build | Ask `api/advice.ts` for a short summary |
| `MODEL_API_KEY` | server only | Meta Model API key (`muse-spark-1.3`, Responses API). Never exposed to the browser |
| `AI_DAILY_CAP` | server only | Maximum model calls per day per function instance (default 200); also set a spend limit with the provider |

The AI receives only counts, flags, house type and language. It never receives location, names or the emergency card. Output with links or medicine doses is rejected, and any failure falls back to fixed text. The AI path has unit and property tests but has not been run against the live API.

## Privacy

No accounts, no analytics, no cookies. Your household and plan stay in your browser's storage. "Use my location" places the storm on your device; to show a town name it sends your position, rounded to about 1 km, once to OpenStreetMap Nominatim.

## Tests

- **133 unit and property tests** (Vitest + fast-check, 19 files): dread maths, the plan generator, all three games (one counter per ghost, every must-have gets a ghost, Easy always defendable, the Grab & Go bag never overflows) (scores, bag fitting and weight, flood maps always winnable, water only rising), saved-state recovery, the live-storm parser, AI request validation and output filtering, caps, key isolation, colour contrast and translation completeness.
- **26 browser tests** (Playwright on a Pixel 7 profile and two desktop sizes): the full flow, every dread stage, all three games, offline reload, Gentle mode, the Sound switch, large text, no broken images, and axe audits on every screen in four languages.

## Data and credits

- Storm tracks: NOAA National Hurricane Center, HURDAT2 (public domain). https://www.nhc.noaa.gov/data/#hurdat
- Live storms: NOAA NHC `CurrentStorms.json` (public domain).
- Kit guidance: Ready.gov, https://www.ready.gov/kit, /hurricanes and /power-outages. Numbers marked "illustrative" in `src/core/guidance.ts` are planning assumptions, and the source text says so.
- Place names: © OpenStreetMap contributors, via Nominatim.
- Map: Natural Earth via `world-atlas` (public domain). Fonts: Nunito and Special Elite (SIL Open Font License) via Fontsource.
- Art: the project art pack (originals not committed), optimised into `public/img` with `make images`.
- Libraries: React, Vite, d3-geo, topojson-client, lucide-react, motion, canvas-confetti, vite-plugin-pwa, Vitest, fast-check, Playwright, axe-core.

## How Kiro was used

The `.kiro/` folder holds 10 specs, 11 steering files, 11 hooks (4 command hooks, 7 agent hooks), 3 custom review agents, 2 skills and 3 MCP servers that run in Docker. The write-up, with what each piece caught, is in [docs/KIRO_WRITEUP.md](docs/KIRO_WRITEUP.md).

## License

MIT. See [LICENSE](LICENSE).
