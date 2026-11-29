# Requirements Document: Dread Engine

## Introduction
The Dread Engine turns the storm's distance and wind speed into a single "dread" number from 0 to 100, and maps that number to one of five stages: calm, uneasy, dread, terror, landfall. The whole haunting interface (colours, rain, lightning, sound, whispers) is driven by this one value. It is pure logic with no DOM, so its rules can be proved by property-based tests.

## Glossary
- **Dread**: an integer 0..100 that rises as a storm gets closer and stronger
- **Stage**: one of `calm`, `uneasy`, `dread`, `terror`, `landfall`
- **Stage Threshold**: the smallest dread value that belongs to a stage (0, 20, 40, 60, 85)
- **Dread Radius**: the distance beyond which a storm causes no dread (900 km, illustrative game tuning)
- **Proximity**: `clamp(1 - distance / radius, 0, 1) ^ 1.2`
- **Intensity**: `0.6 + 0.4 * clamp(wind / 110, 0, 1)`
- **Knot (kt)**: nautical mile per hour, the unit NOAA uses for wind
- **Category**: Saffir-Simpson hurricane category from 1-minute sustained wind
- **Flash Limiter**: the scheduler that allows at most three lightning flashes in any one second

## Requirements

### Requirement 1
**User Story:** As a player, I want dread to rise as the storm approaches, so that the interface tells me how close the danger is.

#### Acceptance Criteria
1. THE Dread Engine SHALL return an integer from 0 to 100 for any numeric input, including NaN, negative and infinite values
2. WHEN the storm is farther than the Dread Radius THEN the Dread Engine SHALL return 0
3. WHEN distance decreases and wind stays the same THEN the Dread Engine SHALL NOT return a lower value
4. WHEN wind increases and distance stays the same THEN the Dread Engine SHALL NOT return a lower value
5. WHEN a hurricane of at least 130 kt is at distance 0 THEN the Dread Engine SHALL return a value in the landfall stage

### Requirement 2
**User Story:** As a designer, I want stages with clear thresholds, so that visual changes happen at predictable moments.

#### Acceptance Criteria
1. THE Dread Engine SHALL map every dread value from 0 to 100 to exactly one stage
2. THE Dread Engine SHALL order stages calm, uneasy, dread, terror, landfall, with thresholds 0, 20, 40, 60 and 85
3. WHEN dread A is less than or equal to dread B THEN the stage of A SHALL NOT come after the stage of B
4. WHEN dread is outside 0..100 or not finite THEN the Dread Engine SHALL clamp it before choosing a stage

### Requirement 3
**User Story:** As a user, I want to know the real hurricane category, so that the numbers mean something.

#### Acceptance Criteria
1. THE Dread Engine SHALL return category 0 below 64 kt and categories 1 to 5 at 64, 83, 96, 113 and 137 kt
2. WHEN wind increases THEN the category SHALL NOT decrease

### Requirement 4
**User Story:** As a person sensitive to flashing, I want lightning never to exceed safe limits.

#### Acceptance Criteria
1. THE Flash Limiter SHALL allow at most three flashes in any sliding one-second window
2. THE Flash Limiter SHALL record only flashes it allowed
3. WHEN Calm mode is on THEN the interface SHALL NOT schedule lightning at all

### Requirement 5
**User Story:** As a maintainer, I want tuning values in one place, so that the feel can be adjusted without breaking rules.

#### Acceptance Criteria
1. THE Dread Engine SHALL define the Dread Radius and the stage table as exported constants
2. WHEN a constant changes THEN the property tests SHALL still hold without edits
