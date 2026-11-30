# How Kiro was used: Duppy Storm (Kiroween 2026, Costume Contest)

This file is the Devpost "how Kiro was used" write-up. It is updated as the project is built. Anything marked **TODO** has not happened yet and must be finished or removed before submitting. Do not claim a feature that was not used.

## Summary
- Built almost entirely inside Kiro IDE with spec-driven development for anything that has rules or numbers, and vibe coding for visual iteration.
- **8 specs** (`.kiro/specs/`), **11 steering files**, **9 hooks**, **2 custom agents**, **3 MCP servers** (2 enabled).
- **71 unit and property tests** and **6 browser tests** (Playwright + axe-core). fast-check property tests cover dread, plan, readiness, chart, live-storm parsing and AI advice.
- All builds and tests run in Docker, enforced by a global steering rule.

## 1. Kiro IDE, CLI, Web, Crew
- **IDE**: main tool for specs, steering, hooks and agents.
- **CLI**: TODO. Plan: run `make e2e` and the storm data rebuild from the CLI and compare to the IDE.
- **Web / Crew**: not used. (Crew is optional; skipped to protect the schedule.)

## 2. Custom agents
Two agents in `.kiro/agents/`:
- `safety-reviewer`: checks every planning number has a source, nothing sounds like an official alert, no medical advice, translations match. Uses the fetch MCP server to re-read Ready.gov.
- `accessibility-reviewer`: checks flash limits, Calm mode, contrast, native semantics.
Status: **TODO** run both on the final code and record what they found.

## 3. Agent hooks (`.kiro/hooks/`)
| Hook | Trigger | What it automates |
|---|---|---|
| i18n-sync | edit `en.ts` | keeps es, fr, nl keys and placeholders identical, runs the i18n test |
| guidance-sources | edit `guidance.ts` | checks every number has a source or is `illustrative`, re-reads the source page |
| plan-integration | edit `plan.ts` | makes sure every new id has four translations, a property test and a spec update |
| ui-accessibility | edit UI or CSS | Calm mode, flash limit, native elements, touch targets, then lint |
| theme-contrast | edit `themes.ts` | re-runs the 4.5:1 contrast test |
| storm-data | edit `build_storms.py` | rebuilds real NOAA tracks in Docker, re-runs replay tests |
| spec-progress-log | edit any `tasks.md` | appends a line to the log below |
| secret-guard | edit server, config or source | checks no API key reaches the repo or bundle |
| full-check | on demand | lint, test, build, e2e, with a report |
Observed effect so far: **TODO** (record real catches here).

## 4. Spec-driven development vs vibe coding
- Specs: `plan-generator`, `dread-engine`, `storm-replay`, `haunting-ui`, `offline-pwa`, `ai-advice`, `household-questionnaire`, `engagement-features` (see `.kiro/specs/`). Each has requirements in EARS form, a design with real interfaces and a list of **correctness properties**, and a task list that ties each property test to the requirements it validates.
- Writing the properties first made the tests obvious: "water >= people x 1 gallon x days" became a test before the plan code existed.
- Vibe coding was used for CSS, effects and copy, where speed matters more than rules.
- Concrete comparison: **TODO** (add one example where the spec prevented a mistake and one where vibe coding was faster).

## 5. Steering (`.kiro/steering/`)
Always on: `product`, `tech`, `structure`, `safety`. Loaded when matching files are open: `accessibility` and `haunting-ui-design` (UI files), `testing` (tests), `i18n` (dictionaries). Manual: `spec-workflow`, `kiroween-submission`, `writing-voice`.
The most useful file is expected to be `safety.md` because it turns "do not mislead people in danger" into checks (sources, illustrative flags, no forecasting). Also a global rule `~/.kiro/steering/docker-only.md` makes Kiro run everything in Docker. **TODO** confirm which one changed Kiro's output most.

