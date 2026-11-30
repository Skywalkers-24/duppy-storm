import { shuffle, type Difficulty } from './game'

/**
 * Flood Run: get your family from home to the shelter while the sea floods the village.
 * Water spreads from the coast; low roads flood first. Stepping into water ends the run:
 * "Turn around, don't drown" (Ready.gov: six inches of moving water can knock you down).
 *
 * The flood is precomputed: each road tile gets the tick at which water reaches it
 * (a Dijkstra flood-fill from the coast where low ground costs less). That makes it
 * deterministic, fair and testable: water only ever rises, and every map is winnable.
 */

export type Tile = 'road' | 'house' | 'home' | 'shelter' | 'neighbour' | 'sea' | 'hazard'

/** Things lying in the street that you can grab on the way (a bonus that may cost a detour). */
export const PICKUPS = ['water', 'flashlight', 'first_aid', 'radio'] as const
export type PickupId = (typeof PICKUPS)[number]
export const PICKUP_EMOJI: Record<PickupId, string> = { water: '💧', flashlight: '🔦', first_aid: '🩹', radio: '📻' }
export interface Pickup {
  x: number
  y: number
  id: PickupId
}

export interface FloodSettings {
  size: number
  /** Milliseconds per flood tick. */
  tickMs: number
  /** Extra ticks of slack the player gets over the tightest safe route. */
  slack: number
  /** Streets blocked by a downed power line or a fallen tree. */
  hazards: number
  pickups: number
  /** Ticks of head start before the water starts to rise anywhere on land. */
  grace: number
}

export const FLOOD_SETTINGS: Record<Difficulty, FloodSettings> = {
  easy: { size: 9, tickMs: 1800, slack: 12, hazards: 1, pickups: 3, grace: 8 },
  normal: { size: 11, tickMs: 1300, slack: 8, hazards: 2, pickups: 3, grace: 6 },
  hard: { size: 13, tickMs: 1000, slack: 5, hazards: 3, pickups: 4, grace: 4 },
}

export interface FloodMap {
  size: number
  tiles: Tile[][]
  /** Ground height 0 (low) to 3 (high). Low roads flood first. */
  height: number[][]
  /** Tick at which water reaches each tile (Infinity: never). */
  floodAt: number[][]
  home: [number, number]
  shelter: [number, number]
  neighbour: [number, number] | null
  pickups: Pickup[]
  /** Fewest steps from home to the shelter that stay dry. */
  bestSteps: number
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const inside = (n: number, x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n
export const walkable = (t: Tile) => t === 'road' || t === 'home' || t === 'shelter' || t === 'neighbour'

/** Dijkstra from the sea row: entering a tile costs 1 + 2 x its height, so water finds low ground first. */
function computeFlood(tiles: Tile[][], height: number[][]): number[][] {
  const n = tiles.length
  const dist = tiles.map((row) => row.map(() => Infinity))
  const queue: [number, number, number][] = []
  for (let x = 0; x < n; x++) if (tiles[n - 1][x] === 'sea') {
    dist[n - 1][x] = 0
    queue.push([0, x, n - 1])
  }
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0])
    const [d, x, y] = queue.shift() as [number, number, number]
    if (d > dist[y][x]) continue
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy
      if (!inside(n, nx, ny) || tiles[ny][nx] === 'house' || tiles[ny][nx] === 'shelter') continue
      const nd = d + 1 + 2 * height[ny][nx]
      if (nd < dist[ny][nx]) {
        dist[ny][nx] = nd
        queue.push([nd, nx, ny])
      }
    }
  }
  return dist
}

/**
 * Fewest steps from `from` to `to` such that the player (one step per tick) is always on a dry tile:
 * arriving at a tile on step k needs k < floodAt. Returns Infinity when there is no safe route.
 */
export function safeSteps(map: Pick<FloodMap, 'size' | 'tiles' | 'floodAt'>, from: [number, number], to: [number, number], startTick = 0): number {
  const n = map.size
  const seen = map.tiles.map((row) => row.map(() => false))
  let frontier: [number, number][] = [from]
  seen[from[1]][from[0]] = true
  for (let step = 0; frontier.length; step++) {
    const next: [number, number][] = []
    for (const [x, y] of frontier) {
      if (x === to[0] && y === to[1]) return step
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy
        if (!inside(n, nx, ny) || seen[ny][nx] || !walkable(map.tiles[ny][nx])) continue
        if (startTick + step + 1 >= map.floodAt[ny][nx]) continue
        seen[ny][nx] = true
        next.push([nx, ny])
      }
    }
    frontier = next
  }
  return Infinity
}

