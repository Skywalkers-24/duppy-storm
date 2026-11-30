import { describe, expect, it } from 'vitest'
import { playUi, soundFor } from '../../src/ui/audio/ui-sound'

describe('UI sounds', () => {
  it('picks the right sound for each kind of control', () => {
    document.body.innerHTML = `
      <button class="btn primary" id="go">Begin</button>
      <button class="btn ghost" id="tap"><span id="inner">x</span></button>
      <label id="lab"><input type="checkbox" /> Gentle</label>
      <button id="off" disabled>no</button>
      <p id="text">plain</p>`
    const $ = (id: string) => document.getElementById(id)
    expect(soundFor($('go'))).toBe('go')
    expect(soundFor($('inner'))).toBe('tap')
    expect(soundFor($('lab'))).toBe('toggle')
    expect(soundFor($('off'))).toBeNull()
    expect(soundFor($('text'))).toBeNull()
    expect(soundFor(null)).toBeNull()
  })
  it('never throws where Web Audio is missing', () => {
    expect(() => playUi('go')).not.toThrow()
    expect(() => playUi('tap')).not.toThrow()
    expect(() => playUi('toggle')).not.toThrow()
  })
})
