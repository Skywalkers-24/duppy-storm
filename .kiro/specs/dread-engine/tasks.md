# Implementation Plan: Dread Engine

- [x] 1. Implement dread, stages and categories
  - Create `src/core/dread.ts` with `DREAD_RADIUS_KM`, `STAGES`, `dreadFor`, `stageFor`, `categoryFor`
  - Replace non-finite inputs before computing
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.4, 3.1, 5.1_
- [x] 1.1 Write property test for range and bad input
  - **Property 1: Range**
  - **Validates: Requirements 1.1, 2.4**
- [x] 1.2 Write property tests for monotonic behaviour
  - **Property 2: Distance monotonic**
  - **Property 3: Wind monotonic**
  - **Validates: Requirements 1.3, 1.4**
- [x] 1.3 Write example tests for the extremes
  - **Property 4: Far is zero, near is landfall**
  - **Validates: Requirements 1.2, 1.5**
- [x] 1.4 Write property test for stage order
  - **Property 5: Stage order**
  - **Validates: Requirements 2.1, 2.2, 2.3**
- [x] 1.5 Write property test for categories
  - **Property 6: Category monotonic**
  - **Validates: Requirements 3.1, 3.2**

- [x] 2. Implement the flash limiter
  - Create `src/core/flash.ts` (no parameter properties: `erasableSyntaxOnly`)
  - _Requirements: 4.1, 4.2_
- [x] 2.1 Write property test for the flash limit
  - **Property 7: Flash limit**
  - **Validates: Requirements 4.1, 4.2**
  - Note: the first version of `FlashLimiter` used a constructor parameter property. `erasableSyntaxOnly` in `tsconfig.app.json` forbids that, and Vitest does not type-check, so the tests passed anyway. It was fixed before the first production build by reading the tsconfig. Lesson for the write-up: tests alone do not replace `tsc -b`.

- [x] 3. Connect the engine to the interface
  - Replay samples the storm each frame and feeds RainCanvas, Cracks, Lightning, Flashlight, Synth, theme and the dread bar
  - Lightning is not scheduled in Calm mode
  - _Requirements: 4.3_
- [x] 4. End-to-end verification
  - Playwright reads the stage word through the replay; screenshot each stage; Calm mode keeps the blackout at or under 50%
  - _Requirements: 2.1, 4.3_
- [x] 5. Checkpoint: `make test` and `make e2e` pass