## 6. MCP (`.kiro/settings/mcp.json`)
All servers run as Docker containers, never on the host.
- `context7`: current docs for React, d3-geo, vite-plugin-pwa, Workbox, Playwright.
- `fetch`: reads NOAA, Ready.gov and the Meta API docs so numbers and URLs are checked, not remembered.
- `playwright`: configured but disabled; the e2e suite runs in its own container instead.
Status: **TODO** record the specific lookups that changed the code.

## 7. Property-based testing
fast-check properties across four files (plus example and unit tests): see `tests/property/` and each spec's "Correctness Properties".
- Dread: range, monotonic in distance, monotonic in wind, stage order, category order, flash limit.
- Plan: determinism, water floor, sane numbers, no duplicates, monotonic with people, medicine rule, conditional items, evacuation rule, timeline order, always-present notes, absurd input.
Bugs found by PBT so far: **none yet** (all passed first run). Honest note: the unit tests on real HURDAT2 data and the TypeScript build caught problems the properties did not, see the log.

## 8. Kiro powers
No powers are installed in this Kiro setup at the time of writing (`~/.kiro/powers` is empty). **TODO** check the Powers panel; use any relevant power or state that none were.

## 9. Experiments and things that did not work
- First plan: an audio-only horror engine and an SMS kit. Research on 463 Devpost Kiroween projects showed both areas were already taken, so they were dropped.
- `jsx-a11y/prefer-tag-over-role` rejected the first draft's ARIA roles (`radiogroup`, `status`, `meter`, `group`). Replaced with `fieldset`, radio inputs, `output` and `meter`.
- A constructor parameter property in `FlashLimiter` would have broken the build under `erasableSyntaxOnly`; Vitest does not type-check, so only `tsc` or reading the tsconfig finds it.
- A file edit was first attempted with a host Python one-liner, which the Docker-only rule forbids; it was abandoned and redone with the editor tool.

