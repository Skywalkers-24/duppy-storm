# Design Document: Household Questionnaire

## Overview
`Questionnaire.tsx` holds a step index and a draft profile in local state. A static `STEPS` array describes each step as a discriminated union (`count`, `bool`, `house`), so adding a question means adding one entry plus its i18n key.

## Architecture
```
 Start ─► Questionnaire ─ step 1..9 ─► confirm ─► set({profile, hasPlan:true, ticked:[]}) + resetPacked() ─► Replay
             │                                       ▲
             └─ draft: HouseholdProfile (local) ─────┘   (saved profile untouched until confirm)
```

## Components and Interfaces
```ts
type Step =
  | { kind: 'count'; key: 'adults'|'children'|'babies'|'olderAdults'|'pets'; label: Key }
  | { kind: 'bool';  key: 'medicalNeeds'|'mobilityNeeds'|'hasVehicle'; label: Key }
  | { kind: 'house'; label: Key }
```
- `Choice` component: `<label class="btn choice"><input type="radio" class="sr-only"/> text</label>`; selected class mirrors `checked`.
- Counter: two `button`s with `aria-label` "-" and "+", an `output` for the value, clamped 0..20.
- The step counter is an `output`; the progress bar is `aria-hidden` because the counter says the same thing.

## Data Models
Draft is a full `HouseholdProfile`. `normalizeProfile` in the Plan Generator clamps anything unexpected, so the UI limits (0..20) are a convenience, not the safety net.

## Correctness Properties
1. **Draft isolation**: for any sequence of edits followed by Back to the start, the saved profile is unchanged.
2. **Confirm effect**: confirming sets `hasPlan`, clears ticks, and the plan is `generatePlan(draft)`.
3. **Bounds**: for any sequence of plus and minus presses, a count stays within 0..20.
4. **Language switch**: changing language keeps the step index and draft.
5. **Keyboard**: every step can be completed with Tab, Space and Enter alone.

## Error Handling
No free text, so no validation errors. Extreme values are impossible through the UI and are clamped by `normalizeProfile` if they arrive through stored data.

## Testing Strategy
- Properties 1 to 4 as component tests with Testing Library and fast-check command sequences (follow-up).
- Property 5 and the whole flow in `tests/e2e/flow.spec.ts` (clicks Next eight times, then "Make my plan").
- Lint: `jsx-a11y` enforces native elements.
