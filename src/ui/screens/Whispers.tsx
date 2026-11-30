import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rng } from '../../core/game'
import { WHISPER_SETTINGS, isCorrect, pickWhispers, scoreWhispers, type WhisperAnswer } from '../../core/whispers'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { Synth } from '../audio/synth'
import { useApp } from '../ctx'
import { RainCanvas } from '../effects/Effects'

type Phase = 'ready' | 'asking' | 'feedback' | 'done'

/** Duppy Whispers: truth or trap? Gentle mode removes the timer. */
export function Whispers() {
  const { t, go, difficulty, calm, saveResult } = useApp()
  const settings = WHISPER_SETTINGS[difficulty]
  const timed = settings.seconds > 0 && !calm
  const [phase, setPhase] = useState<Phase>('ready')
  const [seed, setSeed] = useState(() => Date.now() >>> 0)
  const [answers, setAnswers] = useState<WhisperAnswer[]>([])
  const [left, setLeft] = useState(settings.seconds)
  const [newBest, setNewBest] = useState(false)
  const synth = useRef(new Synth())
  const asked = useMemo(() => pickWhispers(settings.questions, rng(seed)), [settings.questions, seed])
  const i = answers.length - (phase === 'feedback' ? 1 : 0)
  const current = asked[i]
  const stats = scoreWhispers(asked, answers, settings.lives)

  // Candle timer
  useEffect(() => {
    if (phase !== 'asking' || !timed) return
    if (left <= 0) {
      answer(null)
      return
    }
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
    // answer is stable for this render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, left, timed])

  useEffect(() => () => synth.current.stop(), [])

  const begin = async () => {
    setSeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)
    setAnswers([])
    setLeft(settings.seconds)
    setNewBest(false)
    setPhase('asking')
    if (!calm) {
      await synth.current.start()
      synth.current.update(30, false)
    }
  }

  function answer(saidTruth: boolean | null) {
    if (!current) return
    const a = { id: current.id, saidTruth }
    setAnswers((xs) => [...xs, a])
    setPhase('feedback')
    if (!calm && !isCorrect(current, a)) synth.current.thunder()
  }

  const next = () => {
    const s = scoreWhispers(asked, answers, settings.lives)
    if (s.out || answers.length >= asked.length) {
      setNewBest(saveResult(`whispers:${difficulty}`, s.score))
      setPhase('done')
    } else {
      setLeft(settings.seconds)
      setPhase('asking')
    }
  }

  const last = answers[answers.length - 1]
  const lastWhisper = asked[answers.length - 1]
  const why = (id: string, truth: boolean) => t((truth ? `whisper.${id}.why` : id === 'only_coast' ? 'whisper.only_coast.why' : `myth.${id}.why`) as Key)

  return (
    <main className="screen whispers-screen" id="main">
      <RainCanvas dread={25} calm={calm} />
      <div className="whisper-stage">
        <img className="window-duppy" src={img('duppy-at-window.webp')} alt="" width={384} height={384} />

        <div className="whisper-panel">
          <h1 className="q-title">{t('whisper.title')}</h1>

          {phase === 'ready' && (
            <>
              <p>{t('whisper.hint')}</p>
              <button type="button" className="btn primary big" onClick={() => void begin()}>
                {t('whisper.start')}
              </button>
            </>
          )}

          {(phase === 'asking' || phase === 'feedback') && current && (
            <>
              <p className="whisper-meta">
                <span>{t('whisper.count', { n: i + 1, total: asked.length })}</span>
                <span aria-label={t('whisper.lives', { n: stats.livesLeft })}>
                  {'🕯'.repeat(stats.livesLeft)}
                  <span className="sr-only">{t('whisper.lives', { n: stats.livesLeft })}</span>
                </span>
              </p>
              {timed && phase === 'asking' && (
                <div className="timer-bar candle" aria-hidden="true">
                  <div style={{ width: `${(100 * left) / settings.seconds}%` }} />
                </div>
              )}
              <AnimatePresence mode="wait">
                <motion.blockquote
                  key={current.id}
                  className="whisper-text"
                  initial={{ opacity: 0, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  transition={{ duration: 0.6 }}
                >
                  “{t(`whisper.${current.id}` as Key)}”
                </motion.blockquote>
              </AnimatePresence>

              {phase === 'asking' && (
                <div className="row whisper-buttons">
                  <button type="button" className="btn primary big" onClick={() => answer(true)}>
                    {t('whisper.truth')}
                  </button>
                  <button type="button" className="btn ghost big" onClick={() => answer(false)}>
                    {t('whisper.trap')}
                  </button>
                </div>
              )}

              {phase === 'feedback' && last && lastWhisper && (
                <div className={`whisper-feedback ${isCorrect(lastWhisper, last) ? 'good' : 'bad'}`}>
                  <output>
                    <strong>{last.saidTruth === null ? t('whisper.timeout') : isCorrect(lastWhisper, last) ? t('whisper.right') : t('whisper.wrong')}</strong>{' '}
                    {t('whisper.itWas', { what: (lastWhisper.truth ? t('whisper.truth') : t('whisper.trap')).toLowerCase() })}
                  </output>
                  <p>{why(lastWhisper.id, lastWhisper.truth)}</p>
                  <button type="button" className="btn primary" onClick={next}>
                    {t('whisper.next')}
                  </button>
                </div>
              )}
            </>
          )}

          {phase === 'done' && (
            <section aria-labelledby="wr-h">
              <h2 id="wr-h" className="title">
                {t('score.title', { score: stats.score })}
              </h2>
              {newBest && <p className="best">{t('score.newBest')}</p>}
              {stats.out && <p>{t('whisper.out')}</p>}
              <p>{t('whisper.result', { right: stats.right, total: asked.length, streak: stats.bestStreak })}</p>
              <div className="row">
                <button type="button" className="btn primary" onClick={() => void begin()}>
                  {t('whisper.again')}
                </button>
                <button type="button" className="btn ghost" onClick={() => go('games')}>
                  {t('games.title')}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
