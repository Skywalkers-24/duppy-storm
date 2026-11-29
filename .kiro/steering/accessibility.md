---
inclusion: fileMatch
fileMatchPattern: "src/ui/**/*"
---
# Accessibility rules (WCAG 2.2 AA)

A horror interface can hurt people if it ignores accessibility. These rules are not optional.

## Flashing and motion
- No more than **3 flashes in any one second** (WCAG 2.3.1). All lightning goes through `FlashLimiter`. Only single, short (about 140 ms) flashes. Never strobe.
- **Calm mode** (`data-calm="true"` on `<html>`) must remove: lightning, screen shake, cracks, the blackout, the drone, thunder, and loud wind. It is on by default when `prefers-reduced-motion: reduce` is set. Keep it one click away in the header on every screen.
- Respect `prefers-reduced-motion` in CSS (animations and transitions off).
- Sound is **off until the user turns it on** (browsers require a gesture anyway).

## Colour and contrast
- Every theme pair is checked by `tests/unit/contrast.test.ts`: text/background, muted/background, accent/background, button text/accent, all at least 4.5:1. If you add or change a colour in `themes.ts`, run `make test`.
- Never use colour alone to carry meaning. Stage is also written as a word.
- The dark stages must stay readable. The blackout overlay sits **below** the HUD (z-index 20 vs 21).

## Structure and semantics
- Prefer native elements over ARIA roles: `fieldset`/`legend` for groups, `input type="radio"` for choices, `output` for live messages, `meter` for the dread level, `progress` for progress. oxlint's `jsx-a11y` rules fail the build if you use a role where a native tag exists.
- One `h1` per screen. Headings in order.
- Every control has an accessible name. Icon-only buttons need `aria-label`.
- Touch targets at least 44 x 44 px. Layout works at 320 px width and with 200% text zoom.
- Focus is always visible (`:focus-visible` ring). The skip link goes to `#main`.
- The map is an image with a text label (`role="img"` + `aria-label`). All map information (distance, category, time to closest) is also in text.
- Stage changes are announced through an `output` element, not by moving focus.

## Language
- `<html lang>` follows the selected language.
- Plain language. Short sentences. No jargon without a gloss (for example, "Category 4" is always paired with the wind speed).

## Review
After UI changes run the `accessibility-reviewer` agent and `make lint`.
