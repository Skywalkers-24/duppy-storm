# Requirements: Duppy Defense and Grab & Go

## Introduction

Player feedback: the earlier Long Night panels (a packing grid, then the Hold the House task board) were not fun. Hold the House failed with every test green: too much text, doors closing while you read, nothing you could see happen. These two games follow three rules from that failure: one decision at a time, a picture instead of text, and a visible result within a second. They mix proven mechanics (Plants vs. Zombies lanes, 60 Seconds grabbing) with the app's own kit items.

## Glossary

- **Ghost**: a real storm problem (darkness, dry taps, a cut hand, no news, a dying phone, cash only, hunger, medicine running out, a hungry baby, a hungry pet) moving down a lane to the house.
- **Counter**: the one kit item that answers a ghost.
- **Floater**: a belonging drifting through the dark house in Grab & Go.

## Requirement 1: Duppy Defense (The Long Night, right panel)

1. THE left panel (map, HUD, meters, choice cards, radio call, controls) SHALL be unchanged.
2. WHEN the storm runs THEN ghosts SHALL appear in three lanes (window, door, roof) and move toward the house with the storm; pausing SHALL freeze them.
3. EVERY ghost kind SHALL have exactly one counter, and a counter SHALL never be a decoy.
4. THE tray SHALL hold the counter of every ghost in the run, plus decoys.
5. EVERY must-have kit item the household needs SHALL get a ghost.
6. WHEN the player uses an item on a lane THEN only the counter of the ghost nearest the house SHALL send it away; a wrong item or a decoy SHALL not.
7. WHEN a ghost is sent away THEN its counter SHALL count as packed (meters, score, results).
8. WHEN a ghost reaches the house THEN it SHALL get in, lower morale and show what went wrong.
9. ON Easy, a player who reacts within a quarter of a ghost's lane time SHALL stop every ghost.
10. Gentle mode SHALL slow ghosts and name the counter under each ghost.
11. Lanes and items SHALL be native buttons, usable in either order (item then lane, or lane then item), with lane state in text.

## Requirement 1b: The yard (second version, after player feedback that the lanes looked like a form)

1. THE board SHALL be a lane-defense yard: 5 rows by 7 tiles (8 since Requirement 1c), the house on the left, ghosts walking in from the right.
2. THE player SHALL spend prep points to plant a kit packet on a tile; a ward of the right item SHALL stop the ghosts it answers (two charges); any other ghost SHALL knock it over.
3. Lanterns SHALL appear on tiles; tapping that tile SHALL collect points. Packets SHALL recharge after planting.
4. ON Easy a sensible player SHALL always have the points to stop every ghost.
5. THE player SHALL choose one of five yards (village, beach, rainforest, harbour, hill town). Each SHALL show its own scenery and a storm (clouds, rain, gusts, debris, rising water in the sea yards) that grows with dread and stops moving in Gentle mode.
6. EVERY tile SHALL be a native button named with its row, tile and contents; the ghosts in each row SHALL also be listed in text.
## Requirement 1c: Easier to play (third version, after player feedback: ghosts too fast, too little time, hard to tell which item stops which ghost)
1. THE yard SHALL be 5 rows by 8 tiles.
2. THE Long Night SHALL last 70, 60 and 50 seconds by default on Easy, Normal and Duppy. A ghost SHALL take about 1.9, 1.35 and 1 second per tile, and a new ghost SHALL come about every 5.5, 3.6 and 2.6 seconds (10, 13 and 15 ghosts). A first try at 100, 90 and 75 seconds was too slow: players waited between ghosts.
3. EVERY ghost SHALL show the icon and name of the kit item that stops it, on every difficulty.
4. WHILE a ghost is on the yard or about to step in, ITS packet SHALL glow and show the ghost's badge.
5. WHILE a packet is picked or dragged, THE tiles where it would stop a ghost that needs it (that ghost's row, in front of it) SHALL turn green.
6. THE player SHALL be able to drag a packet onto a tile with a mouse, pen or finger. Tapping a packet and then a tile SHALL keep working, so no action needs dragging (WCAG 2.5.7). On phones a swipe on a packet SHALL still scroll the page; a short hold starts the drag.
7. A ward SHALL work when planted on the tile the ghost is walking through, not only on tiles further in front.

## Requirement 2: Grab & Go (replaces Duppy's Bag)

1. Belongings SHALL drift through the dark house and fade; a tap SHALL grab one into the bag.
2. EVERY must-have SHALL float past at least once, and the bag SHALL hold every must-have.
3. No more than a handful of items SHALL float at once.
4. THE bag SHALL never hold more than its slots or the same item twice.
5. THE score SHALL be 0..100: must-haves 70, useful extras 30, minus 6 per decoy.
6. Gentle mode SHALL keep items on screen longer.
