import { MotionConfig, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { playUi, setUiGentle, soundFor } from './ui/audio/ui-sound'
import { AppProvider } from './ui/app-context'
import { useApp } from './ui/ctx'
import { Header } from './ui/components/Header'
import { ScreenBoundary } from './ui/components/ScreenBoundary'
import { Games } from './ui/screens/Games'
import { Grab } from './ui/screens/Grab'
import { Flood } from './ui/screens/Flood'
import { stopEntrance } from './ui/audio/entrance'
import { Intro } from './ui/screens/Intro'
import { Plan } from './ui/screens/Plan'
import { Questionnaire } from './ui/screens/Questionnaire'
import { Replay } from './ui/screens/Replay'
import { Start } from './ui/screens/Start'
import { Survived } from './ui/screens/Survived'

function Current() {
  const { screen } = useApp()
  switch (screen) {
    case 'intro':
      return <Intro />
    case 'start':
      return <Start />
    case 'games':
      return <Games />
    case 'bag':
      return <Grab />
    case 'flood':
      return <Flood />
    case 'questions':
      return <Questionnaire />
    case 'replay':
      return <Replay />
    case 'survived':
      return <Survived />
    default:
      return <Plan />
  }
}

function Screens() {
  const { screen, t, calm, sound } = useApp()
  // A small spooky sound on every tap (quieter in gentle mode). Clicks include Enter and Space on buttons.
  useEffect(() => {
    setUiGentle(calm)
    const onClick = (e: MouseEvent) => {
      const s = soundFor(e.target)
      if (s) playUi(s)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [calm])
  // The entrance sound runs on into the start screen; Gentle mode or the Sound switch cuts it short.
  useEffect(() => {
    if (calm || !sound) stopEntrance()
  }, [calm, sound])
  // On every screen change, move focus to the new screen's heading so keyboard and screen-reader users
  // are not left on <body>. The first screen keeps the browser's default focus.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const h = document.querySelector<HTMLElement>('#main h1')
    if (!h) return
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1')
    h.focus({ preventScroll: true })
  }, [screen])
  return (
    // Calm mode turns every motion animation off; otherwise respect the visitor's system setting.
    // No exit animation: the new screen is interactive immediately (an exit phase caused lost taps).
    <MotionConfig reducedMotion={calm ? 'always' : 'user'}>
      <a className="skip" href="#main">
        {t('nav.skip')}
      </a>
      <Header />
      <motion.div className="screen-wrap" key={screen} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <ScreenBoundary
          fallback={
            <main className="screen" id="main">
              <section className="card stack">
                <h1 className="h2">{t('error.title')}</h1>
                <button type="button" className="btn primary" onClick={() => window.location.reload()}>
                  {t('error.reload')}
                </button>
              </section>
            </main>
          }
        >
          <Current />
        </ScreenBoundary>
      </motion.div>
    </MotionConfig>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Screens />
    </AppProvider>
  )
}
