# Requirements Document: Plan Generator

## Introduction
The Plan Generator turns a short description of a household into a complete, sourced hurricane-preparedness plan: a kit list with quantities, a timeline, shelter and evacuation steps, documents to protect, and safety notes. It is a pure, deterministic function with no AI, no network and no randomness, so it works offline and can be tested against every possible household.

## Glossary
- **Plan Generator**: the function `generatePlan(profile, horizonDays)` in `src/core/plan.ts`
- **Household Profile**: counts of adults, children, babies, older adults and pets, plus medical needs, mobility needs, house type and vehicle access
- **People**: adults + children + babies + older adults, after normalisation
- **Horizon**: the number of days the kit must cover. Default 7 (planning assumption for islands)
- **Kit Item**: an id, a category, a priority, an integer quantity and a unit
- **Priority**: `critical`, `high` or `normal`
- **Timeline Step**: an id with the number of hours before the storm's closest approach
- **Guidance Table**: `src/core/guidance.ts`, where every planning number lives with its source
- **Illustrative**: a number that is our planning assumption, not an official figure
- **Normalisation**: clamping counts to whole numbers 0..50 and guaranteeing at least one person

## Requirements

### Requirement 1
**User Story:** As a household member, I want a kit list sized to my household, so that I buy the right amounts.

#### Acceptance Criteria
1. WHEN a profile is given THEN the Plan Generator SHALL return a kit with water, food, first aid, light, power, tools, cash, maps, blankets and clothes sized to the number of people
2. THE Plan Generator SHALL give each person at least one US gallon (3.785 L) of water per day over the horizon
3. THE Plan Generator SHALL give each person at least three meals per day over the horizon
4. THE Plan Generator SHALL return every quantity as an integer of at least 1
5. WHEN a person is added to the household THEN the Plan Generator SHALL NOT reduce any existing quantity
6. THE Plan Generator SHALL list each kit item id at most once

### Requirement 2
**User Story:** As a caregiver, I want the plan to include the things my household specifically needs, so that nobody is forgotten.

#### Acceptance Criteria
1. WHEN medical needs are set or an older adult is present THEN the Plan Generator SHALL add a critical medicine item
2. WHEN medical needs are set THEN the Plan Generator SHALL add a cooler-and-ice item for medicine
3. WHEN babies are present THEN the Plan Generator SHALL add a critical baby-supplies item sized by babies and days
4. WHEN pets are present THEN the Plan Generator SHALL add pet food, pet water and a carrier sized by pets and days
5. WHEN mobility needs are set THEN the Plan Generator SHALL add a backup mobility item and an early timeline step to arrange help
6. WHEN none of these conditions apply THEN the Plan Generator SHALL NOT add baby, pet or medicine-specific items

### Requirement 3
**User Story:** As someone living in a low-lying or wooden house, I want to be told to leave early, so that I do not wait for danger.

#### Acceptance Criteria
1. WHEN the house type is low-lying or wood THEN the Plan Generator SHALL add a critical "leave early" step 48 hours before closest approach and the evacuation steps "know shelter", "route out" and "leave when advised"
2. WHEN the house type is concrete or apartment THEN the Plan Generator SHALL add a "secure the home" step and the shelter-in-place steps
3. WHEN the household has no vehicle THEN the Plan Generator SHALL add an "arrange a ride" step and a "no vehicle" evacuation note
4. WHEN pets are present THEN the Plan Generator SHALL add a "pets ready" step and a "which shelters accept pets" note

### Requirement 4
**User Story:** As a user, I want a timeline, so that I know what to do first.

#### Acceptance Criteria
1. THE Plan Generator SHALL return timeline steps sorted from the most hours before landfall to the fewest
2. THE Plan Generator SHALL always include steps to stock the kit, secure documents, charge devices, move to a safe room and stay inside until officials say it is safe
3. WHEN two steps share the same hour THEN the Plan Generator SHALL order them by id so the output is stable

### Requirement 5
**User Story:** As a maintainer, I want every number to be traceable, so that nobody is misled.

#### Acceptance Criteria
1. THE Guidance Table SHALL give every value a non-empty source string
2. WHEN a value is a planning assumption THEN the Guidance Table SHALL mark it illustrative
3. THE Plan Generator SHALL read planning numbers only from the Guidance Table
4. THE Plan Generator SHALL always include the notes "follow authorities" and "not an official warning" and at least five documents

### Requirement 6
**User Story:** As a player, I want bad input never to crash the app, so that the plan always appears.

#### Acceptance Criteria
1. WHEN a count is NaN, negative, infinite or very large THEN the Plan Generator SHALL clamp it to a whole number from 0 to 50
2. WHEN all counts are zero THEN the Plan Generator SHALL plan for one adult
3. THE Plan Generator SHALL return the same plan for the same profile every time

### Requirement 7
**User Story:** As a Spanish, French or Dutch speaker, I want every item named in my language.

#### Acceptance Criteria
1. THE Plan Generator SHALL return ids only, never display text
2. FOR every id it can return, `en`, `es`, `fr` and `nl` SHALL have the matching key (`kit.`, `step.`, `evac.`, `doc.`, `note.`)