## Running log
- 2026-11-30: Studied the 2025 winner Kiro InteractionKit's `.kiro` folder (2 specs, 3 hooks, 5 steering files, 1 MCP) and matched its depth: our `.kiro` has 7 specs, 11 steering files, 9 hooks, 2 agents, 3 MCP servers.
- 2026-11-30: Created global steering `docker-only.md`; Kiro moved the toolchain into Docker and removed host `node_modules`.
- 2026-11-30: Built `build_storms.py`; real NOAA HURDAT2 data for 5 storms (Ivan, Irma, Maria, Dorian, Beryl).
- 2026-11-30: Core logic done with 37 tests, then 42 with contrast tests. All pass in Docker.
- 2026-11-30: Lint with `jsx-a11y` flagged 6 ARIA-role uses; replaced with native elements.
- 2026-11-30: Wrote the 7 specs with requirements, design and tasks; tasks reflect real state (ai-advice not started; e2e not yet verified).
- 2026-11-30: First browser run (Playwright in Docker, Pixel 7): the flow passed up to the offline step. The failing assertion was wrong, not the app: a reload opens the start screen, so the test now taps "Your plan" and checks the saved ticks were restored.
- 2026-11-30: Screenshots at every stage found three real UI bugs that no unit test could: (1) the whisper text overlapped the "due now" card, so it moved into its own row; (2) the storm symbol looked like a broken "8", so it became a two-arm spiral that grows with category; (3) the packing grid, the actual game, sat below the fold on a phone, so the header, map and hint were compacted.
- 2026-11-30: A later screenshot showed a white card with light text on the survived screen. Cause: the card background changed instantly while text colour faded over 1.2 s. Fixed by transitioning card, button and select colours together; the e2e screenshot now waits for the transition to finish.
- 2026-11-30: Read Meta's real docs with the fetch tool before building the AI advice. The plan had assumed a Llama model, chat completions and `META_*` variables. The docs say: model `muse-spark-1.3`, Responses API at `https://api.meta.ai/v1`, variable `MODEL_API_KEY`, `reasoning.effort` cannot be `none`, and `max_output_tokens` includes reasoning tokens. Code and specs were corrected before any code was written.
- 2026-11-30: AI advice built with 19 new tests (strict schema, output filter, caps, fallback, key isolation). Off by default (`VITE_ADVICE_ENABLED`), no live key was available, so it has not been run against the real API. Marked TODO in the spec.
- 2026-11-30: Added the engagement-features spec and built it: readiness ring, family emergency card, dread curve with pack marks, heartbeat with vibration, live storm watch (server proxy), native share, install button, large text, fade-in transitions (motion), confetti (canvas-confetti, loaded on demand), storm cards. 10 new property tests.
- 2026-11-30: Checked the live NHC feed with curl before writing code: it returns JSON but no CORS header, so a browser cannot read it. Added a 5-minute caching proxy and a defensive parser; property-tested on arbitrary JSON.
- 2026-11-30: Added axe-core audits to the browser tests. First run found two real bugs: (1) at landfall the blackout covered the header, so the language picker, brand and Calm toggle were at 1.4:1 contrast; (2) large text caused 39 px of horizontal scroll. Both fixed. All screens now pass WCAG 2.2 AA (serious and critical rules) in both modes and in four languages.
- 2026-11-30: The Calm-mode test failed with the replay stuck at Calm. A failure screenshot showed the Play button was never pressed. A debug test proved the click worked after a 1 s wait: the exit animation (`AnimatePresence mode="wait"`) plus the late-loading map moved the button under the tap. Fixed by removing the exit phase, matching the placeholder size to the map and preloading the map during the questionnaire. This was a real UX bug that a fast-tapping user would have hit.
- 2026-11-30: An axe failure turned out to be the test, not the palette: colours were measured mid-fade while the storm moved away. The landfall audit now pauses first.
- 2026-11-30: Renamed the project from The Storm Knocks to Duppy Storm (a duppy is a ghost in Caribbean folklore). One brand name in all four languages.
- 2026-11-30: Added CI (lint, tests, build, Playwright + axe in containers) and a GitHub Pages deploy with a BASE_PATH sub-path build. Checked 39 URLs (page, assets, every precached file) return 200 under /duppy-storm/. Wrote demo script, Devpost text, blog draft and social post guide.
- 2026-11-30: Added the painted art pack (40 PNGs, 25 MB) through `make images` (sharp in a throwaway container): 45 WebP/PNG/JPG files, 2.3 MB. Village scene cross-fades calm to haunted with dread, mascot changes per stage, every kit item has an icon (unit test checks one exists for every id), painted share card, PNG app icons and Open Graph image. axe caught a label-content mismatch from a first fix attempt; reverted to the visible text as the name.
- 2026-11-30: Desktop layout (1024 px+): full-width header band, two-column start, map beside the packing grid on the replay, two-column plan and results. New desktop e2e test checks positions (map over 600 px wide, packing beside it and above the fold, kit groups side by side, no sideways scroll). Fixed the location label showing only a pin.
- 2026-11-30: Desktop now uses the full width (up to 1600 px) and every screen fits the window with no page scroll; long panels scroll inside themselves. Plan is three columns. The header brand is a Home button. Added 5 kit items from the Ready.gov list (hygiene, spare glasses, plates and utensils, fire extinguisher, paper and pencil) in four languages, with Lucide icons where no painted icon exists. Added game logic (decision cards per timeline hour, storm score) with 6 property tests; not yet wired into the replay. Desktop e2e now runs at 1440x900 and 1280x720 and fails on any page scroll or off-screen pack item.
- 2026-11-30: User feedback: nine question screens felt slow and in the way. Replaced with one screen (five counters, three toggles, four home types) plus 'Skip: typical family'. Fits one desktop screen; compact rows on phones. All e2e and axe tests updated and passing.
- 2026-11-30: Added the animated intro: haunted village with slow zoom, drifting fog, rain, rate-limited lightning, the duppy flickering in, the story told line by line, and 'Enter if you dare' which plays wind, thunder and three synthesised knocks (Web Audio, no files). Plays once per session; ?intro=0 skips it. Calm mode shows the full story at once with no flashes or sound (e2e checks the flash layer stays at 0 for 4 s). Screen readers get the whole story as text. 3 new e2e tests including axe and desktop fit.
- 2026-11-30: Landing fixes from user testing: place name for 'Use my location' via OpenStreetMap Nominatim (one request per tap, cached with the coordinates, credited, falls back to coordinates offline; parser property-tested); the intro opens on every page load and shows the whole story at once; entering plays about 8 seconds of rain, wind, thunder and two sets of knocks that carry into the start screen; Begin moved into the choices card so both columns line up; how-it-works text updated for the one-screen household form; footer disclaimer removed from screens at the user's request (it stays in the printed plan notes).
- 2026-11-30: Replaced the two weaker mini-games after research on serious games and packing puzzles. Duppy's Bag: a packing puzzle (items are shapes, the bag is a small grid, tap to place, rotate, tap to remove; the bag is always too small, so choices matter). Flood Run: lead the family to the shelter while the sea floods the village; flood times are precomputed with a Dijkstra flood-fill where low ground floods first; every map is checked winnable before it is shown. 8 property tests: no overlaps or spills, score never above 100 (fractional-knapsack area bound), every flood map winnable, water only rises, shelter never floods, same seed same village. A first e2e run failed because the test tapped a space covered by an item; the test was wrong, not the game.
- 2026-11-30: Added small synthesised tap sounds (drip, creak, knock for buttons; a whoosh for main actions; a faint bell for toggles). Off in gentle mode; e2e checks the count stays flat in gentle mode.

