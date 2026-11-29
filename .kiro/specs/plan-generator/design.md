# Design Document: Plan Generator

## Overview
`generatePlan` is a pure function in `src/core/plan.ts`. It normalises the profile, reads numbers from `src/core/guidance.ts`, and builds five lists (kit, timeline, evacuation, documents, notes). It returns ids only. The UI translates ids with `kit.<id>`, `step.<id>`, `evac.<id>`, `doc.<id>`, `note.<id>`. This keeps logic testable and the plan identical in every language.

## Architecture
```
 questionnaire ──► HouseholdProfile ──► normalizeProfile ──► generatePlan ──► Plan (ids + numbers)
                                              ▲                    ▲
                                              │                    │
                                       clamp 0..50         GUIDANCE (value, source, illustrative)
                                       at least 1 person

 Plan ──► UI: t(`kit.${id}`), t(`step.${id}`) ...      (i18n/en, es, fr, nl)
```

## Components and Interfaces

### Types (`src/core/types.ts`)
```ts
export type HouseType = 'concrete' | 'wood' | 'apartment' | 'lowlying'
export interface HouseholdProfile {
  adults: number; children: number; babies: number; olderAdults: number; pets: number
  medicalNeeds: boolean; mobilityNeeds: boolean; houseType: HouseType; hasVehicle: boolean
}
export type Priority = 'critical' | 'high' | 'normal'
export interface KitItem { id: string; category: KitCategory; priority: Priority; quantity: number; unit: 'L'|'meals'|'pcs'|'days' }
export interface TimelineStep { id: string; hoursBefore: number; priority: Priority }
export interface Plan { people: number; horizonDays: number; kit: KitItem[]; timeline: TimelineStep[]; evacuation: string[]; documents: string[]; notes: string[] }
```

### Guidance table (`src/core/guidance.ts`)
```ts
export interface Guidance { value: number; source: string; illustrative?: boolean }
export const GUIDANCE = { litersPerGallon, waterGallonsPerPersonPerDay, horizonDays, mealsPerPersonPerDay,
  petWaterLitersPerDay, batteriesPerFlashlight, babySuppliesPerBabyPerDay, medicationDays } as const satisfies Record<string, Guidance>
```
Sources: Ready.gov kit page (https://www.ready.gov/kit) for water ("one gallon per person per day for several days") and for item lists. The 7-day horizon, meals per day, pet water and battery counts are marked `illustrative` because Ready.gov says "several days" and gives no figure.

### Functions
```ts
export function normalizeProfile(p: HouseholdProfile): HouseholdProfile
export function generatePlan(p: HouseholdProfile, horizonDays?: number): Plan
export const DEFAULT_PROFILE: HouseholdProfile
```

### Rule table
| Condition | Adds |
|---|---|
| always | water (critical), food (critical), first aid (critical), flashlights (critical), radio (critical), sanitation, dust masks, batteries, power bank, whistle, plastic and tape, wrench, matches, cash, maps, blankets, clothes, can opener |
| medical needs or older adult | medicine (critical) |
| medical needs | cold chain (high) |
| babies > 0 | baby supplies (critical) |
| pets > 0 | pet food, pet water, pet carrier, step `pets_ready` |
| mobility needs | mobility backup, step `mobility_help` at 60 h |
| lowlying or wood | step `leave_early` (48 h, critical), evacuation `route_out`, `leave_early_rule` |
| concrete or apartment | step `secure_home` (36 h), evacuation `shelter_in_place`, `interior_room` |
| no vehicle | step `arrange_ride`, evacuation `no_vehicle` |
| vehicle | step `fuel_vehicle` |

### Quantities
- Water (L) = `ceil(people x 1 gal x 3.785 L x days)`
- Food (meals) = `people x 3 x days`
- Flashlights = `max(2, ceil(people / 2))`, batteries = flashlights x 4
- Baby supplies (days) = `babies x 1 x days`; pet food (days) = `pets x days`; pet water (L) = `pets x 1 x days`

## Data Models
All quantities pass through `add()`, which applies `Math.max(1, Math.ceil(q))`. Timeline is sorted by `hoursBefore` descending, then by id.

## Correctness Properties
1. **Determinism**: for any profile, two calls return identical plans.
2. **Water floor**: for any profile, water >= people x gallons x litres/gallon x days.
3. **Sane numbers**: for any profile, people >= 1 and every quantity is an integer >= 1 with an id, category and priority.
4. **No duplicates**: kit ids are unique.
5. **Monotonic**: adding an adult never lowers any quantity.
6. **Medicine**: medical needs always yield a critical medicine item and a cold-chain item.
7. **Conditional items**: baby supplies appear iff babies > 0 (after normalisation); pet food appears iff pets > 0.
8. **Evacuation rule**: `leave_early` appears iff house type is low-lying or wood.
9. **Timeline order**: hours before landfall never increases down the list.
10. **Always present**: `not_official` note and at least five documents.
11. **Absurd input**: NaN, negatives, Infinity and huge numbers still return a finite, valid plan.
12. **Translation coverage** (unit test): every id any profile can produce has all four languages.

## Error Handling
There are no thrown errors. Invalid numbers are clamped (`nat()`), zero people becomes one adult, and `horizonDays` is floored and set to at least 1.

## Testing Strategy
- Properties 1 to 11: `tests/property/plan.property.test.ts` (fast-check, default 100 runs each).
- Property 12 and guidance sources: `tests/unit/i18n.test.ts`, `tests/unit/guidance.test.ts`.
- Safety wording: `safety-reviewer` agent after any change.
