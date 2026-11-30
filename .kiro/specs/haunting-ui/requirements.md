# Requirements Document: Haunting UI

## Introduction
The Haunting UI is the Costume Contest entry: an interface that changes from a calm, sunny planner into a haunted, near-black screen as the storm gets closer, and does so in ways that help the player prepare. Every effect has a job. Every effect can be turned off with Calm mode.

## Glossary
- **Stage**: calm, uneasy, dread, terror or landfall (see the dread-engine spec)
- **Theme**: a palette of six CSS variables (`--bg --fg --card --muted --accent --on-accent`) for one stage
- **Calm Mode**: a setting that removes flashing, shaking, cracks, blackout, drone, thunder and loud wind
- **Rain Canvas**: a canvas of falling streaks whose density follows dread
- **Lightning**: a single, short, full-screen white flash with delayed thunder
- **Flashlight**: at landfall, a dark overlay with a circle of light that follows the pointer
- **Cracks**: SVG crack lines over the screen that fade in as dread rises
- **Whisper**: a line of text such as "You forgot the water..." naming a missing critical item
- **Synth**: the Web Audio module that makes wind, drone and thunder
- **HUD**: dread bar, stage word, category, wind and time to closest approach

## Requirements

### Requirement 1
**User Story:** As a player, I want the look of the app to change with the danger, so that I feel the storm approaching.

#### Acceptance Criteria
1. WHEN the stage changes THEN the interface SHALL apply that stage's Theme and set `data-stage` on `<html>`
2. THE interface SHALL transition background and text colours over about 1.2 seconds
3. WHEN the player is not on the replay screen THEN the interface SHALL use the calm Theme
4. THE five Themes SHALL each meet a 4.5:1 contrast ratio for text, muted text, accent text and button text

### Requirement 2
**User Story:** As a player, I want the effects to help me notice what I forgot.

#### Acceptance Criteria
1. WHEN the stage is terror or landfall THEN the interface SHALL pulse every unpacked critical item and SHALL show a Whisper naming one of them, changing every 3.5 seconds
2. WHEN an item is packed THEN the interface SHALL stop pulsing it and SHALL remove it from the Whisper list
3. THE interface SHALL show the next plan step that is due for the current hours-to-closest value
4. WHEN the replay ends THEN the interface SHALL list the critical items still missing, without blame

### Requirement 3
**User Story:** As a player, I want rain, wind and thunder, so that it feels real.

#### Acceptance Criteria
1. THE Rain Canvas SHALL draw more and steeper streaks as dread rises and none below 15% dread
2. THE Synth SHALL create wind, a low drone and thunder with the Web Audio API and no audio files
3. THE Synth SHALL stay silent until the user turns sound on
4. WHEN the stage is terror or landfall and Calm mode is off THEN the interface SHALL schedule lightning at random intervals with thunder 0.35 to 1.25 seconds after each flash
5. THE interface SHALL show cracks whose opacity is `(dread - 55) / 45`, clamped to 0..1

### Requirement 4
**User Story:** As a player at landfall, I want only a small light, so that I feel the blackout.

#### Acceptance Criteria
1. WHEN the stage is landfall THEN the interface SHALL fade in a dark overlay with a 150 px circle of light that follows the pointer
2. THE HUD and the finish button SHALL stay above the overlay and stay readable
3. THE overlay SHALL NOT capture pointer events

### Requirement 5
**User Story:** As a person sensitive to flashing, motion or loud sound, I want to turn it all off.

#### Acceptance Criteria
1. THE header SHALL show a Calm mode switch on every screen
2. WHEN `prefers-reduced-motion: reduce` is set THEN Calm mode SHALL start on
3. WHILE Calm mode is on THEN the interface SHALL NOT show lightning, shake, cracks, the blackout above 50% opacity, the drone or thunder, and SHALL cap wind volume at about one fifth of normal
4. THE interface SHALL NOT flash more than three times in any one second in any mode
5. THE interface SHALL disable all animation and transitions under `prefers-reduced-motion`
   (including `::before` and `::after` pseudo-elements)
6. THE header SHALL show a Sound switch on every screen, and WHEN it is off THEN no wind, drone, thunder, knock, heartbeat or tap sound SHALL play (WCAG 1.4.2)
7. WHILE Calm mode is on THEN thunder, knocks and the heartbeat SHALL NOT play in any game, and tap sounds SHALL play at about a third of normal volume

### Requirement 6
**User Story:** As a user with a screen reader or keyboard, I want everything to work without sight or a mouse.

#### Acceptance Criteria
1. THE interface SHALL use native fieldset, legend, radio input, output, meter and progress elements instead of ARIA roles where one exists
2. THE interface SHALL announce stage changes through an output element
3. EVERY control SHALL have an accessible name, a visible focus ring and a touch target of at least 44 by 44 px
4. THE map SHALL have a text label, and all its values SHALL also appear as text
5. THE page SHALL set `<html lang>` to the chosen language and SHALL work at 320 px width
6. WHEN the screen changes THEN focus SHALL move to the new screen heading, and WHEN a game ends THEN focus SHALL move to the result heading
7. THE Flood Run map SHALL be described in text: the four squares around the player (with water depth) and the distance to the shelter
8. THE mini-games SHALL be playable with a keyboard, and no single-character shortcut SHALL move the player (WCAG 2.1.4)

### Requirement 7
**User Story:** As a maintainer, I want one design system, so that effects stay consistent.

#### Acceptance Criteria
1. THE components SHALL read colours from the Theme variables only, except map water and land and the share card
2. EACH effect SHALL be listed in the stage table of `.kiro/steering/haunting-ui-design.md` with the function it serves
3. WHEN a hook detects a new effect THEN it SHALL check Calm mode, the flash limit and the function
