# Tasks: Duppy Defense and Grab & Go

- [x] 1. Remove Hold the House (engine, board, tests, spec, strings); keep `pace()` and its property
- [x] 2. `src/core/defense.ts` and `src/core/grab.ts`
  - _Requirements: 1.2-1.10, 2.1-2.6_
- [x] 2.1 Property tests: **Properties 1-13**
  - **Validates: Requirements 1.3-1.9, 2.2-2.5**
- [x] 3. `DefenseBoard.tsx` in The Long Night; ghosts replace the surprise events; counters count as packed
  - _Requirements: 1.1, 1.6-1.8, 1.11_
- [x] 4. `Grab.tsx` replaces `Bag.tsx` (and `core/bag.ts`)
- [x] 5. Strings in en, es, fr, nl
- [x] 6. End-to-end tests: right and wrong item, a ghost getting in, Gentle hints, Grab & Go grab and score
- [x] 7. Checkpoint: `make check` and `make e2e` pass
- [ ] 8. Play-test on a real phone and tune ghost speed and item life
- [x] 9. Easier yard (Requirement 1c): 8 columns, longer runs and slower ghosts, the answer under every ghost, glowing packets, green target tiles, drag and drop, a ward that works on the ghost's own tile; e2e for the hint, the glow and a drag
- [x] 10. Pace, second pass: runs of 70/60/50 s, about 1.35 s per tile and a ghost every 3.6 s on Normal (the first pass, 100/90/75 s, left players waiting)
