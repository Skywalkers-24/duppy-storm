import { FireExtinguisher, Glasses, NotebookPen, Package, Droplets, Utensils, type LucideIcon } from 'lucide-react'
import { kitIcon } from '../assets'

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
