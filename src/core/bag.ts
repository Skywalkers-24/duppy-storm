import { DECOYS, shuffle, type Difficulty } from './game'
import type { Plan } from './types'

/**
 * Duppy's Bag: a packing puzzle. Every item has a shape; the bag is a small grid.
 * Not everything fits, so the player has to choose what matters most.
 */

export interface BagSettings {
  cols: number
  rows: number
  /** Seconds until the storm arrives; the gentle mode has no timer. */
  seconds: number
  decoys: number
}

export const BAG_SETTINGS: Record<Difficulty, BagSettings> = {
  easy: { cols: 5, rows: 4, seconds: 90, decoys: 2 },
  normal: { cols: 4, rows: 4, seconds: 60, decoys: 4 },
  hard: { cols: 4, rows: 3, seconds: 40, decoys: 6 },
}

/** Width x height in bag cells. Unlisted items are 1 x 1. */
const SHAPES: Record<string, [number, number]> = {
  water: [2, 2],
  food: [2, 1],
  flashlights: [1, 2],
  radio: [2, 1],
  sanitation: [2, 1],
  blankets: [2, 2],
  clothes: [2, 1],
  baby_supplies: [2, 1],
  pet_food: [2, 1],
  pet_carrier: [2, 2],
  cold_chain: [2, 1],
  mobility_backup: [1, 2],
  fire_extinguisher: [1, 2],
  tv: [2, 2],
  game_console: [2, 1],
  glass_vase: [1, 2],
  garden_hose: [2, 2],
}

const VALUE = { critical: 10, high: 6, normal: 3 } as const
export const DECOY_PENALTY = 4

export interface BagItem {
  id: string
  kind: 'kit' | 'decoy'
  w: number
  h: number
  value: number
  critical: boolean
}

export interface Placement {
  id: string
  x: number
  y: number
  rotated: boolean
}

export const sizeOf = (item: BagItem, rotated: boolean) => (rotated ? { w: item.h, h: item.w } : { w: item.w, h: item.h })

/** The items offered for this household: all kit items plus decoys, in a shuffled order. */
export function bagItems(plan: Plan, difficulty: Difficulty, rand: () => number): BagItem[] {
  const kit = plan.kit.map((k) => {
    const [w, h] = SHAPES[k.id] ?? [1, 1]
    return { id: k.id, kind: 'kit' as const, w, h, value: VALUE[k.priority], critical: k.priority === 'critical' }
  })
  const decoys = shuffle(DECOYS, rand)
    .slice(0, BAG_SETTINGS[difficulty].decoys)
    .map((id) => {
      const [w, h] = SHAPES[id] ?? [1, 1]
      return { id, kind: 'decoy' as const, w, h, value: 0, critical: false }
    })
  return shuffle([...kit, ...decoys], rand)
}

/** Cells covered by a placement. */
export function cellsOf(item: BagItem, p: Placement): [number, number][] {
  const { w, h } = sizeOf(item, p.rotated)
  const out: [number, number][] = []
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([p.x + dx, p.y + dy])
  return out
}

/** True when the item fits inside the bag at (x, y) without touching another item. */
export function canPlace(items: readonly BagItem[], placed: readonly Placement[], cols: number, rows: number, id: string, x: number, y: number, rotated: boolean): boolean {
  const item = items.find((i) => i.id === id)
  if (!item || placed.some((p) => p.id === id)) return false
  const { w, h } = sizeOf(item, rotated)
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + w > cols || y + h > rows) return false
  const taken = new Set(placed.flatMap((p) => cellsOf(items.find((i) => i.id === p.id) as BagItem, p).map(([a, b]) => `${a},${b}`)))
  return cellsOf(item, { id, x, y, rotated }).every(([a, b]) => !taken.has(`${a},${b}`))
}

/** Which item (if any) covers each cell, row by row. */
export function occupancy(items: readonly BagItem[], placed: readonly Placement[], cols: number, rows: number): (string | null)[][] {
  const grid: (string | null)[][] = Array.from({ length: rows }, () => new Array<string | null>(cols).fill(null))
  for (const p of placed) {
    const item = items.find((i) => i.id === p.id)
    if (item) for (const [a, b] of cellsOf(item, p)) if (grid[b]?.[a] === null) grid[b][a] = p.id
  }
  return grid
}

/**
 * An upper bound on the value any packing can reach: the best items by value per cell until the bag
 * area is used (a fractional knapsack over area). Real packings can only do as well or worse,
 * so the score never goes above 100.
 */
export function valueBound(items: readonly BagItem[], cols: number, rows: number): number {
  let area = cols * rows
  let total = 0
  for (const it of [...items].filter((i) => i.value > 0).sort((a, b) => b.value / (b.w * b.h) - a.value / (a.w * a.h))) {
    const size = it.w * it.h
    if (area <= 0) break
    const take = Math.min(1, area / size)
    total += it.value * take
    area -= size * take
  }
  return total
}

export interface BagResult {
  value: number
  bound: number
  score: number
  criticalPacked: number
  criticalTotal: number
  decoysPacked: number
  cellsUsed: number
  cellsTotal: number
  missingCritical: string[]
}

export function scoreBag(items: readonly BagItem[], placed: readonly Placement[], cols: number, rows: number): BagResult {
  const inBag = placed.map((p) => items.find((i) => i.id === p.id)).filter((i): i is BagItem => !!i)
  const decoysPacked = inBag.filter((i) => i.kind === 'decoy').length
  const value = inBag.reduce((s, i) => s + i.value, 0) - DECOY_PENALTY * decoysPacked
  const bound = valueBound(items, cols, rows)
  const critical = items.filter((i) => i.critical)
  const packedIds = new Set(inBag.map((i) => i.id))
  return {
    value,
    bound,
    score: bound <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((100 * value) / bound))),
    criticalPacked: critical.filter((i) => packedIds.has(i.id)).length,
    criticalTotal: critical.length,
    decoysPacked,
    cellsUsed: inBag.reduce((s, i) => s + i.w * i.h, 0),
    cellsTotal: cols * rows,
    missingCritical: critical.filter((i) => !packedIds.has(i.id)).map((i) => i.id),
  }
}
