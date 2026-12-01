---
inclusion: always
---
# Safety and trust rules

This app talks about hurricanes. A wrong sentence can mislead someone in danger. Treat every user-facing safety statement as a claim that needs a source.

## Hard rules
1. **Not an official warning.** The disclaimer (`Disclaimer` in `Header.tsx`) is shown on the start screen under the "what if" line, and `not_official` is the **first** plan note (a property test checks it). The owner removed the old footer from every screen, so these two places are the minimum: never remove them. Never write copy that sounds like an alert ("Evacuate now!").
2. **No forecasting.** The replay uses past storms moved to the user's location ("what if"). The Long Night HUD always shows `replay.notForecast`. Never imply it predicts a real storm for the user. Game verdicts about staying or leaving always end by deferring to officials (`shelter.shouldGo`, `shelter.shouldStay`).
3. **Every number has a source.** Planning numbers live only in `src/core/guidance.ts` as `{ value, source, illustrative? }`. If a figure is our own assumption, set `illustrative: true` and say so in the source text. Tests enforce this.
4. **Source list** (paraphrase, never copy long text): Ready.gov (https://www.ready.gov/kit), the US National Hurricane Center (https://www.nhc.noaa.gov), CDEMA for Caribbean material. Check the page text before relying on it.
5. **No medical advice.** The plan says to keep medicine and a cold-chain option. It never tells anyone what to take or how much.
6. **No invented data.** Storm tracks come from NOAA HURDAT2 only. If a track cannot be built, label any replacement "illustrative" in the UI and README. Never present made-up coordinates as real.
7. **Privacy.** No accounts, no analytics, no tracking. Location is used on the device to place the replay. The one exception: "Use my location" sends the position, rounded to 2 decimals (about 1 km), once to OpenStreetMap Nominatim to get a town name, and the screen credits OpenStreetMap. No personal data goes to any AI provider.
8. **Do not shame.** Missing items are shown as "still missing", not as a failure of the person.
9. **Game numbers are not guidance.** Bag sizes, carry limits, item weights, job hours and closing hours in `core/bag.ts`, `core/night.ts` and `core/house.ts` are game mechanics. Never present them as official figures.

## Wording checklist for any new text
- Is it a fact? Where is the source?
- Could it be read as an official instruction? Rephrase as a planning step.
- Does it work translated into Spanish, French and Dutch?
- Does it say "follow your local authorities" where a decision is needed?

## Review
Run the `safety-reviewer` agent (`.kiro/agents/safety-reviewer.json`) after changing `guidance.ts`, `plan.ts` or any `i18n` file.
