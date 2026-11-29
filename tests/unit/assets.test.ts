import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { generatePlan, DEFAULT_PROFILE } from '../../src/core/plan'
import { LUCIDE_KIT, kitFileName } from '../../src/ui/kit-icons'

describe('art assets', () => {
  it('has a painted icon or a Lucide fallback for every kit item any household can get', () => {
    const everything = generatePlan({ ...DEFAULT_PROFILE, babies: 1, pets: 1, olderAdults: 1, medicalNeeds: true, mobilityNeeds: true })
    for (const k of everything.kit) {
      const ok = LUCIDE_KIT.has(k.id) || existsSync(`public/img/${kitFileName(k.id)}`)
      expect(ok, k.id).toBe(true)
    }
  })
  it('has every scene, mascot, icon and social image', () => {
    const files = [
      ...['hero-calm', 'hero-haunted', 'hero-sunrise'].flatMap((h) => [`public/img/${h}-960.webp`, `public/img/${h}-1600.webp`]),
      'public/img/duppy-calm.webp', 'public/img/duppy-warning.webp', 'public/img/duppy-scary.webp',
      'public/img/survived.webp', 'public/img/found-the-gaps.webp', 'public/img/logo-mark.webp', 'public/img/kit-documents.webp',
      'public/img/share-card-bg.jpg', 'public/og-image.jpg',
      'public/icons/icon-192.png', 'public/icons/icon-512.png', 'public/icons/apple-touch-icon.png', 'public/icons/favicon-64.png',
    ]
    for (const f of files) expect(existsSync(f), f).toBe(true)
  })
})
