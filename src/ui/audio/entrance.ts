import { Synth } from './synth'

/**
 * The sound of entering outlives the intro screen: rain and wind keep going over the start screen
 * and fade out after about seven seconds. It lives at module level so leaving the intro does not cut it.
 * Pending knocks and thunder do nothing once the synth is disposed.
 */
let ambience: Synth | null = null

/** Stop the entrance sound early (Gentle mode or the Sound switch turned off while it plays). */
export function stopEntrance(): void {
  ambience?.dispose()
  ambience = null
}

/** Wind, thunder and two sets of knocks. Call only from a tap (browsers block audio before one). */
export function playEntrance(): void {
  ambience?.dispose()
  const s = new Synth()
  ambience = s
  void s.start().then(() => {
    s.update(75, false)
    s.thunder()
    window.setTimeout(() => s.knock(3), 700)
    window.setTimeout(() => s.knock(3), 2300)
    window.setTimeout(() => s.thunder(), 3600)
    window.setTimeout(() => s.update(45, false), 4800)
    window.setTimeout(() => s.update(15, false), 6200)
    window.setTimeout(() => s.update(0, false), 7200)
    window.setTimeout(() => {
      s.dispose()
      if (ambience === s) ambience = null
    }, 8500)
  })
}
