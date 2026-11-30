import { CookingPot, FireExtinguisher, Flame, Glasses, Laptop, NotebookPen, Package, Droplets, Snowflake, Utensils, type LucideIcon } from 'lucide-react'
import { img, kitIcon } from '../assets'

const LUCIDE: Record<string, LucideIcon> = {
  hygiene: Droplets,
  spare_glasses: Glasses,
  mess_kit: Utensils,
  fire_extinguisher: FireExtinguisher,
  paper_pencil: NotebookPen,
}

/** Painted icon when one exists, otherwise a matching Lucide icon. Decorative: the item name is always shown as text. */
export function KitIcon({ id, size, className }: { id: string; size: number; className?: string }) {
  const src = kitIcon(id)
  if (src) return <img className={className} src={src} alt="" width={size} height={size} loading="lazy" />
  const Icon = LUCIDE[id] ?? Package
  return (
    <span className={`${className ?? ''} lucide-kit`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.62)} strokeWidth={1.8} />
    </span>
  )
}

/** Decoys without painted art (the tempting trade-offs) use a Lucide icon. */
const DECOY_LUCIDE: Record<string, LucideIcon> = {
  laptop: Laptop,
  frozen_food: Snowflake,
  candles: Flame,
  charcoal_grill: CookingPot,
}

export function DecoyIcon({ id, size, className }: { id: string; size: number; className?: string }) {
  const Icon = DECOY_LUCIDE[id]
  if (!Icon) return <img className={className} src={img(`decoy-${id.replace(/_/g, '-')}.webp`)} alt="" width={size} height={size} loading="lazy" />
  return (
    <span className={`${className ?? ''} lucide-kit`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.62)} strokeWidth={1.8} />
    </span>
  )
}
