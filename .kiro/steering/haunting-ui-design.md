---
inclusion: fileMatch
fileMatchPattern: "src/ui/**/*"
---
# Haunting UI design system

The Costume Contest scores a *polished, unforgettable* interface where spooky design **enhances function**. Use this system. Do not add one-off effects.

## The five dread stages
Dread (0 to 100) is computed from distance and wind (`src/core/dread.ts`). `stageFor(dread)` gives one stage. Each stage has a palette (`src/ui/themes.ts`), effects, sound and one behaviour.

| Stage | Dread | Palette | Effects | Sound | Function the effect serves |
|---|---|---|---|---|---|
| calm | 0-19 | warm sand, teal | none | off | Establishes the safe baseline the player will lose |
| uneasy | 20-39 | storm grey | light rain | faint wind | First hint to start preparing |
| dread | 40-59 | dark slate, mint | heavier rain, wind rising | wind | The "next step due" card appears |
| terror | 60-84 | near black, sick green | lightning, shake, cracks, whispers | wind, drone, thunder | Unpacked critical items glow and whisper their name |
| landfall | 85-100 | black, coral | blackout with pointer flashlight | roar | Only what the player can still reach is visible |

## Rules
1. **Effects serve the task.** Missing critical items pulse and whisper ("You forgot the water..."). Packed items stay calm. If an effect does not help the player notice, remember or act, cut it.
2. **Palette comes from `themes.ts` only.** Components read CSS variables (`--bg --fg --card --muted --accent --on-accent`). No hard-coded colours in components, except map water/land, the Duppy Defense yard (a painted scene with five themes) and the share card.
3. **Type.** `Nunito` for reading, `Special Elite` (typewriter) for titles, numbers and whispers. Nothing smaller than 14 px.
4. **Motion.** CSS keyframes and canvas only. 60 fps target on a mid-range phone: keep the rain under 600 drops, and do not recompute map paths per frame (only the storm marker moves).
5. **Sound.** Synthesised with Web Audio. Wind is band-passed noise, thunder is low-passed noise with an envelope, drone is a 48 Hz sine. No samples.
6. **First 10 seconds** of the demo must show the contrast between the calm screen and a haunted one. Keep the first replay under 90 seconds.
7. **Survival screen** is a relief: sunrise palette, not a punishment. A failed run shows "The storm found the gaps" and a list, never a score of shame.
8. **Share card** (canvas PNG) is readable at thumbnail size: title, score, storm name, tagline.

## Layout
Mobile first, single column, max width 760 px. Cards are rounded (16 px). Buttons are chunky (48 px minimum). The map is the hero; the HUD sits above it; the packing grid below.

## Adding a new effect
1. Say which stage it belongs to and what function it serves (add a row to the table).
2. Make it respect Calm mode.
3. Make sure it cannot exceed 3 flashes per second.
4. Update the `haunting-ui` spec and add an end-to-end screenshot step.
