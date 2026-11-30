import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import { img, scene } from '../assets'
import { Synth } from '../audio/synth'
import { useApp } from '../ctx'
import { Lightning, RainCanvas } from '../effects/Effects'

const STORY: Key[] = ['intro.story1', 'intro.story2', 'intro.story3', 'intro.story4']
const FEATURES: [Key, Key][] = [
  ['intro.f1.t', 'intro.f1.d'],
  ['intro.f2.t', 'intro.f2.d'],
  ['intro.f3.t', 'intro.f3.d'],
  ['intro.f4.t', 'intro.f4.d'],
]

/**
 * The sound of entering outlives this screen: rain and wind keep going over the start screen
 * and fade out after about seven seconds. It lives at module level so leaving the intro does not cut it.
 */
let ambience: Synth | null = null
function playEntrance() {
  ambience?.stop()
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
      s.stop()
      if (ambience === s) ambience = null
    }, 8500)
  })
}

/**
 * The opening scene: the haunted village at night, fog, rain, lightning and the story.
 * Sound can only start after a tap (browser rule), so "Enter if you dare" starts wind, thunder and knocks.
 * Gentle mode has no flashes, motion or sound.
 */
export function Intro() {
  const { t, go, calm } = useApp()
  const [leaving, setLeaving] = useState(false)
  const thunder = useRef<Synth | null>(null)

  useEffect(() => () => thunder.current?.stop(), [])

  const enter = (withSound: boolean) => {
    if (!withSound || calm) return go('start')
    setLeaving(true)
    playEntrance()
    window.setTimeout(() => go('start'), 2600)
  }

  return (
    <main className={`intro${leaving ? ' leaving' : ''}`} id="main">
      <div className="intro-scene" aria-hidden="true">
        <img {...scene('hero-haunted')} sizes="100vw" alt="" fetchPriority="high" />
      </div>
      <div className="intro-fog intro-fog-1" aria-hidden="true" />
      <div className="intro-fog intro-fog-2" aria-hidden="true" />
      <RainCanvas dread={calm ? 20 : 75} calm={calm} />
      <Lightning stage="landfall" calm={calm} running={!leaving} onThunder={() => thunder.current?.thunder()} />
      <img className="intro-duppy" src={img('duppy-scary.webp')} alt="" width={320} height={320} aria-hidden="true" />

      <motion.div className="intro-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: calm ? 0 : 0.4 }}>
        <h1 className="intro-title">
          <img src={img('logo-mark.webp')} alt="" width={72} height={72} />
          {t('app.title')}
        </h1>

        <div className="intro-story">
          {STORY.map((k, i) => (
            <p key={k} className={i === STORY.length - 1 ? 'current' : ''}>
              {t(k)}
            </p>
          ))}
        </div>

        <div className="intro-actions">
          <motion.button
            type="button"
            className="btn primary big intro-enter"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => enter(true)}
            disabled={leaving}
          >
            {t('intro.enter')}
          </motion.button>
          <button type="button" className="btn ghost" onClick={() => enter(false)} disabled={leaving}>
            {t('intro.quiet')}
          </button>
        </div>
        <p className="intro-note">{t('intro.soundNote')}</p>

        <ul className="intro-features">
          {FEATURES.map(([title, desc]) => (
            <li key={title}>
              <strong>{t(title)}</strong>
              <span>{t(desc)}</span>
            </li>
          ))}
        </ul>
      </motion.div>
    </main>
  )
}
