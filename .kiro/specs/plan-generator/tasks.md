# Implementation Plan: Plan Generator

- [x] 1. Define shared types
  - Create `src/core/types.ts` with HouseholdProfile, KitItem, TimelineStep, Plan, Stage, Storm
  - _Requirements: 7.1_

- [x] 2. Create the guidance table
  - Create `src/core/guidance.ts` with `{ value, source, illustrative? }` entries
  - Source water from Ready.gov; mark horizon, meals, pet water, batteries, baby and medicine days illustrative
  - _Requirements: 5.1, 5.2_
- [x] 2.1 Write unit tests for the guidance table
  - Every entry has a finite value and a source of more than 10 characters
  - The horizon is marked illustrative
  - **Validates: Requirements 5.1, 5.2**

- [x] 3. Implement normalisation
  - `normalizeProfile` clamps counts to 0..50 integers and guarantees one person
  - _Requirements: 6.1, 6.2_

- [x] 4. Implement the kit
  - Always-on items, then conditional items (medicine, cold chain, baby, pets, mobility)
  - All quantities through `add()` with `max(1, ceil())`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
- [x] 4.1 Write property tests for the kit
  - **Property 2: Water floor**
  - **Property 3: Sane numbers**
  - **Property 4: No duplicates**
  - **Property 5: Monotonic with more people**
  - **Property 6: Medicine rule**
  - **Property 7: Conditional baby and pet items**
  - **Validates: Requirements 1.2, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.6**

- [x] 5. Implement the timeline and evacuation rules
  - House type, vehicle, pets, mobility rules; sort by hours then id
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3_
- [x] 5.1 Write property tests for timeline and evacuation
  - **Property 8: Evacuation rule by house type**
  - **Property 9: Timeline order**
  - **Validates: Requirements 3.1, 3.2, 4.1**

- [x] 6. Add documents and notes
  - Five documents; notes `follow_authorities` and `not_official`
  - _Requirements: 5.4_
- [x] 6.1 Write property test for always-present items
  - **Property 10: Always present**
  - **Validates: Requirements 5.4**

- [x] 7. Determinism and robustness
- [x] 7.1 Write property tests
  - **Property 1: Determinism**
  - **Property 11: Absurd input**
  - **Validates: Requirements 6.1, 6.2, 6.3**

- [x] 8. Translate every id into en, es, fr, nl
  - Keys `kit.*`, `step.*`, `evac.*`, `doc.*`, `note.*`
  - _Requirements: 7.1, 7.2_
- [x] 8.1 Write the translation coverage test
  - **Property 12: Translation coverage** for four sample profiles that reach every id
  - Also checks the four dictionaries have identical keys and placeholders
  - **Validates: Requirements 7.2**

- [x] 9. Wire the plan into the UI
  - `Plan` screen groups the kit by category, lists timeline, evacuation, documents and notes, with persistent tick boxes
  - _Requirements: 1.1, 4.1_
- [x] 10. Safety review
  - Run the `safety-reviewer` agent on guidance, plan and all four dictionaries
  - Mark any translation that needs a native speaker
  - Done 2026-11-30: 1 blocker (disclaimer not rendered anywhere) and 9 should-fix items (frozen-food and candle claims, illustrative source text, shelter verdicts, Nominatim precision, 3 translations). All fixed; see docs/KIRO_WRITEUP.md.
  - _Requirements: 5.1, 5.2, 5.4_
- [x] 11. Checkpoint: `make check` and `make e2e` pass
