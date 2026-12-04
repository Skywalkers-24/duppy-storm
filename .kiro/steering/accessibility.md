---
inclusion: fileMatch
fileMatchPattern: "src/ui/**/*"
---
# Accessibility rules (WCAG 2.2 AA)

A horror interface can hurt people if it ignores accessibility. These rules are not optional.

## Flashing and motion
- No more than **3 flashes in any one second** (WCAG 2.3.1). All lightning goes through `FlashLimiter`. Only single, short (about 140 ms) flashes. Never strobe.
- **Gentle mode** (called Calm mode in code: `data-calm="true"` on `<html>`) must remove lightning, screen shake, cracks, sparks, the drone, thunder, knocks and the heartbeat, keep wind quiet, and dim the landfall blackout to at most 50% (the e2e test checks `<= 0.5`). Tap sounds play at a third of the volume. It is on by default when `prefers-reduced-motion: reduce` is set. Keep it one click away in the header on every screen.
- Respect `prefers-reduced-motion` in CSS (animations and transitions off, including `::before` and `::after`).
- **Sound**: nothing plays before the first tap (browser rule). The header **Sound** switch (`aria-pressed`) is on every screen and stops every ongoing sound and every tap sound (WCAG 1.4.2). Each game reads `sound` from the app context; never add a sound that ignores it.

## Colour and contrast
- Every theme pair is checked by `tests/unit/contrast.test.ts`: text/background, muted/background, accent/background, button text/accent, all at least 4.5:1. If you add or change a colour in `themes.ts`, run `make test`.
- Never use colour alone to carry meaning. Stage is also written as a word.
- The dark stages must stay readable. The blackout overlay sits **below** the HUD (z-index 20 vs 21).

## Structure and semantics
- Prefer native elements over ARIA roles: `fieldset`/`legend` for groups, `input type="radio"` for choices, `output` for live messages, `meter` for the dread level, `progress` for progress. oxlint's `jsx-a11y` rules fail the build if you use a role where a native tag exists.
- One `h1` per screen. Headings in order.
- Every control has an accessible name. Icon-only buttons need `aria-label`.
- Touch targets at least 44 x 44 px. Layout works at 320 px width and with 200% text zoom. Controls hidden under another element leave the tab order (`tabIndex={-1}`).
- Focus is always visible (`:focus-visible` ring). The skip link says "Skip to main content" and goes to `#main`. On every screen change focus moves to the new screen's `h1`; when a game ends, focus moves to the result heading.
- The storm map is an image with a text label (`role="img"` + `aria-label`). All map information (distance, category, time to closest) is also in the HUD text.
- The Flood Run map is drawn and hidden from assistive tech, so a live line describes the four squares around the player ("North: dry street. East: water 20 cm ...") and the distance to the shelter (`describeSquare` in `core/flood.ts`).
- Stage changes and new choice cards are announced through `output` elements, not by moving focus. Timers announce only at 30, 10 and 5 seconds.
- Keyboard play: arrow keys in Flood Run; Tab and Enter in Grab & Go (every floating item is a native button) and Duppy Defense (packets and yard tiles are buttons). Shortcuts ignore Ctrl/Cmd/Alt and form controls; no single-letter shortcut moves the player (WCAG 2.1.4).

## Language
- `<html lang>` follows the selected language.
- Plain language. Short sentences. No jargon without a gloss (for example, "Category 4" is always paired with the wind speed).

## Review
After UI changes run the `accessibility-reviewer` agent and `make lint`.
