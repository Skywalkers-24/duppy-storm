import { MotionConfig, motion } from 'motion/react'
import { AppProvider } from './ui/app-context'
import { useApp } from './ui/ctx'
import { Footer, Header } from './ui/components/Header'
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

      <Footer />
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
