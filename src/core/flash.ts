/**
 * Lightning scheduler that never exceeds `maxPerSecond` flashes in any sliding 1s window.
 * Accessibility: WCAG 2.3.1 (three flashes or below threshold).
 */
export class FlashLimiter {
  private times: number[] = []
  private readonly maxPerSecond: number

  constructor(maxPerSecond = 3) {
    this.maxPerSecond = maxPerSecond
  }

  /** Returns true and records the flash if allowed at time `nowMs`. */
  tryFlash(nowMs: number): boolean {
    this.times = this.times.filter((t) => nowMs - t < 1000)
    if (this.times.length >= this.maxPerSecond) return false
    this.times.push(nowMs)
    return true
  }
}
