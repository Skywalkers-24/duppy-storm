/**
 * Kit items that have no painted icon yet use a Lucide icon instead.
 * Plain module (no import.meta), so tests can import it.
 */
export const LUCIDE_KIT = new Set<string>()
export const KIT_FILE: Record<string, string> = { mobility_backup: 'mobility' }
export const kitFileName = (id: string) => `kit-${(KIT_FILE[id] ?? id).replace(/_/g, '-')}.webp`
