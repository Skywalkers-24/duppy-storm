# Devpost submission kit

Deadline: **Fri Dec 4, 2026, 2:00 PM Pacific**. No extensions. Aim to submit by the morning of Dec 4.

## Form fields
- **Project name**: Duppy Storm
- **Tagline** (under 200 characters): A hurricane-preparedness horror game for the Caribbean. A real storm closes in, the app haunts you, and you leave with a real offline plan.
- **Category**: Costume Contest
- **Bonus prizes**: Bonus Blog, Social Blitz, Best Demo (automatic). Ghost of Kiroween Past only if you registered for Kiroween 2025.
- **GitHub**: https://github.com/Skywalkers-24/duppy-storm (must be **public**, MIT license shown in About)
- **App URL**: https://skywalkers-24.github.io/duppy-storm/ (after the repo is public and Pages has deployed)
- **Video**: YouTube link (public)
- **Kiro write-up**: paste `docs/KIRO_WRITEUP.md` after finishing its TODO lines
- **Built with**: kiro, typescript, react, vite, d3-geo, topojson, web-audio-api, vite-plugin-pwa, workbox, vitest, fast-check, playwright, axe-core, motion, docker, python, noaa-hurdat2

## Text description (paste and edit)

### Inspiration
Every hurricane season, people across the Caribbean promise themselves they will prepare. Most of us buy water the day before the storm, when shelves are empty. Checklists are easy to ignore. Fear is not. In Caribbean folklore a duppy is a ghost, so we made the hurricane the ghost.

### What it does
- You pick your town and one of five real hurricanes (Ivan, Irma, Maria, Dorian, Beryl). The track comes from NOAA's HURDAT2 best-track data and is moved so it hits your town: "What if Maria hit here?"
- You answer nine quick questions about your household.
- The storm approaches on an offline map. A dread meter drives five stages. The interface goes from sunny to near-black: rain, wind, lightning, cracks, a heartbeat, and whispers naming the critical items you have not packed. At landfall the screen blacks out except for a flashlight under your finger.
- You see what you missed, a dread curve of the night, and a share card.
- Then you get a real plan: kit quantities sized to your household, a 72-hour timeline, shelter and evacuation steps, documents, a readiness score and a family emergency card. It prints, works offline and is in English, Spanish, French and Dutch.

### How the spooky design serves the function
Every effect has a job. The glow and whispers point at missing critical items. The "due now" card shows the plan step for the current hour. The blackout teaches why flashlights and charged power banks matter. Calm mode removes flashes, shaking and loud sound for anyone who needs it. Lightning is capped at 3 flashes per second (WCAG 2.3.1).

### How we built it
React, Vite and TypeScript, with d3-geo and Natural Earth for an offline map, and Web Audio for all sound (no audio files). A Python script builds the storm tracks from NOAA. It is an installable PWA. All builds and tests run in Docker.

### Challenges
- Real storms rarely pass over a chosen town, so we shift the whole track to anchor its strongest Caribbean point on the user, and label it a "what if", never a forecast.
- Making a horror UI accessible: axe-core audits found the blackout hid the header at 1.4:1 contrast, and large text caused sideways scrolling. Both are fixed, and every screen now passes WCAG 2.2 AA checks in four languages.
- A browser test found that a tap on Play could be lost while the map loaded. We fixed it by reserving the map's space and preloading it during the questions.

### Accomplishments
- 71 unit and property tests and 6 browser tests, all passing.
- Real public data, sourced guidance, no tracking, works with no signal.

### What we learned
Writing correctness properties first (for example, "every person always gets at least one gallon of water a day") made the tests obvious and caught edge cases before the UI existed.

### What's next
Native-speaker review of the translations, more storms, local shelter lists from national disaster offices, and a version for schools.

### Disclaimer
Duppy Storm is a planning aid and a game, not an official warning. Always follow your national weather service and civil protection authorities.

## Pre-submit checklist
- [ ] Repo is public; About shows MIT; `.kiro/` is at the root and not ignored
- [ ] Pages site opens on a phone and in a private window; works offline after first load
- [ ] `make check && make e2e` pass; CI is green
- [ ] Video under 3:00, public, shows a phone
- [ ] `docs/KIRO_WRITEUP.md` has no TODO left (or honest "not used")
- [ ] Blog published (says it is for Kiroween 2026), social post starts with `#KiroweenHackathon26`
- [ ] Everything in English
