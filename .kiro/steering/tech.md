---
inclusion: always
---
# Technology and commands

## Stack
- **Vite 8**, **React 19**, **TypeScript 7** (strict, `erasableSyntaxOnly`: no enums, no parameter properties).
- **d3-geo** + **topojson-client** + **world-atlas** (50m) for the offline map. No map tiles, no API keys.
- **lucide-react** icons. **@fontsource/nunito** and **@fontsource/special-elite** (fonts bundled, no CDN).
- **vite-plugin-pwa** (Workbox) for offline.
- **Vitest 5** + **fast-check** (property-based tests) + **Testing Library**. **Playwright** + **@axe-core/playwright** for end-to-end and accessibility tests.
- **motion** for screen fade-ins (no exit animations: they cost lost taps), **canvas-confetti** loaded on demand.
- **oxlint** with the `jsx-a11y` plugin for lint and accessibility lint.
- **Python 3.14** (standard library only) for `scripts/build_storms.py`.
- Web Audio API for all sound (synthesised, no audio files).

## All commands run in Docker (never on the host)
The host has no required Node or Python. Docker lives at `/Applications/Docker.app/Contents/Resources/bin/docker`; put that folder on `PATH` before calling `docker` (the credential helper lives there). If the daemon is down: `open -a Docker`.

| Command | What it does |
|---|---|
| `make image` | Build the dev image (`node:26-alpine`, `npm ci`) |
| `make dev` | Dev server on http://localhost:5173 |
| `make test` | Vitest: unit + property tests |
| `make lint` | oxlint (includes jsx-a11y) |
| `make build` | `tsc -b` + production build + service worker |
| `make check` | lint + test + build |
| `make e2e` | Playwright + axe in `mcr.microsoft.com/playwright`; flow, Calm mode, large text and WCAG audits; screenshots to `e2e-artifacts/` |
| `make storms` | Rebuild storm tracks from NOAA HURDAT2 (Python 3.14 container) |
| `make add PKG="name"` | Update `package.json` and the lock file in a throwaway container (no host `node_modules`), then rebuild the image |

Source folders are bind-mounted into the container. After changing config outside `src`, `tests`, `scripts`, `public`, run `make image`.

## Rules
- Do not add a dependency without a reason that fits the product. Prefer small, well-known, permissively licensed packages (MIT, ISC, OFL, public domain).
- Do not put secrets in code, config or logs. Keys live in server-side environment variables only. See `.env.example`.
- Keep the JS bundle lean. The 50m world map is the largest asset; do not add another large data file without lazy loading.
- Every new module in `src/core` is pure (no DOM, no network, no randomness unless seeded) and has tests.
