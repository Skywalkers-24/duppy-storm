import { ladder } from '../core/night'
import type { Storm } from '../core/types'

const modules = import.meta.glob<Storm>('./storms/al*.json', { eager: true, import: 'default' })

/** Real best-track data from NOAA NHC HURDAT2, built by scripts/build_storms.py. */
export const STORMS: Storm[] = Object.values(modules).sort((a, b) => a.year - b.year)

export const getStorm = (id: string): Storm | undefined => STORMS.find((s) => s.id === id)
/** The storm ladder: weakest to strongest peak wind. */
export const RUNGS: Storm[] = ladder(STORMS)
