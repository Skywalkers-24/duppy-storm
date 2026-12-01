---
inclusion: always
---
# Project structure

```
duppy-storm/
├── .kiro/
│   ├── specs/            requirements.md, design.md, tasks.md for each feature (10 specs)
│   ├── steering/         rules Kiro follows (this folder)
│   ├── hooks/            v1 JSON hooks: command hooks (tests, secret guard) and agent hooks (i18n, a11y, sources)
│   ├── skills/           on-demand workflows: full-check, submission-check
│   ├── agents/           custom review agents: safety, accessibility, code
│   └── settings/mcp.json MCP servers (run in Docker)
├── api/                  optional Vercel functions (server only; the only place secrets are read)
│   ├── advice.ts         capped, cached AI household summary with template fallback
│   └── storms.ts         caching proxy for NHC CurrentStorms.json (no CORS upstream)
├── src/
│   ├── core/             PURE logic. No React, no DOM, no network (except the two fetch helpers named below).
│   │   ├── types.ts      shared types
│   │   ├── geo.ts        haversine distance
│   │   ├── dread.ts      dread meter, stages, hurricane category
│   │   ├── flash.ts      lightning rate limiter (WCAG 2.3.1)
│   │   ├── guidance.ts   every planning number WITH its source
│   │   ├── plan.ts       generatePlan(profile) -> Plan
│   │   ├── storm.ts      replay: shift track to the user, interpolate, sample, pace (75% of a run before landfall)
│   │   ├── game.ts       difficulties, decision cards, myths, surprise events, decoys, scores, badges
│   │   ├── night.ts      The Long Night: meters, shelter-or-evacuate, bag slots, storm ladder, whispers
│   │   ├── house.ts      Hold the House (Long Night task board): workers, timed jobs, locks, exact clock, night report
│   │   ├── bag.ts        Duppy's Bag: shapes, placement, weight, score
│   │   ├── flood.ts      Flood Run: village generator, flood times, pathfinding, square descriptions
│   │   ├── curve.ts      dread curve for the results chart
│   │   ├── advice.ts     AI request validation, prompt, output filter, caps, cache (shared with api/)
│   │   ├── advice-client.ts  browser side of the optional AI call
│   │   ├── storms-live.ts    live storm list parser + fetch
│   │   └── place-name.ts     OpenStreetMap reverse geocoding (rounded position) + parser
│   ├── data/
│   │   ├── storms/       real NOAA HURDAT2 tracks (built by scripts/build_storms.py)
│   │   ├── storms.ts     loader and storm ladder
│   │   └── locations.ts  Caribbean places
│   ├── i18n/             en (source of truth), es, fr, nl
│   └── ui/
│       ├── ctx.ts        context type and useApp hook
│       ├── app-context.tsx  provider, theme, persistence (localStorage)
│       ├── persist.ts    sanitize(): saved state is validated field by field
│       ├── worker-name.ts  display names for household workers
│       ├── themes.ts     five stage palettes + contrast helper
│       ├── assets.ts, kit-icons.ts   image paths
│       ├── screens/      Intro, Start, Games, Questionnaire, Replay (The Long Night), Bag, Flood, Survived, Plan
│       ├── components/   Header (Sound and Gentle switches, Disclaimer), HouseBoard, StormMap, FloodTile, KitIcon, HowTo, load-map
│       ├── effects/      RainCanvas, Lightning, Flashlight, Cracks
│       └── audio/        synth (Web Audio storm), ui-sound (tap sounds), entrance (intro sound)
├── scripts/
│   ├── build_storms.py   NOAA HURDAT2 -> src/data/storms (Python 3.14 stdlib, in Docker)
│   ├── optimize-images.mjs  art pack -> public/img (sharp, in a throwaway container)
│   └── hooks/secret-guard.sh  used by the secret-guard hooks (POSIX sh + grep)
├── tests/
│   ├── unit/             geo, guidance, i18n, storm, contrast, assets, ui-sound
│   ├── property/         fast-check: dread, plan, game, night, bag-flood, gaps, realism, features, advice, place-name, robustness, house
│   └── e2e/              Playwright + axe: flow, games, features, intro, desktop, desktop-flood, images, a11y
├── docs/                 KIRO_WRITEUP.md, DEMO_SCRIPT.md, BLOG.md, SOCIAL.md, SUBMISSION.md
├── Dockerfile, Dockerfile.e2e, docker-compose.yml, Makefile
└── PLAN.md (in the parent workspace) has the original brief
```

## Dependency direction
`ui` → `core`, `data`, `i18n`. `data` → `core`. `api` → `core`. `core` never imports from `ui`, `data` or `api`. Breaking this makes logic untestable.

## Naming
- Files: `kebab-case` for modules, `PascalCase.tsx` for components.
- i18n keys: `area.name`. Kit item ids are `snake_case` and map to `kit.<id>`, timeline ids to `step.<id>`, evacuation to `evac.<id>`, documents to `doc.<id>`, notes to `note.<id>`.
- Tests: `*.test.ts` (Vitest), `*.spec.ts` (Playwright), property tests in `tests/property/`.