- **Nov 30:** Replaced the blocking decision dialog in The Long Night with an inline choice card; the storm keeps moving while you choose. Restored game sounds in all three games (sound starts on Play to satisfy browser autoplay rules). Gentle mode lowers volume instead of muting. Dev server switched to polling because file events don't cross the macOS bind mount. Full suite: lint, 101 unit/property tests, 17 e2e passing.

- **Nov 30 (later):** New spec `long-night-depth` from player feedback: hints only in Gentle mode, trade-off decoys (laptop, frozen food, candles, charcoal grill) with reasons, live meters (Power, Water & food, Shelter, Morale), a shelter-or-evacuate call at 24 h that halves the bag, Category 4+ screen shake, random households, a storm ladder that unlocks by peak wind, and broadcast-chime and zipper sounds. 13 new property tests and 4 new e2e tests; 114 unit/property and 21 e2e passing.

- **Nov 30 (realism pass):** Flood Run is now drawn as a top-down village in SVG (joined streets, tin roofs, palms, waves) with real water depth in cm next to the player and a "rising soon" warning. Duppy's Bag has real carry weight (1 L water = 1 kg; 15/12/9 kg limits) and a backpack look. New decoys use colour emoji instead of line icons. 5 new property tests (depth only rises, weight limit holds) and 1 e2e; 119 unit/property and 22 e2e passing.

- **Nov 30 (Flood Run rework):** Bigger maps (9/11/13), downed power lines and fallen trees that block streets, supplies to grab (+8 each), tap-to-walk with BFS pathfinding that stops before water, glowing next-step squares, a status card (steps, supplies, neighbour, time until water reaches you) and a map key. Water is slower with a head start (8/6/4 ticks). Long Night storm moves faster (40/32/24 s). 4 new property tests, 2 desktop-fit e2e tests; 123 unit/property and 24 e2e passing.

- **Nov 30 (logic gaps):** Played and probed all three games. Fixed: choice cards the replay started past (Beryl starts 42 h out) were counted as missed though never shown; pressing "See what happens" at once scored 60; packing was still allowed after the storm passed; on Hard the bag could not hold all must-haves (10.9 kg vs 9 kg; 7 must-haves vs 6 slots; baby households needed 14 cells in a 12-cell bag); evacuating cut the bag below the must-haves and could drop them before decoys; Flood Run had no walking pace, so fast tapping outran any water; the bag score ignored the weight limit. 5 property tests and 1 e2e added.
