import { FireExtinguisher, Glasses, NotebookPen, Package, Droplets, Utensils, type LucideIcon } from 'lucide-react'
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
  if (src) return <img className={className} src={src} alt="" width={size} height={size} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
  const Icon = LUCIDE[id] ?? Package
  return (
    <span className={`${className ?? ''} lucide-kit`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.62)} strokeWidth={1.8} />
    </span>
  )
}

/** Decoys without painted art use a colour emoji, which sits closer to the painted icons than a line icon. */
const DECOY_EMOJI: Record<string, string> = {
  laptop: '💻',
  frozen_food: '🧊',
  candles: '🕯️',
  charcoal_grill: '🔥',
}

export function DecoyIcon({ id, size, className }: { id: string; size: number; className?: string }) {
  const emoji = DECOY_EMOJI[id]
  if (!emoji) return <img className={className} src={img(`decoy-${id.replace(/_/g, '-')}.webp`)} alt="" width={size} height={size} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
  return (
    <span className={`${className ?? ''} emoji-icon`} style={className ? undefined : { width: size, height: size, fontSize: Math.round(size * 0.72) }} aria-hidden="true">
      {emoji}
    </span>
  )
}
