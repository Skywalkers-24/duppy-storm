<p align="center">
  <img src="docs/media/banner.jpg" alt="Duppy Storm: hurricane prep that plays like survival horror" width="100%">
</p>

<p align="center">
  <a href="https://skywalkers-24.github.io/duppy-storm/"><b>▶ Play it</b></a> ·
  <a href="https://youtu.be/_1LNAlOpfMc"><b>🎬 Demo video (YouTube, 2:48)</b></a> ·
  <a href="https://github.com/Skywalkers-24/duppy-storm/releases/tag/demo-v1">MP4 download</a> ·
  <a href="docs/KIRO_WRITEUP.md"><b>How Kiro built it</b></a> ·
  <a href="https://dev.to/skywalkers24/i-built-a-hurricane-prep-horror-game-with-kiro-for-the-kiroween-2026-hackathon-2kjj"><b>📝 Blog post</b></a>
</p>

<p align="center">
  <a href="https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml"><img src="https://github.com/Skywalkers-24/duppy-storm/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/Skywalkers-24/duppy-storm/actions/workflows/pages.yml"><img src="https://github.com/Skywalkers-24/duppy-storm/actions/workflows/pages.yml/badge.svg" alt="Pages deploy"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2f8f83" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/Kiroween%202026-Costume%20Contest-8b2f2f" alt="Kiroween 2026, Costume Contest">
  <a href="docs/KIRO_WRITEUP.md"><img src="https://img.shields.io/badge/built%20with-Kiro-5b3fd6" alt="Built with Kiro"></a>
</p>

# <img src="public/img/logo-mark.webp" alt="" width="40" align="top"> Duppy Storm

*In Caribbean folklore a duppy is a ghost. This one is a hurricane.*

Duppy Storm is a hurricane-preparedness game for the Caribbean that plays like survival horror. Pick your town and a real past hurricane. The closer the storm gets, the more the app haunts you: rain, lightning, cracked glass, a heartbeat, the items you forgot whispering their names, then a blackout at landfall where you only see what your flashlight touches. When the storm passes you get a real, printable plan for your household that works with no signal.

Built with Kiro for **Kiroween 2026**, Costume Contest category.

> A planning aid and a game, not an official warning. Always follow your national weather service and civil protection authorities.

## Demo video

