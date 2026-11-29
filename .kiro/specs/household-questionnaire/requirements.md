# Requirements Document: Household Questionnaire

## Introduction
Nine short questions collect the facts the Plan Generator needs. One question per screen, big buttons, no typing, usable one-handed on a phone and with a screen reader.

## Glossary
- **Step**: one question screen
- **Counter**: a stepper (minus, number, plus) for counts
- **Choice**: a radio button styled as a large button
- **Draft Profile**: answers held in screen state until the last step is confirmed

## Requirements

### Requirement 1
**User Story:** As a user, I want short questions, so that I finish in under a minute.

#### Acceptance Criteria
1. THE questionnaire SHALL have nine steps in this order: adults, children, babies, older adults, pets, medical needs, mobility needs, house type, vehicle
2. EACH step SHALL show "Question N of 9" and a progress bar
3. THE last step SHALL offer "Make my plan" instead of "Next"
4. WHEN the user presses Back on the first step THEN the app SHALL return to the start screen

### Requirement 2
**User Story:** As a user, I want easy inputs.

#### Acceptance Criteria
1. WHEN a Counter is shown THEN it SHALL have minus and plus buttons of at least 64 px and a live-announced number from 0 to 20
2. WHEN a yes or no question is shown THEN it SHALL show two Choices
3. WHEN the house type question is shown THEN it SHALL show four Choices: concrete, wooden, apartment, low-lying or near water
4. THE questionnaire SHALL need no typing

### Requirement 3
**User Story:** As a screen reader user, I want correct semantics.

#### Acceptance Criteria
1. EACH step SHALL be a `fieldset` whose `legend` is the question
2. EACH Choice SHALL be a real radio input inside a label, with a visible focus ring on the label
3. THE step counter SHALL be an `output` so changes are announced politely

### Requirement 4
**User Story:** As a returning user, I want my last answers prefilled.

#### Acceptance Criteria
1. WHEN the questionnaire opens THEN it SHALL start from the saved profile
2. WHEN the last step is confirmed THEN the app SHALL save the profile, set "has a plan", clear saved ticks and the game's packed items, and open the replay
3. WHEN the user leaves before confirming THEN the saved profile SHALL stay unchanged

### Requirement 5
**User Story:** As a speaker of Spanish, French or Dutch, I want every question in my language.

#### Acceptance Criteria
1. EVERY label, button and message SHALL come from the dictionary
2. SWITCHING language SHALL update the current step without losing answers
