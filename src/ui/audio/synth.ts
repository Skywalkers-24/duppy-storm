/**
 * All sound is synthesised with the Web Audio API (no audio files, no copyright issues).
 * Nothing plays until start() is called from a user gesture.
 */
export class Synth {
  private ctx?: AudioContext
  private master?: GainNode
  private windGain?: GainNode
  private windFilter?: BiquadFilterNode
  private droneGain?: GainNode
  private noise?: AudioBuffer

  async start(): Promise<void> {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      const ctx = new AC()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.master.gain.value = 0.8
      this.master.connect(ctx.destination)
      this.noise = this.makeNoise(ctx)
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      this.windFilter = ctx.createBiquadFilter()
      this.windFilter.type = 'bandpass'
      this.windFilter.frequency.value = 250
      this.windFilter.Q.value = 0.8
      this.windGain = ctx.createGain()
      this.windGain.gain.value = 0
      src.connect(this.windFilter).connect(this.windGain).connect(this.master)
      src.start()
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = 48
      this.droneGain = ctx.createGain()
      this.droneGain.gain.value = 0
      osc.connect(this.droneGain).connect(this.master)
      osc.start()
    }
    await this.ctx.resume()
  }

  stop(): void {
    void this.ctx?.suspend()
  }

  /** Close the audio context for good (on unmount). Browsers limit how many can be open. */
  dispose(): void {
    const ctx = this.ctx
    this.ctx = this.master = this.windGain = this.windFilter = this.droneGain = undefined
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined)
  }

  /** Map dread (0..100) to wind and drone. Calm mode keeps everything quiet. */
  update(dread: number, calm: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.droneGain) return
    const d = Math.min(100, Math.max(0, dread)) / 100
    const cap = calm ? 0.12 : 0.55
    const now = this.ctx.currentTime
    this.windGain.gain.setTargetAtTime(cap * d ** 1.3, now, 0.4)
    this.windFilter.frequency.setTargetAtTime(220 + 900 * d, now, 0.4)
    this.droneGain.gain.setTargetAtTime(calm ? 0 : 0.18 * Math.max(0, d - 0.5) * 2, now, 0.6)
  }

  /** A low two-beat heartbeat. `strength` 0..1 sets the volume. Used at terror and landfall (not in Calm mode). */
  heartbeat(strength: number): void {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx
    const base = ctx.currentTime
    const vol = 0.15 + 0.5 * Math.min(1, Math.max(0, strength))
    for (const [delay, freq] of [[0, 62], [0.2, 50]] as const) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = "sine"
      osc.frequency.value = freq
      g.gain.setValueAtTime(0, base + delay)
      g.gain.linearRampToValueAtTime(vol, base + delay + 0.03)
      g.gain.exponentialRampToValueAtTime(0.001, base + delay + 0.18)
      osc.connect(g).connect(this.master)
      osc.start(base + delay)
      osc.stop(base + delay + 0.2)
    }
  }

  /** Three knocks on a wooden door: low-passed noise bursts with a short thud. */
  knock(times = 3): void {
    if (!this.ctx || !this.noise || !this.master) return
    const ctx = this.ctx
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + 0.15 + i * 0.32
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"
      lp.frequency.value = 420
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(1, t + 0.005)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
      src.connect(lp).connect(g).connect(this.master)
      src.start(t)
      src.stop(t + 0.2)
      const osc = ctx.createOscillator()
      const og = ctx.createGain()
      osc.frequency.setValueAtTime(110, t)
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.12)
      og.gain.setValueAtTime(0.6, t)
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
      osc.connect(og).connect(this.master)
      osc.start(t)
      osc.stop(t + 0.15)
    }
  }

  thunder(): void {
    if (!this.ctx || !this.noise || !this.master) return
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 180
    const g = this.ctx.createGain()
    const t = this.ctx.currentTime
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.9, t + 0.08)
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.4)
    src.connect(lp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + 2.5)
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    return buf
  }
}
