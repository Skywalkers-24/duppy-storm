# How Kiro was used: Duppy Storm (Kiroween 2026, Costume Contest)

This file is the Devpost "how Kiro was used" write-up. It only claims what happened; the running log at the end is the evidence.

## Summary

- Built inside **Kiro IDE**: spec-driven development for anything with rules or numbers, vibe coding for visual iteration.
- **10 specs** (`.kiro/specs/`), **11 steering files**, **11 hooks** (4 command hooks, 7 agent hooks, v1 JSON format), **3 custom agents** (safety, accessibility, code review), **2 skills** (`full-check`, `submission-check`), **3 MCP servers** (2 enabled), all running in Docker.
- **134 unit and property tests** (Vitest + fast-check, 19 files) and **26 browser tests** (Playwright + axe-core).
- A global steering rule makes Kiro run every install, build and test in Docker. The host has no Node or Python toolchain for the project.

## 1. Kiro IDE, CLI, Web, Crew

- **IDE**: the main tool for specs, steering, hooks, agents and all code. Sub-agents ran the three review agents in parallel on the whole codebase (section 2).
- **CLI**: not used. `kiro-cli` is not installed on this machine. The hooks and agents now use the current formats (hook files `v1`, agent `tools`/`permissions`), which the docs say work in both the IDE and CLI V3, so the same `.kiro/` folder should work there unchanged. That is untested.
- **Web / Crew**: not used. Crew is optional and was skipped to protect the schedule.

## 2. Custom agents (`.kiro/agents/`)

Three review-only agents. Each has `fs_write` denied in its `permissions`, so it can report but not edit.

| Agent | Checks | What it found on the final code (2026-11-30) |
|---|---|---|
| `safety-reviewer` | sources for every number (reads Ready.gov through the fetch MCP server), no alert-like copy, no medical advice, translations match | **FAIL, 1 blocker**: the disclaimer was defined but rendered nowhere after the footer was removed. Also: "frozen food spoils within a day" contradicts Ready.gov (a full freezer holds about 48 hours); the candle line cited Ready.gov for something its page does not say; two illustrative numbers credited Ready.gov for a quantity Ready.gov does not give; the shelter-or-evacuate verdict read like official advice; "Use my location" sent 11 m precision to OpenStreetMap; the AI dose filter missed "2 tablets"; three translations drifted. All fixed. |
| `accessibility-reviewer` | flash limit, Gentle mode, sound control, contrast, keyboard play, semantics | **FAIL, 4 blockers**: no way to stop sound in Duppy's Bag and Flood Run (WCAG 1.4.2); thunder still played in Gentle mode; the Flood Run map had no text alternative. Also: focus left on `<body>` after every screen change, hidden bag spaces in the tab order, a countdown announced every second, 40 px targets, sparks blinking in Gentle mode. All fixed except a few notes (emoji labels, counter button names). |
| `code-reviewer` | effect and timer leaks, stale state, unsafe storage, API abuse, CI, dead code | A background tab made the replay jump to the end and skip every card; the heartbeat fired on every dread change instead of once per beat; "Replay the storm" kept last run's bag; every game start wiped the plan's ticks; a corrupt `localStorage` value blanked the page; audio contexts were never closed; the Pages build job held a deploy token; `api/` was never type-checked; the rate limit trusted a spoofable header; 1.4 MB of unused images shipped in the offline cache. All fixed. |

Every fix has a test where a test is possible (see the log).

## 3. Agent hooks (`.kiro/hooks/*.json`)

| Hook | Trigger | Action | What it automates |
|---|---|---|---|
| secret-guard-commit | PreToolUse on `shell` | command | before `git add/commit/push`, runs `scripts/hooks/secret-guard.sh`; exit 2 blocks |
| secret-guard-save | PostFileSave on `api/`, `src/`, config, `.env*` | command | same scan after each save |
| core-tests | PostFileSave on `src/core/**`, unit and property tests | command | `make test`, so a property counterexample goes straight back to the agent |
| spec-task-check | PostTaskExec | command | `make check` after every spec task |
| i18n-sync | `en.ts` saved | agent | keeps es, fr, nl keys and placeholders identical |
| guidance-sources | `guidance.ts` saved | agent | every number has a source or is illustrative; re-reads the page |
| plan-integration | `plan.ts` saved | agent | every new id has four translations, an icon, a property and a spec update |
| ui-accessibility | UI or CSS saved | agent | Gentle mode, flash limit, sound switch, targets, text alternatives, then lint |
| theme-contrast | `themes.ts` saved | agent | re-runs the 4.5:1 contrast test |
| storm-data | `build_storms.py` saved | agent | rebuilds NOAA tracks in Docker, re-runs replay tests |
| spec-progress-log | any `tasks.md` saved | agent | appends a line to the log below |