[![Duppy Storm demo video on YouTube](https://img.youtube.com/vi/_1LNAlOpfMc/maxresdefault.jpg)](https://youtu.be/_1LNAlOpfMc)

2:48, with narration and the app's own sound. Also as an [MP4 download](https://github.com/Skywalkers-24/duppy-storm/releases/tag/demo-v1).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/media/long-night.jpg" alt="The Long Night: a hurricane track on a map of the Caribbean beside the Duppy Defense yard. A Dry taps ghost shows Drinking water under it, and that packet is being dragged onto a green row"><br><b>The Long Night.</b> A real NOAA track closes in on your town. On the right, Duppy Defense: each ghost shows the item that stops it; drag that packet onto a green tile in its path.</td>
    <td width="50%"><img src="docs/media/landfall.jpg" alt="Landfall: the screen is almost dark and the text reads You forgot the drinking water"><br><b>Landfall.</b> The power goes, the screen goes dark, and the items you forgot whisper.</td>
  </tr>
  <tr>
    <td><img src="docs/media/grab-and-go.jpg" alt="Grab and Go: a kit item drifts over a dark village while the bag list fills on the right"><br><b>Grab &amp; Go.</b> Grab what you need as it drifts past and fades. The bag is always too small.</td>
    <td><img src="docs/media/flood-run.jpg" alt="Flood Run: a top-down village map with the player, the shelter and rising water"><br><b>Flood Run.</b> Lead your family to the shelter before the low roads flood.</td>
  </tr>
  <tr>
    <td><img src="docs/media/results.jpg" alt="Results: storm score 64 of 100, a dread curve and the list of missing items"><br><b>Results.</b> Your score, your dread curve and what the storm found missing.</td>
    <td><img src="docs/media/plan.jpg" alt="Your plan: readiness, advice, family emergency card, kit list and a 72-hour timeline"><br><b>Your plan.</b> A kit list with quantities, a 72-hour timeline and a family emergency card. Print it or save it as a PDF.</td>
  </tr>
</table>

## Why

Every season people promise to prepare, then buy water the day before the storm, when the shelves are empty. Checklists are easy to ignore. Dread is not. Every spooky effect in Duppy Storm points at something you still need to do, and the game ends by handing you the checklist you skipped.

## Three games

| Game | What you do | What it teaches |
|---|---|---|
| **The Long Night** | A real NOAA hurricane track closes in on your town on an offline map. Beside it, **Duppy Defense**: a lane-defense yard in five themes (village, beach, rainforest, harbour, hill town). Storm ghosts (darkness, dry taps, a cut hand, no news, a dying phone) walk toward your house. Each ghost shows the kit item that stops it and that packet glows: drag it into the ghost's path (or tap it, then a tile) and tap lanterns for more points. Timed choice cards hide real steps among myths, and you decide to shelter or evacuate. | Each kit item exists to answer a real problem |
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

A horror UI can hurt people, so accessibility is part of the design:

- **Gentle mode** (header, every screen) removes lightning, shaking, cracks, thunder and the heartbeat, dims the blackout and quiets the sound. It turns on by itself when your system asks for reduced motion.
- **Sound switch** (header, every screen) stops all sound at once.
- Lightning goes through a rate limiter: never more than 3 flashes in a second (WCAG 2.3.1), checked by a property test.
- Every stage palette passes 4.5:1 contrast (unit test). Every screen passes axe-core WCAG 2.2 AA checks in four languages and both modes.
- All three games can be played with a keyboard: every game control is a native button, and Flood Run also takes the arrow keys. Flood Run describes the four squares around you in words for screen readers ("North: dry street. East: water 20 cm ..."), plus the distance to the shelter.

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

- **133 unit and property tests** (Vitest + fast-check, 19 files): dread maths, the plan generator, all three games (one counter per ghost, every must-have gets a ghost, Easy always defendable, the Grab & Go bag never overflows, flood maps always winnable, water only rising), saved-state recovery, the live-storm parser, AI request validation and output filtering, caps, key isolation, colour contrast and translation completeness.
- **27 browser tests** (Playwright on a Pixel 7 profile and two desktop sizes): the full flow, every dread stage, all three games, the desktop layout (the game takes 60-65% of the width and every kit packet shows without scrolling), dragging a kit packet onto a tile, offline reload, Gentle mode, the Sound switch, large text, no broken images, and axe audits on every screen in four languages.

## How Kiro was used

| Kiro feature | In this repo | What it did here |
|---|---|---|
| **Specs** | 10 in [`.kiro/specs/`](.kiro/specs) | EARS requirements, a design with correctness properties, and tasks for every part with rules or numbers: dread engine, storm replay, plan generator, household form, Duppy Defense, offline PWA, AI advice and more. The properties became fast-check tests. |
| **Steering** | 11 in [`.kiro/steering/`](.kiro/steering) | Product, tech, structure, safety, accessibility, i18n, testing, writing voice, the haunting UI design, the spec workflow and the Kiroween rules. |
| **Hooks** | 11 in [`.kiro/hooks/`](.kiro/hooks) | 4 command hooks (secret guard before commits and on save, core tests on save, `make check` after a spec task) and 7 agent hooks (translation sync, guidance sources, contrast, UI accessibility, storm data, plan integration, spec progress log). |
| **Custom agents** | 3 in [`.kiro/agents/`](.kiro/agents) | Review-only safety, accessibility and code reviewers, with file writes denied. On Nov 30 they found 1 safety blocker, 4 accessibility blockers and 11 code bugs; all were fixed. |
| **Skills** | 2 in [`.kiro/skills/`](.kiro/skills) | `full-check` runs every check in Docker; `submission-check` audits the repo against the hackathon rules. |
| **MCP** | 3 in [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json), all in Docker | `fetch` re-reads Ready.gov and NHC sources, `context7` serves library docs, `playwright` is configured but off. |

The full story, including what each piece caught and what failed, is in [docs/KIRO_WRITEUP.md](docs/KIRO_WRITEUP.md). The build story is also on dev.to: [I built a hurricane-prep horror game with Kiro for the Kiroween 2026 hackathon](https://dev.to/skywalkers24/i-built-a-hurricane-prep-horror-game-with-kiro-for-the-kiroween-2026-hackathon-2kjj).

## Data and credits

- Storm tracks: NOAA National Hurricane Center, HURDAT2 (public domain). https://www.nhc.noaa.gov/data/#hurdat
- Live storms: NOAA NHC `CurrentStorms.json` (public domain).
- Kit guidance: Ready.gov, https://www.ready.gov/kit, /hurricanes and /power-outages. Numbers marked "illustrative" in `src/core/guidance.ts` are planning assumptions, and the source text says so.
- Place names: © OpenStreetMap contributors, via Nominatim.
- Map: Natural Earth via `world-atlas` (public domain). Fonts: Nunito and Special Elite (SIL Open Font License) via Fontsource.
- Art: the project art pack (originals not committed), optimised into `public/img` with `make images`.
- Libraries: React, Vite, d3-geo, topojson-client, lucide-react, motion, canvas-confetti, vite-plugin-pwa, Vitest, fast-check, Playwright, axe-core.

## License

MIT. See [LICENSE](LICENSE).
