---
inclusion: always
---
# Safety and trust rules

This app talks about hurricanes. A wrong sentence can mislead someone in danger. Treat every user-facing safety statement as a claim that needs a source.

## Hard rules
1. **Not an official warning.** The disclaimer is visible on every screen (`Footer`) and is the first plan note. Never remove it. Never write copy that sounds like an alert ("Evacuate now!").
2. **No forecasting.** The replay uses past storms moved to the user's location ("what if"). Say so. Never imply it predicts a real storm for the user.
3. **Every number has a source.** Planning numbers live only in `src/core/guidance.ts` as `{ value, source, illustrative? }`. If a figure is our own assumption, set `illustrative: true` and say so in the source text. Tests enforce this.
4. **Source list** (paraphrase, never copy long text): Ready.gov (https://www.ready.gov/kit), the US National Hurricane Center (https://www.nhc.noaa.gov), CDEMA for Caribbean material. Check the page text before relying on it.
5. **No medical advice.** The plan says to keep medicine and a cold-chain option. It never tells anyone what to take or how much.
6. **No invented data.** Storm tracks come from NOAA HURDAT2 only. If a track cannot be built, label any replacement "illustrative" in the UI and README. Never present made-up coordinates as real.
7. **Privacy.** No accounts, no analytics, no tracking. Location stays on the device and is used only to place the replay. No personal data goes to any AI provider.
8. **Do not shame.** Missing items are shown as "still missing", not as a failure of the person.

## Wording checklist for any new text
- Is it a fact? Where is the source?
- Could it be read as an official instruction? Rephrase as a planning step.
- Does it work translated into Spanish, French and Dutch?
- Does it say "follow your local authorities" where a decision is needed?

## Review
Run the `safety-reviewer` agent (`.kiro/agents/safety-reviewer.json`) after changing `guidance.ts`, `plan.ts` or any `i18n` file.