What they did: the agent hooks were written first in the IDE 0.x `.kiro.hook` format. A docs check on 2026-11-30 (Kiro's introspect agent, against kiro.dev) showed that format is legacy, that file triggers now fire on agent edits only, and that the on-demand `userTriggered` hook has no v1 equivalent. They were rewritten as v1 JSON, the on-demand full check became the `full-check` skill, and four deterministic command hooks were added. The secret guard was tested by planting a fake `sk-...` key in `src/`: it blocked the commit with exit 2 and named the file. I have no record of the agent hooks catching a bug on their own, so I do not claim one.

## 4. Spec-driven development vs vibe coding

- Specs: `plan-generator`, `dread-engine`, `storm-replay`, `haunting-ui`, `offline-pwa`, `ai-advice`, `household-questionnaire`, `engagement-features`, `long-night-depth`, `duppy-defense`. Each has EARS requirements, a design with real interfaces and **correctness properties**, and tasks that tie each property test to the requirements it validates. Open tasks stay open: real-device checks, the live AI key and `make storms` in the final checkpoint are not done.
- **Where the spec prevented a mistake**: the `ai-advice` design step required reading the provider docs before writing code. The plan had assumed a Llama model, chat completions and `META_*` variables. The docs said `muse-spark-1.3`, the Responses API and `MODEL_API_KEY`, and that `max_output_tokens` includes reasoning tokens. The spec and code were right the first time.
- **Where vibe coding was faster**: the desktop layout, the painted village cross-fade and the Flood Run SVG village came from short visual loops (change, screenshot in the e2e container, look, change). Writing EARS criteria for "the palm trees look right" would have slowed that down.
- **What specs missed**: the game rules grew faster than the specs. Play-testing found that on Hard the bag could not hold every must-have, which no requirement had stated. The rule is now a property ("the bag always holds every must-have on every difficulty").

## 5. Steering (`.kiro/steering/`)

Always on: `product`, `tech`, `structure`, `safety`. Loaded with matching files: `accessibility` and `haunting-ui-design` (UI files), `testing` (tests), `i18n` (dictionaries). Manual: `spec-workflow`, `kiroween-submission`, `writing-voice`.

- The global rule `~/.kiro/steering/docker-only.md` changed Kiro's output the most visibly. Kiro moved the toolchain into Docker, removed the host `node_modules`, and has run every build and test in a container since.
- `safety.md` mattered most for the product. It turns "do not mislead people in danger" into checks, and the safety-reviewer agent applies it. Its rule 1 (the disclaimer must be visible) is what caught the missing disclaimer.
- Steering drifts from the code. On 2026-11-30 `structure.md` was missing nine core modules and four screens, and `accessibility.md` and `safety.md` described the removed footer. All three were brought back in line with the code.

## 6. MCP (`.kiro/settings/mcp.json`)

All servers run as Docker containers, never on the host.

- `fetch`: used to read Meta's API docs before building `ai-advice` (the correction in section 4). The safety-reviewer agent uses it to re-read Ready.gov.
- `context7`: configured for library docs (React, d3-geo, vite-plugin-pwa, Playwright). I have no recorded lookup that changed the code.
- `playwright`: configured but disabled. The e2e suite runs in its own container, which was simpler and repeatable.

## 7. Property-based testing

fast-check properties live in 11 files under `tests/property/`. They cover dread (range, monotonic in distance and wind, stage order, flash limit), the plan (deterministic, water floor, monotonic in people, medicine and evacuation rules, disclaimer first), the games (scores in range, the bag always fits the must-haves, no overlaps, weight limit, every flood map winnable, water only rises), saved-state recovery, whispers and the AI output filter.

Honest record: the only properties that failed on their first run were in Hold the House, an experiment that was later cut (see section 9 and the log). Each found a household nobody would have play-tested. The bugs in this project were found by browser screenshots, axe-core, play-testing and the review agents. The properties then lock each fix in for every input. For example, the code reviewer found that `{"profile": null}` in storage crashed the page, and a property now feeds arbitrary JSON to the loader.

## 8. Kiro powers

None used. No powers are installed in this Kiro setup (`~/.kiro/powers` does not exist).

## 9. Experiments and things that did not work

- First plan: an audio-only horror engine and an SMS kit. Research on 463 Devpost Kiroween projects showed both areas were already taken, so both were dropped.
- `jsx-a11y/prefer-tag-over-role` rejected the first draft's ARIA roles (`radiogroup`, `status`, `meter`, `group`). They were replaced with `fieldset`, radio inputs, `output` and `meter`.
- A constructor parameter property in `FlashLimiter` would have broken the build under `erasableSyntaxOnly`. Vitest does not type-check, so only `tsc` found it.
- A file edit was first attempted with a host Python one-liner, which the Docker-only rule forbids. It was abandoned and redone with the editor tool.
- `make check` hung when run from a background script: `docker compose run` waited for a TTY. The Makefile now passes `-T`.
- Agent hooks in the 0.x format (section 3) had to be migrated.
- **Hold the House** (Dec 1), a worker-placement task board for The Long Night, was built spec first with 11 passing properties and 26 passing browser tests, and was still unplayable: 18 text buttons, doors closing while you read, and progress bars instead of anything you could see happen. All tests passing did not mean it was fun. It was replaced the same day by Duppy Defense (one drag, an instant visible result), chosen after researching top mobile genres, Reigns, 60 Seconds, Plants vs. Zombies and UNDRR's Stop Disasters. Its pacing fix stayed.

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
- 2026-11-30: AI advice built with 19 new tests (strict schema, output filter, caps, fallback, key isolation). Off by default (`VITE_ADVICE_ENABLED`), no live key was available, so it has not been run against the real API. Left open in the spec.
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
- **Nov 30 (final review):** Ran the three review agents (safety, accessibility, code) as parallel Kiro sub-agents on the whole codebase. Safety found 1 blocker (no disclaimer rendered anywhere) and 9 should-fix items; accessibility found 4 blockers (no sound control in two games, thunder in Gentle mode, Flood Run map unreadable by screen readers) and 20 should-fix items; code review found 11 bugs (background tab skipped the whole replay, heartbeat re-fired on every dread change, stale bag on replay, plan ticks wiped, corrupt storage blanked the page, audio contexts never closed, and more). Fixed: header Sound switch on every screen, disclaimer on the start screen and "not a forecast" in the Long Night HUD, the disclaimer first in the plan notes, Flood Run square descriptions for screen readers, focus management, 44 px targets, corrected frozen-food and candle claims, shelter verdicts that defer to officials, OpenStreetMap lookups rounded to about 1 km, a stricter dose filter, validated saved state, CI deploy token only in the deploy job, `api/` type-checked. 4 new properties (saved state, whispers, square descriptions, spelled-out doses) and 2 new browser checks. 132 unit/property and 26 browser tests pass.
- **Nov 30 (Kiro config):** Checked every `.kiro` format against kiro.dev with Kiro's introspect agent. The hooks used the legacy IDE 0.x format, so they were rewritten as v1 JSON, with 4 new command hooks (secret guard before commits and after saves, tests after core edits, `make check` after spec tasks). The on-demand check became the `full-check` skill, and a `submission-check` skill was added. Agents moved from `allowedTools` to `tools` + `permissions` with writes denied, and the code reviewer was saved as a third agent. Steering and specs were brought back in line with the code (structure, sound, disclaimer placement, translation register).
- **Nov 30 (cleanup):** Removed 11 unused images (1.4 MB that every offline install downloaded) and dead exports. `make add` no longer writes `node_modules` onto the host, and the host copy it had left behind was deleted.
- **Dec 1 (Hold the House):** Replaced the Long Night packing grid with a worker-placement task board, spec first (`.kiro/specs/hold-the-house`: EARS requirements, a design with 9 correctness properties, tasks). Pure engine `src/core/house.ts`: household members are workers with speeds, jobs cost hours, shops close at 24 h, outdoor work at 12 h, water at 10 h, power at 6 h, and shop queues grow after 36 h. The clock is exact (a finished time is computed, not stepped), so a background tab cannot change the outcome. The "Easy is always winnable" property failed on its first run with a child and a baby and no adults, then again with a grandparent, a child and a baby; both are fixed and kept as plain tests. Difficulty was tuned with a bot that plays must-haves first: on Normal it just finishes everything if it never touches a trap, on Duppy it cannot. A new `pace()` makes every storm spend 75% of the run before landfall (Ivan used to spend most of the run after the storm). Ready.gov's hurricane and power-outage pages were re-read for the job list and traps. The left panel (map, HUD, meters, radio and choice cards) is unchanged. 143 unit/property and 26 browser tests pass.
- **Dec 1 (new games):** Player feedback: Hold the House was unplayable. Researched game genres on the web (top mobile puzzle genres, Reigns, 60 Seconds, Unpacking, Suika, Plants vs. Zombies, Mini Metro, UNDRR's Stop Disasters) and mixed proven mechanics with the app's own objects. The Long Night's right panel is now **Duppy Defense** (Plants vs. Zombies lanes, where each storm problem is a ghost and exactly one kit item answers it; ghosts that get in show the old surprise-event card). The second game, Duppy's Bag, became **Grab & Go** (60 Seconds-style grabbing of fading items). Pure engines `core/defense.ts` and `core/grab.ts` with 13 properties, including "every must-have gets a ghost" and "on Easy a slow defender stops every ghost". The browser run caught a real CSS bug: the new `.ghost` class also matched every `btn ghost` button, which broke the header and hid "See what happens". Removed `core/bag.ts`, `core/house.ts` and the surprise-event picker. 134 unit/property and 26 browser tests pass.
