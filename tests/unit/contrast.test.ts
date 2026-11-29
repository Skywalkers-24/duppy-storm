import { describe, expect, it } from 'vitest'
import { THEMES, contrast } from '../../src/ui/themes'

describe('theme contrast (WCAG AA, 4.5:1)', () => {
  for (const [stage, t] of Object.entries(THEMES)) {
    it(`${stage}: text, muted text, accent and button text are readable`, () => {
      expect(contrast(t.fg, t.bg), 'fg/bg').toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.fg, t.card), 'fg/card').toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.muted, t.bg), 'muted/bg').toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.muted, t.card), 'muted/card').toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.accent, t.bg), 'accent/bg').toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.onAccent, t.accent), 'onAccent/accent').toBeGreaterThanOrEqual(4.5)
    })
  }
})
