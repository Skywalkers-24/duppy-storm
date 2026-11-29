# Implementation Plan: Haunting UI

- [x] 1. Create stage themes and the contrast helper
  - `src/ui/themes.ts` with five palettes, `applyTheme`, `contrast`
  - _Requirements: 1.1, 1.4, 7.1_
- [x] 1.1 Write the contrast test
  - **Property 1: Contrast** for all five stages
  - **Validates: Requirements 1.4**

- [x] 2. Build the app shell
  - Context provider with persistence, header with language and Calm switch, footer disclaimer, skip link
  - Apply theme and `data-calm` and `lang` to `<html>`
  - _Requirements: 1.1, 1.2, 1.3, 5.1, 5.2, 6.5_

- [x] 3. Build the effects
  - `RainCanvas`, `Lightning` (FlashLimiter, 140 ms), `Flashlight`, `Cracks`
  - _Requirements: 3.1, 3.4, 3.5, 4.1, 4.2, 4.3, 5.3, 5.4_
- [x] 4. Build the synthesised sound
  - `Synth` with wind (band-passed noise), drone (48 Hz sine), thunder (low-passed noise envelope); off until the user turns it on
  - _Requirements: 3.2, 3.3, 5.3_
- [x] 5. Build whispers, pulsing items and the "due now" card
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
- [x] 6. Write the global CSS
  - Variables, calm-mode overrides, reduced-motion rule, print styles, focus ring, 44 px targets
  - _Requirements: 5.5, 6.3, 6.5_
- [x] 7. Replace ARIA roles with native elements
  - fieldset/legend, radio inputs, output, meter, progress; oxlint `jsx-a11y` rules now pass with 0 errors
  - _Requirements: 6.1, 6.2_
  - Note: the first draft used `role="radiogroup"`, `role="status"` and `role="meter"`; the `jsx-a11y/prefer-tag-over-role` rule flagged all of them. Recorded in the write-up as an example of lint teaching better markup.
- [x] 7.1 Write the Calm-mode end-to-end test
  - **Property 3: Calm is quiet** (blackout opacity at most 0.5, `data-calm="true"`)
  - **Validates: Requirements 5.3**
- [ ] 8. Whisper subset property
  - Extract `whisperCandidates(plan, packed)` into `src/core/` and test **Property 5: Whisper subset**
  - **Validates: Requirements 2.1, 2.2**
- [x] 9. Visual review
  - Screenshot every stage on Pixel 7 and desktop; run the `accessibility-reviewer` agent
  - Check 320 px width and 200% zoom by hand
  - _Requirements: 6.3, 6.5_
- [ ] 10. Checkpoint: `make check` and `make e2e` pass