/** Build a winnable village. Tries seeds from `rand` until the shelter can be reached with the given slack. */
export function buildFloodMap(difficulty: Difficulty, rand: () => number): FloodMap {
  const { size: n, slack, hazards, pickups: pickupCount, grace } = FLOOD_SETTINGS[difficulty]
  for (let attempt = 0; attempt < 200; attempt++) {
    const tiles: Tile[][] = Array.from({ length: n }, (_, y) =>
      Array.from({ length: n }, (_, x): Tile => {
        if (y === n - 1) return 'sea'
        // A lattice of roads with houses in the blocks, plus a few random gaps and shortcuts.
        const onRoad = x % 2 === 0 || y % 2 === 0
        if (onRoad) return rand() < 0.12 ? 'house' : 'road'
        return rand() < 0.15 ? 'road' : 'house'
      }),
    )
    // Low ground near the sea and in random dips (tempting shortcuts that flood first).
    const height = tiles.map((row, y) =>
      row.map(() => {
        const base = Math.min(3, Math.floor(((n - 2 - y) / (n - 2)) * 4))
        return Math.max(0, Math.min(3, base + (rand() < 0.2 ? -2 : 0) + (rand() < 0.15 ? 1 : 0)))
      }),
    )
    const roads: [number, number][] = []
    tiles.forEach((row, y) => row.forEach((t, x) => t === 'road' && roads.push([x, y])))
    const low = roads.filter(([, y]) => y >= n - 3)
    const high = roads.filter(([, y]) => y <= 1)
    if (!low.length || !high.length) continue
    const home = low[Math.floor(rand() * low.length)]
    const shelter = high[Math.floor(rand() * high.length)]
    tiles[home[1]][home[0]] = 'home'
    tiles[shelter[1]][shelter[0]] = 'shelter'
    height[shelter[1]][shelter[0]] = 3
    // Downed power lines and fallen trees block a few streets (water still flows past them).
    const spots = roads.filter(([x, y]) => Math.abs(x - home[0]) + Math.abs(y - home[1]) > 1 && Math.abs(x - shelter[0]) + Math.abs(y - shelter[1]) > 1)
    for (const [x, y] of shuffle(spots, rand).slice(0, hazards)) tiles[y][x] = 'hazard'
    const floodAt0 = computeFlood(tiles, height)
    // Stretch the flood so the best route has exactly `slack` spare ticks.
    const raw = safeSteps({ size: n, tiles, floodAt: floodAt0.map((r) => r.map((v) => v * 10)) }, home, shelter)
    if (!Number.isFinite(raw) || raw < n - 1) continue
    let lo = 0.2, hi = 6
    const route = (k: number) => safeSteps({ size: n, tiles, floodAt: floodAt0.map((r) => r.map((v) => v * k)) }, home, shelter)
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2
      if (Number.isFinite(route(mid))) hi = mid
      else lo = mid
    }
    const scale = hi * (1 + slack / Math.max(1, raw))
    const floodAt = floodAt0.map((r) => r.map((v) => (Number.isFinite(v) ? Math.ceil(v * scale) + (v > 0 ? grace : 0) : Infinity)))
    floodAt[home[1]][home[0]] = Math.max(floodAt[home[1]][home[0]], 3)
    const bestSteps = safeSteps({ size: n, tiles, floodAt }, home, shelter)
    if (!Number.isFinite(bestSteps)) continue
    // An older neighbour near the route who needs a knock on the door (optional bonus).
    const reach = (x: number, y: number) => Number.isFinite(safeSteps({ size: n, tiles, floodAt }, home, [x, y]))
    const near = roads.filter(([x, y]) => tiles[y][x] === 'road' && floodAt[y][x] > bestSteps + 4 && reach(x, y))
    const neighbour = near.length ? near[Math.floor(rand() * near.length)] : null
    if (neighbour) tiles[neighbour[1]][neighbour[0]] = 'neighbour'
    const free = shuffle(near.filter(([x, y]) => tiles[y][x] === 'road' && floodAt[y][x] > bestSteps + 2), rand).slice(0, pickupCount)
    const pickups = free.map(([x, y], i) => ({ x, y, id: PICKUPS[i % PICKUPS.length] }))
    return { size: n, tiles, height, floodAt, home, shelter, neighbour, pickups, bestSteps }
  }
  throw new Error('could not build a flood map')
}

export const isFlooded = (map: FloodMap, x: number, y: number, tick: number) => map.tiles[y][x] === 'sea' || tick >= map.floodAt[y][x]

export interface FloodResult {
  reached: boolean
  drowned: boolean
  steps: number
  helpedNeighbour: boolean
  score: number
  parts: { shelter: number; supplies: number; neighbour: number }
}

/** Points for each goal. Full marks means: reach the shelter, grab every supply, and check on the neighbour. */
export const FLOOD_POINTS = { shelter: 50, supplies: 30, neighbour: 20 } as const

