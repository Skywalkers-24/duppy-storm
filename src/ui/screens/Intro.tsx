import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Key } from '../../i18n'
import { img, scene } from '../assets'
import { Synth } from '../audio/synth'
import { INTRO_SEEN_KEY, useApp } from '../ctx'
import { Lightning, RainCanvas } from '../effects/Effects'

const STORY: Key[] = ['intro.story1', 'intro.story2', 'intro.story3', 'intro.story4']
const FEATURES: [Key, Key][] = [
  ['intro.f1.t', 'intro.f1.d'],
  ['intro.f2.t', 'intro.f2.d'],
  ['intro.f3.t', 'intro.f3.d'],
  ['intro.f4.t', 'intro.f4.d'],
]
const LINE_MS = 3200

/**
 * The opening scene: the haunted village at night, fog, rain, lightning and the story told line by line.
 * Sound can only start after a tap (browser rule), so "Enter if you dare" starts wind, thunder and three knocks.
 * Calm mode shows the whole story at once, with no flashes, motion or sound.
 */
export function Intro() {
  const { t, go, calm } = useApp()
  const [line, setLine] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const synth = useRef<Synth | null>(null)

  useEffect(() => {
    if (calm || line >= STORY.length - 1) return
    const id = window.setTimeout(() => setLine((l) => l + 1), LINE_MS)
    return () => window.clearTimeout(id)
  }, [line, calm])

  useEffect(() => () => synth.current?.stop(), [])

  const enter = async (withSound: boolean) => {
    try {
      localStorage.setItem(INTRO_SEEN_KEY, '1')
    } catch {
      /* private mode: the intro will show again next visit, which is fine */
    }
    if (!withSound || calm) return go('start')
    setLeaving(true)
    const s = new Synth()
    synth.current = s
    await s.start()
    s.update(70, false)
    s.thunder()
    window.setTimeout(() => s.knock(3), 700)
    window.setTimeout(() => s.update(0, false), 1900)
    window.setTimeout(() => go('start'), 2000)
  }

  const shown = calm ? STORY : STORY.slice(0, line + 1)

  return (
    <main className={`intro${leaving ? ' leaving' : ''}`} id="main">
      <div className="intro-scene" aria-hidden="true">
        <img {...scene('hero-haunted')} sizes="100vw" alt="" fetchPriority="high" />
      </div>
      <div className="intro-fog intro-fog-1" aria-hidden="true" />
      <div className="intro-fog intro-fog-2" aria-hidden="true" />
      <RainCanvas dread={calm ? 20 : 75} calm={calm} />
      <Lightning stage="landfall" calm={calm} running={!leaving} onThunder={() => synth.current?.thunder()} />
      <img className="intro-duppy" src={img('duppy-scary.webp')} alt="" width={320} height={320} aria-hidden="true" />

      <div className="intro-content">
        <h1 className="intro-title">
          <img src={img('logo-mark.webp')} alt="" width={72} height={72} />
          {t('app.title')}
        </h1>

        {/* Screen readers get the whole story at once; the animation is decoration. */}
        <p className="sr-only">{STORY.map((k) => t(k)).join(' ')}</p>
        <div className="intro-story" aria-hidden="true">
          <AnimatePresence initial={false}>
            {shown.map((k, i) => (
              <motion.p
                key={k}
                className={i === shown.length - 1 && !calm ? 'current' : ''}
                initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 1.1 }}
              >
                {t(k)}
              </motion.p>
            ))}
          </AnimatePresence>
        </div>

        <div className="intro-actions">
          <motion.button
            type="button"
            className="btn primary big intro-enter"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => void enter(true)}
            disabled={leaving}
          >
            {t('intro.enter')}
          </motion.button>
          <button type="button" className="btn ghost" onClick={() => void enter(false)} disabled={leaving}>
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
      </div>
    </main>
  )
}
