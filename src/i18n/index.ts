import { en, type Dict } from './en'
import { es } from './es'
import { fr } from './fr'
import { nl } from './nl'
import type { Lang } from '../core/types'

export type Key = keyof Dict
export const DICTS: Record<Lang, Dict> = { en, es, fr, nl }
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'nl', label: 'Nederlands' },
]

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  const raw = DICTS[lang][key] ?? en[key] ?? key
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw
}

export function detectLang(): Lang {
  const n = (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2)
  return (['en', 'es', 'fr', 'nl'] as const).find((l) => l === n) ?? 'en'
}
