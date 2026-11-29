---
inclusion: manual
---
# Spec-driven workflow used in this project

We build features from specs, not from loose chat. This is what the Kiroween write-up describes.

## Per feature
1. **requirements.md**: Introduction, Glossary, then numbered requirements. Each has a user story and acceptance criteria in EARS form: `WHEN ... THEN the System SHALL ...`, `WHILE ... SHALL ...`, `IF ... THEN ... SHALL ...`.
2. **design.md**: Overview, architecture diagram, components and interfaces (real TypeScript signatures), data models, **Correctness Properties** (the PBT list), error handling, testing strategy.
3. **tasks.md**: a checklist. Each task names the files, lists the requirements it covers (`_Requirements: 1.2, 3.1_`), and property tests are separate sub-tasks:
   `- [x] 2.1 Write property test ...` then `**Property N: ...**` and `**Validates: Requirements X.Y**`.
4. Implement tasks in order. After each task run `make check`. Tick the box only when it passes.

## Correctness properties
Write them *before* the code. A good property is short, universal and checkable: "for any profile, water >= people x 1 gal x days". If you cannot write one, the requirement is probably vague.

## Spec vs vibe coding (notes for the write-up)
- Vibe coding was used for visual iteration (CSS, effects, copy).
- Specs were used for anything with rules or numbers (plan, dread, replay, offline, AI caps).
- The spec made the property tests obvious. Vibe coding made the look faster. Record concrete examples in `docs/KIRO_WRITEUP.md`.

## Keeping the record honest
`docs/KIRO_WRITEUP.md` has a running log. Add a line whenever Kiro did something notable (a hook caught a bug, a property found an edge case, a steering rule changed the output). Do not claim a Kiro feature that was not used.
