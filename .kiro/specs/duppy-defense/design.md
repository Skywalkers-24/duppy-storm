# Design: Duppy Defense and Grab & Go

## Components

```
Replay.tsx (left panel unchanged) ── progress (0..1) ──▶ DefenseBoard.tsx ──▶ core/defense.ts
Grab.tsx ── seconds ──▶ core/grab.ts
```

Both engines are pure and seeded. Defense times are fractions of the run, so a pause freezes the ghosts and `?replaySeconds` scales them with the storm.

```ts
// core/defense.ts
COUNTERS: Record<GhostKind, kitId>        // power_out→flashlights, water_off→water, cut_hand→first_aid, ...
setupDefense(plan, difficulty, rand, gentle): { ghosts: Ghost[]; tray: string[] }
ghostPos(g, p) = (p - g.at) / g.travel     // 0 far end, 1 at the house
strike(setup, state, lane, item, p)        // 'banished' | 'wrong' | 'decoy' | 'empty'
settle(setup, state, p)                    // ghosts at the house get in
tally(setup, state)                        // { total, banished, through }

// core/grab.ts
setupGrab(plan, difficulty, rand, gentle): { floaters, slots, seconds, critical, high }
visibleAt(setup, grabbed, t), floaterView(f, t)
grab(setup, state, key, t)                 // 'ok' | 'full' | 'gone' | 'again'
scoreGrab(setup, state)
```

Settings (game assumptions): Defense ghosts 6 / 9 / 12, lane time 16% / 12% / 9% of the run; Grab & Go 40 / 34 / 28 s, items last 4.2 / 3.2 / 2.5 s, bag 12 / 9 / 7 slots (never below must-haves + 2).

The six old surprise events became ghosts; their art and "bad" text show when a ghost gets in.

## Correctness properties (`tests/property/defense-grab.property.test.ts`)

1. Each ghost kind has exactly one counter, never a decoy.
2. The tray holds every counter needed; every must-have gets a ghost.
3. Ghosts arrive in order inside the run; a lane never gets a second ghost before the first is halfway.
4. Only the matching item banishes.
5. Every ghost ends exactly once.
6. Ghosts only move toward the house.
7. On Easy a slow defender stops every ghost.
8. Every must-have floats past; the bag fits them all.
9. Never more than a handful float at once.
10. The bag never overflows or doubles up; the score stays in 0..100.
11. Grabbing every must-have is a full must-have score.
12. Same seed, same run.
13. Pacing: 75% of the run before landfall.
