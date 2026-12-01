# Devpost submission kit

Deadline: **Fri Dec 4, 2026, 2:00 PM Pacific**. No extensions. Aim to submit by the morning of Dec 4. Run the `submission-check` skill first.

## Form fields

- **Project name**: Duppy Storm
- **Tagline** (under 200 characters): A hurricane-preparedness horror game for the Caribbean. A real storm closes in, the app haunts you, and you leave with a real offline plan.
- **Category**: Costume Contest
- **Bonus prizes**: Bonus Blog, Social Blitz, Best Demo (automatic). Ghost of Kiroween Past only if you registered for Kiroween 2025.
- **GitHub**: https://github.com/Skywalkers-24/duppy-storm (must be **public**, MIT license shown in About)
- **App URL**: https://skywalkers-24.github.io/duppy-storm/ (after the repo is public and Pages has deployed)
- **Video**: YouTube link (public)
- **Kiro write-up**: paste `docs/KIRO_WRITEUP.md`
- **Built with**: kiro, typescript, react, vite, d3-geo, topojson, web-audio-api, vite-plugin-pwa, workbox, vitest, fast-check, playwright, axe-core, motion, docker, python, noaa-hurdat2

## Text description (paste and edit)

### Inspiration
Every hurricane season, people across the Caribbean promise themselves they will prepare. Most of us buy water the day before the storm, when the shelves are empty. Checklists are easy to ignore. Fear is not. In Caribbean folklore a duppy is a ghost, so we made the hurricane the ghost.

### What it does
- A haunted intro, then you pick your town and one of five real hurricanes (Ivan, Irma, Maria, Dorian, Beryl). The track comes from NOAA's HURDAT2 best-track data and is moved so it hits your town: "What if Maria hit here?" The screen says it is a past storm, not a forecast.
- Three games, each teaching one lesson:
  - **The Long Night**: the storm approaches on an offline map. Beside it, Duppy Defense: storm ghosts (darkness, dry taps, a cut hand) come down three lanes to your house, and you stop each with the one kit item that answers it. Answer timed choice cards where real steps hide among common myths, decide to shelter or evacuate before the roads close, and survive surprise events. A dread meter drives five stages: the interface goes from sunny to near-black with rain, wind, lightning, cracks, a heartbeat, and whispers naming the must-haves you have not packed. At landfall the screen goes dark except for a flashlight under your finger.
  - **Grab & Go**: the storm is minutes away and your belongings drift through the dark house, fading. Grab the must-haves into a bag that is always too small.
  - **Flood Run**: lead your family through a flooding village to the shelter. Low roads flood first. Never step into the water.
- You see what the storm found missing, a dread curve of the night, your score and badges, and a share card.
- Then you get a real plan sized to your household: kit quantities, a 72-hour timeline, shelter and evacuation steps, documents, a readiness score and a family emergency card. It prints, works offline, and comes in English, Spanish, French and Dutch.

### How the spooky design serves the function
Every effect has a job. The glow and the whispers point at missing must-haves. Packed items stay calm. The choice cards turn the plan's timeline into decisions under pressure. The blackout teaches why flashlights and a charged phone matter. Gentle mode removes flashes, shaking and loud sound for anyone who needs it, and a Sound switch on every screen stops all audio. Lightning is capped at 3 flashes per second (WCAG 2.3.1).

### How we built it
React, Vite and TypeScript, with d3-geo and Natural Earth for an offline map, and Web Audio for all sound (no audio files). A Python script builds the storm tracks from NOAA. It is an installable PWA. All builds and tests run in Docker. Kiro specs drove everything with rules or numbers, and fast-check properties lock the rules in for every input. Three custom Kiro review agents (safety, accessibility, code) audited the final code. They found 5 blockers, including a missing disclaimer and two games with no way to stop the sound, plus dozens of smaller issues. All the blockers are fixed.

### Challenges
- Real storms rarely pass over a chosen town, so we shift the whole track to anchor its strongest Caribbean point on the user, and we label it a "what if", never a forecast.
- Making a horror UI accessible. axe-core audits found that the blackout hid the header at 1.4:1 contrast and that large text caused sideways scrolling. The accessibility agent found that two games had no way to stop their sound and that the flood map meant nothing to a screen reader. Flood Run now describes the four squares around you in words.
- Game balance against real guidance: on the hardest level the bag could not hold every must-have. A property test now guarantees it always can.

### Accomplishments
- 133 unit and property tests and 26 browser tests, all passing, including axe audits on every screen in four languages.
- Real public data, sourced guidance, no tracking, and it works with no signal.

### What we learned
Writing correctness properties first (for example, "every person always gets at least one gallon of water a day") made the tests obvious. Review agents with narrow checklists found problems that tests did not, because nobody had written the test yet.

### What's next
Native-speaker review of the translations, more storms, local shelter lists from national disaster offices, and a version for schools.

### Disclaimer
Duppy Storm is a planning aid and a game, not an official warning. Always follow your national weather service and civil protection authorities.

## Pre-submit checklist

- [ ] Repo is public; About shows MIT; `.kiro/` is at the root and not ignored
- [ ] Pages site opens on a phone and in a private window; works offline after first load
- [ ] `submission-check` skill passes; CI is green
- [ ] Video under 3:00, public, shows a phone
- [ ] README video link filled in
- [ ] Blog published (says it is for Kiroween 2026), social post starts with `#KiroweenHackathon26`
- [ ] Everything in English
