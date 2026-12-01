# Requirements: Hold the House (The Long Night, version 2)

## Introduction

The Long Night's right panel used to be a packing grid: tap an item, it is in the bag. Each tap cost nothing, so the game tested knowledge, not the thing people really get wrong, which is starting too late. Hold the House replaces the grid with a task board. The household's people are the workers, every preparation task costs hours, and shops, power, water and safe outdoor work stop at fixed hours before the storm. The storm on the map (left panel, unchanged) is the clock.

Models: worker placement under a deadline (Frostpunk, This War of Mine), with the existing choice cards, surprise events and shelter-or-evacuate call kept as they are.

## Glossary

- **Storm hours**: hours to the storm's closest approach, as shown in the HUD. They count down.
- **Worker**: a household member who can do tasks: adults, older adults, and one older child.
- **Task**: a preparation job with a work time, who can do it, an optional lock hour, and what it gives (kit items or a meter boost).
- **Lock**: the storm hour after which a task can no longer be worked on: shops close, the grid goes down, the water stops, the wind makes outdoor work unsafe. Game assumptions, not official figures.
- **Trap task**: a tempting task that wastes time or adds risk (stocking the freezer, buying candles, bringing a charcoal grill inside, backing up a laptop).
- **Night report**: what the storm tested when it reached the house, line by line.

## Requirement 1: Workers come from the household

**User story:** As a player, I want my real household to be my team, so the game feels like my night.

1. WHEN The Long Night opens THEN the System SHALL create workers from the household: up to 3 adults, up to 1 older adult and up to 1 child (only when there are children), and at least one worker.
2. THE System SHALL give each kind a speed: adult 1, older adult 0.6, child 0.5.
3. THE System SHALL let children do only light tasks, and only adults do heavy tasks, EXCEPT WHEN the household has nobody who could do a task, THEN anyone SHALL be allowed to do it.

## Requirement 2: Tasks cost time

1. THE System SHALL build the task list from the household plan: supply runs that give kit items, home protection, and household-specific tasks (baby, pets, medicine, mobility, vehicle).
2. THE System SHALL scale work times to the storm's replay window and to the difficulty (Easy shortest, Duppy longest).
3. WHEN a shop task is started later than 36 storm hours out THEN its work time SHALL grow (queues and empty shelves), and starting earlier SHALL never take longer.
4. WHEN the player taps an available task THEN the System SHALL assign the fastest free worker who may do it.
5. WHEN no eligible worker is free THEN the System SHALL say so and start nothing.
6. WHEN the player taps a running task THEN the System SHALL stop it, free the worker and keep the progress made.
7. A worker SHALL never work on two tasks at once.

## Requirement 3: The clock closes doors

1. THE System SHALL lock shop tasks at 24 storm hours, outdoor tasks at 12, power-dependent tasks at 6 and water-dependent tasks at 10.
2. WHEN a lock hour passes while a task is running THEN the task SHALL fail, give nothing, and free its worker.
3. A task SHALL be done only if its work finishes before its lock hour.
4. Locked tasks SHALL stay visible and say why they closed.

## Requirement 4: Results feed the existing game

1. WHEN a task finishes THEN its kit items SHALL count as packed (meters, surprise events, whispers and the results screen use them unchanged).
2. WHEN a protection task finishes THEN its meter boost SHALL be added to the meters, and boosts SHALL never lower a meter.
3. WHEN the player evacuates THEN home-protection tasks SHALL close and the car SHALL hold only the existing evacuation limit, must-haves first.
4. Trap tasks SHALL count as decoys in the score and SHALL be explained on the results screen.

## Requirement 5: The night report

1. WHEN the storm passes closest approach THEN the System SHALL show a night report: for each protected thing (windows, drains, outdoor items, safe room, water, light, phones, documents, neighbour) whether the household was ready, in plain words.
2. THE report SHALL only describe consequences, never blame the player.

## Requirement 6: Pacing

1. THE replay SHALL spend 75% of its running time before the storm's closest approach, for every storm, while the map animation stays the same.
2. Pausing SHALL stop the clock; tasks MAY be started while paused.

## Requirement 7: Access

1. Every task SHALL be a native button with its name, work time, worker type, lock and state in text.
2. Task changes (started, done, failed) SHALL be announced through an `output` element.
3. In Gentle mode the board SHALL show which tasks are must-haves.
4. Touch targets SHALL be at least 44 px. The board SHALL fit beside the map on desktop and below it on phones.