/**
 * Reaching the shelter is worth 50, supplies share 30, checking on the neighbour 20.
 * Steps cost nothing: the rising water is the only clock, so detours are a gamble, not a penalty.
 * When a map has no neighbour, those 20 points go to reaching the shelter. 0 if the water got you.
 */
export function scoreFlood(map: FloodMap, r: { reached: boolean; drowned: boolean; steps: number; helpedNeighbour: boolean; pickups?: number }): FloodResult {
  const none = { shelter: 0, supplies: 0, neighbour: 0 }
  if (!r.reached || r.drowned) return { ...r, score: 0, parts: none }
  const total = map.pickups.length
  const got = Math.max(0, Math.min(total, Math.floor(r.pickups ?? 0)))
  const shelter = FLOOD_POINTS.shelter + (map.neighbour ? 0 : FLOOD_POINTS.neighbour)
  const supplies = total === 0 ? FLOOD_POINTS.supplies : Math.round((FLOOD_POINTS.supplies * got) / total)
  const neighbour = map.neighbour && r.helpedNeighbour ? FLOOD_POINTS.neighbour : 0
  const parts = { shelter, supplies, neighbour }
  return { ...r, score: shelter + supplies + neighbour, parts }
}

/**
 * Floodwater depth in cm on a square at this tick: 0 while dry, then 15 cm more each tick, up to 120 cm.
 * 15 cm (six inches) of moving water can knock an adult down; 30 cm (one foot) can carry a car away (Ready.gov).
 */
export function depthCm(map: FloodMap, x: number, y: number, tick: number): number {
  if (map.tiles[y]?.[x] === 'sea') return 120
  const at = map.floodAt[y]?.[x] ?? Infinity
  if (!Number.isFinite(at) || tick < at) return 0
  return Math.min(120, 15 * (Math.floor(tick - at) + 1))
}

/** Water reaches this dry square within `ticks` ticks. */
export const risingSoon = (map: FloodMap, x: number, y: number, tick: number, ticks = 2) => {
  const at = map.floodAt[y]?.[x] ?? Infinity
  return Number.isFinite(at) && tick < at && at - tick <= ticks
}

/**
 * Shortest path over streets that are dry right now (tap-to-walk). Returns the squares to step on,
 * not including `from`; empty when the target cannot be reached on dry ground.
 */
export function pathTo(map: FloodMap, from: [number, number], to: [number, number], tick: number): [number, number][] {
  const n = map.size
  if (!inside(n, to[0], to[1]) || !walkable(map.tiles[to[1]][to[0]])) return []
  const prev = new Map<string, string>()
  const key = (x: number, y: number) => `${x},${y}`
  const start = key(from[0], from[1])
  prev.set(start, '')
  let frontier: [number, number][] = [from]
  while (frontier.length) {
    const next: [number, number][] = []
    for (const [x, y] of frontier) {
      if (x === to[0] && y === to[1]) {
        const out: [number, number][] = []
        let k = key(x, y)
        while (k !== start) {
          const [a, b] = k.split(',').map(Number)
          out.unshift([a, b])
          k = prev.get(k) as string
        }
        return out
      }
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy
        if (!inside(n, nx, ny) || prev.has(key(nx, ny)) || !walkable(map.tiles[ny][nx])) continue
        if (map.tiles[ny][nx] !== 'shelter' && isFlooded(map, nx, ny, tick)) continue
        prev.set(key(nx, ny), key(x, y))
        next.push([nx, ny])
      }
    }
    frontier = next
  }
  return []
}

export type SquareWord = 'edge' | 'street' | 'water' | 'rising' | 'blocked' | 'house' | 'home' | 'shelter' | 'neighbour' | 'supply' | 'sea'

/**
 * What a screen reader hears about one square next to the player. The map is drawn, not read,
 * so this text is how a blind player finds the way. Water always wins over anything else on the square.
 */
export function describeSquare(map: FloodMap, x: number, y: number, tick: number, taken: readonly PickupId[] = []): { word: SquareWord; cm?: number } {
  if (!inside(map.size, x, y)) return { word: 'edge' }
  const tile = map.tiles[y][x]
  if (tile === 'sea') return { word: 'sea' }
  if (tile === 'hazard') return { word: 'blocked' }
  if (tile === 'house') return { word: 'house' }
  if (tile === 'shelter') return { word: 'shelter' }
  if (isFlooded(map, x, y, tick)) return { word: 'water', cm: depthCm(map, x, y, tick) }
  if (tile === 'neighbour') return { word: 'neighbour' }
  if (tile === 'home') return { word: 'home' }
  if (map.pickups.some((p) => p.x === x && p.y === y && !taken.includes(p.id))) return { word: 'supply' }
  if (risingSoon(map, x, y, tick)) return { word: 'rising' }
  return { word: 'street' }
}
