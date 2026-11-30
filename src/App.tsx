import { MotionConfig, motion } from 'motion/react'
import { useEffect } from 'react'
import { playUi, setUiGentle, soundFor } from './ui/audio/ui-sound'
import { AppProvider } from './ui/app-context'
import { useApp } from './ui/ctx'
import { Header } from "./ui/components/Header"
import { Games } from './ui/screens/Games'
import { Bag } from './ui/screens/Bag'
import { Flood } from './ui/screens/Flood'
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
      return <Bag />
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
  const { screen, t, calm } = useApp()
  // A small spooky sound on every tap (quieter in gentle mode). Clicks include Enter and Space on buttons.
  useEffect(() => {
    setUiGentle(calm)
    const onClick = (e: MouseEvent) => {
      const s = soundFor(e.target)
      if (s) playUi(s)
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [calm])
  return (
    // Calm mode turns every motion animation off; otherwise respect the visitor's system setting.
    // No exit animation: the new screen is interactive immediately (an exit phase caused lost taps).
    <MotionConfig reducedMotion={calm ? 'always' : 'user'}>
      <a className="skip" href="#main">
        {t('app.title')}
      </a>
      <Header />

        <motion.div
          className="screen-wrap"
          key={screen}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}

          transition={{ duration: 0.22 }}
        >
          <Current />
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
