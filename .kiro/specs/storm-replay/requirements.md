# Requirements Document: Storm Replay

## Introduction
The Storm Replay shows a real, historical Atlantic hurricane approaching the player's location on an offline map. The track comes from NOAA's HURDAT2 best-track database. Because a past storm rarely passes over an arbitrary town, the replay moves the whole track so that its strongest Caribbean point lands on the player's location and labels it a "what if". The replay never claims to predict anything.

## Glossary
- **HURDAT2**: NOAA National Hurricane Center's Atlantic best-track database (public domain), six-hourly positions and winds
- **Track**: the list of points (time, latitude, longitude, wind in knots, status) for one storm
- **Anchor Point**: the strongest track point inside the Caribbean box (lat 8..30, lon -90..-55); the strongest point overall if none lie inside
- **Shift**: the latitude and longitude offset that moves the Anchor Point onto the player's location
- **Window**: the part of the track used for the replay: from the first point within 1500 km before closest approach to the last point within 1000 km after it
- **Closest Approach**: the track point nearest to the player
- **Progress**: a number 0..1 along the Window by time
- **Sample**: the interpolated position, wind, distance and hours-to-closest at one Progress
- **Replay Duration**: 75 seconds by default; `?replaySeconds=N` (3 to 300) overrides it for tests and demos
- **Storm Map**: the SVG map drawn with d3-geo from the bundled world-atlas 50m data

## Requirements

### Requirement 1
**User Story:** As a user, I want to see a real storm, so that I trust what the game shows.

#### Acceptance Criteria
1. THE Storm Replay SHALL use only tracks built from NOAA HURDAT2 by `scripts/build_storms.py`
2. THE Storm Replay SHALL include at least four storms with peak winds of 100 kt or more
3. EACH storm file SHALL state its source as NOAA NHC HURDAT2
4. WHEN a track cannot be built THEN the project SHALL label any substitute as illustrative in the UI and README and SHALL NOT present invented coordinates as real

### Requirement 2
**User Story:** As someone in the Caribbean, I want the storm to threaten my own town.

#### Acceptance Criteria
1. WHEN a place is chosen THEN the Storm Replay SHALL shift the whole track so the Anchor Point lands on that place
2. THE Storm Replay SHALL work for each listed Caribbean place and for coordinates from the device location
3. THE interface SHALL say that the replay is a "what if" using real data moved to the player's location
4. FOR every storm and every listed place the Closest Approach SHALL be within 250 km of the place

### Requirement 3
**User Story:** As a player, I want smooth motion, so that the approach feels real.

#### Acceptance Criteria
1. THE Storm Replay SHALL interpolate position and wind linearly in time between track points
2. WHEN progress goes from 0 to 1 in 200 equal steps THEN the storm SHALL move less than 250 km per step
3. THE start of the Window SHALL be more than 300 km from the place
4. THE Storm Replay SHALL report hours until or since Closest Approach

### Requirement 4
**User Story:** As a user on a weak connection, I want the map to work offline.

#### Acceptance Criteria
1. THE Storm Map SHALL draw land from bundled data, with no map tiles and no network calls
2. THE Storm Map SHALL fit the view to the Window and the player's location
3. THE Storm Map SHALL recompute land and track paths only when the replay changes, and move only the storm marker each frame
4. THE Storm Map SHALL have a text label and all values SHALL also appear as text beside it

### Requirement 5
**User Story:** As a player, I want to act while the storm approaches.

#### Acceptance Criteria
1. WHILE the replay plays THE interface SHALL let the player tap critical and high-priority kit items to pack them
2. THE interface SHALL show the next plan step that is due for the current hours-to-closest value
3. WHEN the replay ends or the player chooses to finish THEN the interface SHALL list the critical items still missing
4. IF every critical item is packed THEN the interface SHALL show the survival screen, otherwise it SHALL show the missing items without blame

### Requirement 6
**User Story:** As a maintainer, I want to rebuild the data without surprises.

#### Acceptance Criteria
1. THE build script SHALL use only the Python standard library and run in Docker
2. THE build script SHALL write one JSON file per storm plus `index.json`
3. WHEN the script changes THEN the `storm-data` hook SHALL rebuild the data and re-run the replay tests
