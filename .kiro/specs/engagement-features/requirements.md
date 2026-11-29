# Requirements Document: Engagement Features

## Introduction
Features added after the core game worked, to make the experience more complete and memorable without weakening safety or accessibility: a readiness score, a family emergency card, a dread curve on the results screen, a heartbeat, a live storm watch, native sharing, an install button, a large-text setting, screen transitions and a celebration on survival.

## Glossary
- **Readiness**: weighted share of the kit that is ticked (critical x3, high x2, normal x1), 0..100
- **Emergency Card**: four free-text fields (meeting place, out-of-area contact, nearest shelter, medical needs) saved only on the device
- **Dread Curve**: dread sampled at about 100 moments through the replay, drawn as an area chart
- **Pack Mark**: the replay progress at which the player packed an item, drawn as a dashed line on the curve
- **Live Storm Watch**: the list of active Atlantic storms from the NHC `CurrentStorms.json`, fetched through `api/storms`
- **Heartbeat**: a synthesised two-beat pulse with a matching phone vibration

## Requirements

### Requirement 1: Readiness score
1. THE Plan screen SHALL show Readiness as a ring and a percentage
2. Readiness SHALL be 0 with nothing ticked and 100 with everything ticked, SHALL never decrease when more items are ticked, and SHALL ignore unknown ids
3. A critical item SHALL count more than a normal item

### Requirement 2: Family emergency card
1. THE Plan screen SHALL offer four labelled text fields, each limited to 200 characters
2. THE values SHALL be saved only in `localStorage` and SHALL print with the plan
3. THE values SHALL NEVER be sent to any server, including the optional AI advice

### Requirement 3: Dread curve
1. THE Survived screen SHALL draw the Dread Curve with Pack Marks and state the peak dread in text
2. THE chart SHALL have a text alternative
3. ALL chart coordinates SHALL stay inside the chart for any input

### Requirement 4: Heartbeat
1. WHEN sound is on, the replay is playing, Calm mode is off and the stage is terror or landfall THEN the app SHALL play a heartbeat that speeds up as dread rises (period 1150 ms down to 520 ms)
2. WHERE the device supports vibration THE app SHALL vibrate with each beat under the same conditions
3. THE Heartbeat SHALL NEVER play in Calm mode or with sound off

### Requirement 5: Live storm watch
1. WHEN the host enables it (`VITE_LIVE_ENABLED=true`) and the device is online THEN the Start screen SHALL list active storms or say there are none, citing the NHC
2. THE server proxy SHALL cache for 5 minutes and SHALL return only sanitised names and wind values
3. THE client SHALL parse the response again and SHALL show "needs a connection" on any failure
4. THE live list SHALL NEVER drive the replay or imply a forecast for the user

### Requirement 6: Sharing and install
1. WHERE the Web Share API supports files THE Survived screen SHALL offer native sharing of the share card; otherwise it SHALL download it
2. WHEN the browser offers installation THEN the header SHALL show an Install button

### Requirement 7: Comfort and motion
1. THE header SHALL offer a Large text setting that scales text to 125% without horizontal scrolling
2. Screen changes SHALL fade in over about 0.2 s, with no exit phase, so the new screen accepts input at once
3. WHEN every critical item was packed and Calm mode is off THEN the Survived screen SHALL show a short confetti burst (loaded on demand)
4. Calm mode SHALL disable all motion animation
