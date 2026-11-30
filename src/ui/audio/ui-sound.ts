/**
 * Small spooky sounds for taps, made with the Web Audio API (no audio files).
 * Kept quiet on purpose: they should add atmosphere, not startle. Gentle mode turns them off.
 */
export type UiSound = 'tap' | 'go' | 'toggle'

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null
let variant = 0

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    ctx = new AC()
    const len = Math.floor(ctx.sampleRate * 0.5)
    noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function env(c: AudioContext, peak: number, attack: number, decay: number) {
  const g = c.createGain()
  const t = c.currentTime
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  g.connect(c.destination)
  return g
}

function tone(c: AudioContext, type: OscillatorType, from: number, to: number, dur: number, out: AudioNode) {
  const o = c.createOscillator()
  o.type = type
  const t = c.currentTime
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  o.connect(out)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function burst(c: AudioContext, filter: BiquadFilterType, from: number, to: number, dur: number, out: AudioNode) {
  if (!noise) return
  const s = c.createBufferSource()
  s.buffer = noise
  const f = c.createBiquadFilter()
  f.type = filter
  f.Q.value = 2
  const t = c.currentTime
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  s.connect(f).connect(out)
  s.start(t)
  s.stop(t + dur + 0.05)
}

/** Play one UI sound. Never throws; does nothing where Web Audio is missing. */
export function playUi(kind: UiSound): void {
  try {
    const c = audio()
    if (!c) return
    if (kind === 'go') {
      // A ghostly whoosh with a low moan under it.
      burst(c, 'bandpass', 300, 1400, 0.45, env(c, 0.09, 0.05, 0.45))
      tone(c, 'sine', 196, 147, 0.6, env(c, 0.05, 0.08, 0.55))
    } else if (kind === 'toggle') {
      // A faint, slightly out-of-tune bell.
      tone(c, 'sine', 660, 655, 0.5, env(c, 0.035, 0.005, 0.5))
      tone(c, 'sine', 989, 975, 0.45, env(c, 0.02, 0.005, 0.4))
    } else {
      variant = (variant + 1) % 3
      if (variant === 0) tone(c, 'sine', 1100, 320, 0.12, env(c, 0.06, 0.003, 0.14)) // water drip
      else if (variant === 1) {
        // door creak
        const out = env(c, 0.035, 0.02, 0.22)
        const f = c.createBiquadFilter()
        f.type = 'bandpass'
        f.frequency.value = 700
        f.Q.value = 6
        f.connect(out)
        tone(c, 'sawtooth', 150, 95, 0.22, f)
      } else burst(c, 'lowpass', 500, 180, 0.07, env(c, 0.14, 0.002, 0.08)) // knock on wood
    }
    if (typeof document !== 'undefined') {
      const el = document.documentElement
      el.dataset.uiSounds = String(Number(el.dataset.uiSounds ?? 0) + 1)
    }
  } catch {
    /* sound is a nice-to-have */
  }
}

/** Which sound a tapped element should make, or null for none. */
export function soundFor(target: EventTarget | null): UiSound | null {
  if (!(target instanceof Element)) return null
  const el = target.closest('button, a, label, select, [role="button"]')
  if (!el || el.matches(':disabled, [aria-disabled="true"]')) return null
  if (el.matches('.btn.primary, .btn.big')) return 'go'
  if (el.matches('label, select')) return 'toggle'
  return 'tap'
}
