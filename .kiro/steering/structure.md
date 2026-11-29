---
inclusion: always
---
# Project structure

```
duppy-storm/
├── .kiro/
│   ├── specs/            requirements.md, design.md, tasks.md for each feature
│   ├── steering/         rules Kiro follows (this folder)
│   ├── hooks/            automations on file save and on demand
│   ├── agents/           custom agents (safety reviewer, accessibility reviewer)
│   └── settings/mcp.json MCP servers (run in Docker)
├── src/
│   ├── core/             PURE logic. No React, no DOM.
│   │   ├── types.ts      shared types
│   │   ├── geo.ts        haversine distance
│   │   ├── dread.ts      dread meter, stages, hurricane category
│   │   ├── flash.ts      lightning rate limiter (WCAG 2.3.1)
│   │   ├── guidance.ts   every planning number WITH its source
│   │   ├── plan.ts       generatePlan(profile) -> Plan
│   │   └── storm.ts      replay: shift track to the user, interpolate, sample
│   ├── data/
│   │   ├── storms/       real NOAA HURDAT2 tracks (built by scripts/build_storms.py)
│   │   ├── storms.ts     loader
│   │   └── locations.ts  Caribbean places
│   ├── i18n/             en (source of truth), es, fr, nl
│   └── ui/
│       ├── ctx.ts        context object and useApp hook
│       ├── app-context.tsx  provider + persistence (localStorage)
│       ├── themes.ts     five stage palettes + contrast helper
│       ├── screens/      Start, Questionnaire, Replay, Survived, Plan
│       ├── components/   Header/Footer, StormMap
│       ├── effects/      RainCanvas, Lightning, Flashlight, Cracks
│       └── audio/        Web Audio synth
├── scripts/build_storms.py
├── tests/
│   ├── unit/             geo, guidance, i18n, storm, contrast
│   ├── property/         dread.property, plan.property (fast-check)
│   └── e2e/              Playwright flow
├── docs/                 KIRO_WRITEUP.md, DEMO_SCRIPT.md, BLOG.md, SOCIAL.md, SUBMISSION.md
├── Dockerfile, Dockerfile.e2e, docker-compose.yml, Makefile
└── PLAN.md (in the parent workspace) has the full project brief
```

## Dependency direction
`ui` → `core`, `data`, `i18n`. `core` never imports from `ui`. `data` imports types from `core` only. Breaking this makes logic untestable.

## Naming
- Files: `kebab-case` for modules, `PascalCase.tsx` for components.
- i18n keys: `area.name`. Kit item ids are `snake_case` and map to `kit.<id>`, timeline ids to `step.<id>`, evacuation to `evac.<id>`, documents to `doc.<id>`, notes to `note.<id>`.
- Tests: `*.test.ts` (Vitest), `*.spec.ts` (Playwright), property tests in `tests/property/`.
