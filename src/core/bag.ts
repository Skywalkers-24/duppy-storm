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
  /** Most weight one adult can carry on foot to a shelter, in kg. */
  maxKg: number
}

export const BAG_SETTINGS: Record<Difficulty, BagSettings> = {
  easy: { cols: 5, rows: 4, seconds: 90, decoys: 2, maxKg: 15 },
  normal: { cols: 4, rows: 4, seconds: 60, decoys: 4, maxKg: 12 },
  hard: { cols: 4, rows: 3, seconds: 40, decoys: 6, maxKg: 9 },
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

/**
 * Rough real weights in kg of what goes in a go bag (1 L of water weighs 1 kg). The bag version of each
 * item is what one person can carry: water is a 6 L pack, food is three days of cans.
 */
export const WEIGHT_KG: Record<string, number> = {
  water: 6, food: 3, can_opener: 0.2, first_aid: 0.8, sanitation: 1, dust_masks: 0.1, flashlights: 0.5, batteries: 0.4,
  radio: 0.6, power_bank: 0.4, whistle: 0.05, plastic_tape: 0.8, wrench: 0.4, matches: 0.05, cash: 0.05, maps: 0.1,
  blankets: 1.5, clothes: 1.5, hygiene: 0.8, spare_glasses: 0.1, mess_kit: 0.6, fire_extinguisher: 2.5, paper_pencil: 0.1,
  medicine: 0.3, cold_chain: 1.5, baby_supplies: 2, pet_food: 2, pet_water: 3, pet_carrier: 2, mobility_backup: 2,
  tv: 9, game_console: 2.5, perfume: 0.3, glass_vase: 1.5, garden_hose: 3, hair_dryer: 0.8, laptop: 2, frozen_food: 3,
  candles: 0.6, charcoal_grill: 5,
}
export const weightOf = (id: string) => WEIGHT_KG[id] ?? 0.5

const VALUE = { critical: 10, high: 6, normal: 3 } as const
export const DECOY_PENALTY = 4

export interface BagItem {
  id: string
  kind: 'kit' | 'decoy'
  w: number
  h: number
  value: number
  critical: boolean
  kg: number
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
    return { id: k.id, kind: 'kit' as const, w, h, value: VALUE[k.priority], critical: k.priority === 'critical', kg: weightOf(k.id) }
  })
  const decoys = shuffle(DECOYS, rand)
    .slice(0, BAG_SETTINGS[difficulty].decoys)
    .map((id) => {
      const [w, h] = SHAPES[id] ?? [1, 1]
      return { id, kind: 'decoy' as const, w, h, value: 0, critical: false, kg: weightOf(id) }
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
export function valueBound(items: readonly BagItem[], cols: number, rows: number, maxKg = Infinity): number {
  // Two upper bounds, one for space and one for weight. The smaller one still bounds every real packing.
  const fractional = (cap: number, size: (i: BagItem) => number) => {
    let left = cap
    let total = 0
    for (const it of [...items].filter((i) => i.value > 0).sort((a, b) => b.value / size(b) - a.value / size(a))) {
      if (left <= 0) break
      const take = Math.min(1, left / size(it))
      total += it.value * take
      left -= size(it) * take
    }
    return total
  }
  const byArea = fractional(cols * rows, (i) => i.w * i.h)
  return Number.isFinite(maxKg) ? Math.min(byArea, fractional(maxKg, (i) => Math.max(0.01, i.kg))) : byArea
}

/**
 * The bag for this household: never too small or too light for the must-haves, so packing all of them
 * is always possible (they may still be hard to fit). Extra rows and kilos only appear when needed.
 */
export function bagSettingsFor(plan: Plan, difficulty: Difficulty): BagSettings {
  const base = BAG_SETTINGS[difficulty]
  const critical = plan.kit.filter((k) => k.priority === 'critical')
  const cells = critical.reduce((n, k) => n + (SHAPES[k.id] ?? [1, 1])[0] * (SHAPES[k.id] ?? [1, 1])[1], 0)
  const kg = critical.reduce((n, k) => n + weightOf(k.id), 0)
  return { ...base, rows: Math.max(base.rows, Math.ceil((cells + 1) / base.cols)), maxKg: Math.max(base.maxKg, Math.ceil(kg)) }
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

export function scoreBag(items: readonly BagItem[], placed: readonly Placement[], cols: number, rows: number, maxKg = Infinity): BagResult {
  const inBag = placed.map((p) => items.find((i) => i.id === p.id)).filter((i): i is BagItem => !!i)
  const decoysPacked = inBag.filter((i) => i.kind === 'decoy').length
  const value = inBag.reduce((s, i) => s + i.value, 0) - DECOY_PENALTY * decoysPacked
  const bound = valueBound(items, cols, rows, maxKg)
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

/** Total weight of what is in the bag, in kg (one decimal). */
export function bagKg(items: readonly BagItem[], placed: readonly Placement[]): number {
  const kg = placed.reduce((s, p) => s + (items.find((i) => i.id === p.id)?.kg ?? 0), 0)
  return Math.round(kg * 10) / 10
}

/** True when adding this item keeps the bag light enough to carry. */
export const fitsWeight = (items: readonly BagItem[], placed: readonly Placement[], id: string, maxKg: number) =>
  placed.reduce((s, p) => s + (items.find((i) => i.id === p.id)?.kg ?? 0), 0) + (items.find((i) => i.id === id)?.kg ?? 0) <= maxKg + 1e-9
