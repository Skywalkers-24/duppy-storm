# Design

- Pure logic in `src/core/night.ts`: `meters`, `shelterAdvice`, `slotsAfter`, `ladder`, `unlockedIds`, `randomHousehold`. No React, no randomness except an injected `rng`.
- `scoreRecord` gains an optional `shelterRight`; old records score exactly as before.
- The shelter answer is derived during render (`shelterPick ?? auto stay after 12 h`), so there is no state set inside an effect.
- `RUNGS` lives in `src/data/storms.ts`; the app context exposes `openStorms` and falls back to the first rung if a saved storm is locked.
- Decoys without painted art use Lucide icons through `DecoyIcon`.
- Sounds are synthesised in `ui-sound.ts`: `chime` uses the 853 Hz + 960 Hz broadcast pair, kept short and quiet.
