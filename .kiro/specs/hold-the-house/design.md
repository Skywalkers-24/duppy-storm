# Design: Hold the House

## Overview

```
Replay.tsx (left, unchanged)                     HouseBoard.tsx (right, new)
  map · HUD · meters · choice cards · radio        workers row · task groups · night report
        │                                                   │
        └──── storm hours (sample(replay, pace(p))) ───────▶│
                                                            ▼
                                   core/house.ts (pure, seeded, property-tested)
                                   setupHouse → startTask / stopTask → advance → provided / boosts / nightReport
                                                            │
                         packed kit ids + meter boosts ─────┘──▶ core/night.ts meters() · events · score
```

## Components and interfaces

```ts
// core/house.ts
type WorkerKind = 'adult' | 'older' | 'child'
interface Worker { id: string; kind: WorkerKind; speed: number }
type Effort = 'light' | 'normal' | 'heavy'
type LockKind = 'shop' | 'outdoor' | 'water' | 'power'
interface HouseTask {
  id: string
  hours: number              // work-hours at speed 1, already scaled to the storm and difficulty
  effort: Effort
  lock: LockKind | null
  gives: string[]            // kit ids
  boost: Partial<Meters>     // non-negative
  critical: boolean
  home: boolean              // protects the house (closes on evacuation)
  trap: boolean
}
interface HouseSetup { workers: Worker[]; tasks: HouseTask[]; windowHours: number }
interface Job { task: string; worker: string; progress: number }   // progress 0..1
interface HouseState { jobs: Job[]; done: string[]; failed: string[]; progress: Record<string, number> }

LOCK_HOURS: Record<LockKind, number>          // shop 24, water 10, outdoor 12, power 6 (game assumptions)
setupHouse(plan, profile, difficulty, windowHours, rand): HouseSetup
queueFactor(task, hours): number               // >= 1, non-increasing in hours
startTask(setup, state, id, hours): { state, error?: 'busy' | 'locked' | 'done' | 'evacuated' }
stopTask(state, id): HouseState
advance(setup, state, fromHours, toHours): { state, finished: string[], failed: string[] }
isLocked(task, hours): boolean
provided(setup, state): string[]               // kit ids from done tasks
boosts(setup, state): Partial<Meters>
nightReport(setup, state, profile, shelter): { id: string; ok: boolean }[]

// core/storm.ts
pace(replay, progress): number                 // replay progress -> time progress; 75% before closest
```

`advance` is exact, not frame-stepped: for each job it computes the storm hour at which the work would finish (`from - remaining / speed`) and compares it with the end of the step and the task's lock. A background tab that jumps 10 hours gives the same result as 600 small frames.

## Task catalogue (base work-hours at a 48 h window, Normal)

| id | effort | lock | gives / boost | source |
|---|---|---|---|---|
| shop_food | normal | shop | food, can_opener, mess_kit | Ready.gov kit |
| fill_water | light | water | water | Ready.gov kit (water) |
| hardware | normal | shop | flashlights, batteries, plastic_tape, matches, whistle, wrench, fire_extinguisher | Ready.gov kit |
| pharmacy | normal | shop | first_aid, sanitation, hygiene, dust_masks, spare_glasses, medicine, cold_chain | Ready.gov hurricanes (medication) |
| cash | normal | power | cash | Ready.gov kit (cash) |
| charge | light | power | power_bank | Ready.gov hurricanes ("get tech ready") |
| radio | light | — | radio | Ready.gov kit |
| bedding | light | — | blankets, clothes, maps, paper_pencil | Ready.gov kit |
| documents | light | — | morale +6 | Ready.gov hurricanes (documents) |
| shutters | heavy | outdoor | shelter +14 | Ready.gov hurricanes ("consider hurricane shutters") |
| outdoor | normal | outdoor | shelter +6 | Ready.gov hurricanes ("bring in outside furniture") |
| drains | normal | outdoor | shelter +5 | Ready.gov hurricanes ("de-clutter drains and gutters") |
| safe_room | light | — | shelter +8 | Ready.gov hurricanes (interior room) |
| neighbour | light | — | morale +10 | Ready.gov hurricanes (help your neighborhood) |
| baby / pets / mobility / fuel | normal | shop | baby_supplies / pet items / mobility_backup / — | plan rules |
| traps: frozen_food, candles, charcoal_grill, laptop | various | various | nothing | Ready.gov power outages |

Difficulty factors: Easy 0.55, Normal 0.95, Duppy 1.25. Work also scales with the storm window (1 at 48 h) and with the speed of the people allowed to do each job. Tuned with a bot that plays must-haves first: on Normal it just finishes every useful job if it never touches a trap; on Duppy it cannot. Traps: Easy 1, Normal 3, Duppy 4.

## Correctness properties

1. **One job per worker**: after any sequence of starts, stops and advances, no worker appears in two jobs.
2. **Locks hold**: no task is ever done if its work could only finish after its lock hour; a job running when its lock passes ends in `failed`.
3. **Advance is step-independent**: advancing from A to C in one step equals advancing A to B then B to C.
4. **Progress only rises** for a job that keeps running, and stays in 0..1.
5. **Earlier is never slower**: `queueFactor` is >= 1 and never larger for an earlier start.
6. **Easy is winnable**: for every household and every storm window from 40 to 90 hours, starting critical tasks earliest-lock-first finishes every critical task on Easy.
7. **Boosts never hurt**: meters with boosts are >= meters without.
8. **Deterministic**: the same seed, household, difficulty and window give the same setup.
9. **Pacing**: `pace` maps 0 to 0 and 1 to 1, is non-decreasing, and reaches closest approach at 0.75.

## Error handling

Starting a task returns a reason instead of throwing: `busy`, `locked`, `done`, `evacuated`. The UI shows it in the board's status line.

## Testing

- `tests/property/house.property.test.ts`: properties 1 to 9.
- `tests/e2e/games.spec.ts`: start a task, watch a worker go busy, see it finish, see a task lock, see the night report.
- Existing Long Night e2e tests move from the packing grid to tasks.
