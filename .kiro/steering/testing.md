---
inclusion: fileMatch
fileMatchPattern: "tests/**/*"
---
# Testing guidelines

All tests run in Docker: `make test` (unit and property), `make e2e` (browser). Never run Vitest or Playwright on the host.

## Layers
| Layer | Tool | Where | What it protects |
|---|---|---|---|
| Unit | Vitest | `tests/unit` | geo maths, guidance sources, i18n completeness, storm replay on real data, theme contrast |
| Property | Vitest + fast-check | `tests/property` | invariants over thousands of random inputs |
| End to end | Playwright (Chromium, Pixel 7) | `tests/e2e` | the real flow, stage changes, offline reload, Calm mode |

## Property-based testing (PBT)
Use PBT when a rule must hold for *every* input. The rule is the test. Required properties are listed in each spec's `tasks.md`. Current ones:

**Dread engine**
- Output is an integer in 0..100 for any input, including NaN and Infinity.
- Closer never lowers dread (wind fixed). Stronger never lowers dread (distance fixed).
- Stage order matches dread order. Hurricane category never decreases with wind.

**Flash limiter**
- In any 1 second window there are at most 3 allowed flashes.

**Plan generator**
- Deterministic. Always at least one person. Every quantity is a positive integer.
- Water is at least 1 gallon per person per day over the horizon.
- Adding a person never reduces any quantity. No duplicate kit ids.
- Medicine appears when medical needs are set. Baby and pet items appear only when needed.
- Low-lying and wooden homes get "leave early", others get "shelter in place".
- Timeline is sorted earliest to latest. The disclaimer is always the first note; documents are always present.

**Games** (`game`, `night`, `bag-flood`, `gaps`, `realism` property files)
- Scores stay in 0..100; the same seed gives the same run; every card is reachable.
- The bag always holds every must-have on every difficulty; evacuating never drops a must-have before a decoy.
- Flood Run: every map is winnable before it is shown, water only rises, the shelter never floods, the same seed gives the same village.

**Duppy Defense and Grab & Go** (`defense-grab.property.test.ts`)
- Every ghost kind has exactly one counter, never a decoy; the tray always holds every counter; every must-have gets a ghost; only the counter banishes; each ghost ends exactly once; on Easy a slow defender stops every ghost.
- Grab & Go: every must-have floats past; never more than a handful at once; the bag never overflows or doubles up; grabbing every must-have is a full must-have score. Pacing puts 75% of a run before landfall.

**Robustness** (`robustness.property.test.ts`)
- Any JSON in localStorage gives a usable state (shapes checked field by field; the plan still builds).
- Whispers only name must-haves that are not packed.
- A flooded square is never described to a screen reader as walkable.

**AI advice** (`advice.property.test.ts`)
- Requests are validated to counts, flags and enums only; output with links or doses (any unit, spelled out or not) is rejected; caps and the cache hold.

When a property fails, fast-check prints a **minimal counterexample**. Fix the code, then keep the failing case as a plain unit test.

## Unit test rules
- One behaviour per `it`. Name the behaviour, not the function.
- Test the real storm data, not mocks: the HURDAT2 JSON is small and ships with the app.
- The i18n test must fail if any language misses a key or changes a `{placeholder}`. This catches half-translated releases.

## End-to-end rules
- Use `?replaySeconds=8` to shorten the replay. Never use fixed sleeps longer than needed; poll the visible stage word.
- Take a screenshot at every stage (`e2e-artifacts/`). They feed the demo video and the write-up.
- Test offline: wait for `navigator.serviceWorker.ready`, go offline, reload, expect the plan.
- Test Calm mode: the blackout opacity must be <= 0.5 and `data-calm="true"`.

## When you fix a bug
Add the test first, watch it fail, fix, watch it pass. Record notable bugs in `docs/KIRO_WRITEUP.md` (judges ask what PBT caught).
