import type { Stage } from '../core/types'
import { LUCIDE_KIT, kitFileName } from './kit-icons'

/** All art lives in public/img (built by `make images` from the original pack). BASE_URL keeps it working under /duppy-storm/. */
const BASE = import.meta.env.BASE_URL
export const img = (file: string) => `${BASE}img/${file}`

/** Responsive scene: 960 px (precached for offline) and 1600 px (cached on first use). */
export const scene = (name: 'hero-calm' | 'hero-haunted' | 'hero-sunrise') => ({
  src: img(`${name}-960.webp`),
  srcSet: `${img(`${name}-960.webp`)} 960w, ${img(`${name}-1600.webp`)} 1600w`,
})

/** Painted icon for a kit item, or null when the item uses a Lucide icon (see KitIcon). */
export const kitIcon = (id: string): string | null => (LUCIDE_KIT.has(id) ? null : img(kitFileName(id)))

export const mascotFor = (stage: Stage) =>
  img(stage === 'calm' || stage === 'uneasy' ? 'duppy-calm.webp' : stage === 'dread' ? 'duppy-warning.webp' : 'duppy-scary.webp')
