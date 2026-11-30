import { motion } from 'motion/react'
import { BADGES, bestKey, type Difficulty, type GameId } from '../../core/game'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { useApp } from '../ctx'

const GAMES: { id: GameId; art: string; minutes: number }[] = [
  { id: 'night', art: 'intro-2-arrival-960.webp', minutes: 2 },
  { id: 'grab', art: 'event-power-out.webp', minutes: 1 },
  { id: 'whispers', art: 'intro-3-knock-960.webp', minutes: 2 },
]
const LEVELS: Difficulty[] = ['easy', 'normal', 'hard']

/** "Choose your nightmare": pick a game and a difficulty. Shows best scores and the badges earned so far. */
export function Games() {
  const { t, go, set, difficulty, best, badges, stormId, hasPlan, setNextGame, resetPacked } = useApp()

  const bestFor = (g: GameId) => best[g === 'night' ? bestKey(stormId, difficulty) : `${g}:${difficulty}`]

  const play = (g: GameId) => {
    resetPacked()
    if (g === 'whispers') return go('whispers')
    setNextGame(g)
    // The Long Night always asks about the household; Midnight Grab reuses it when there is one.
    go(g === 'grab' && hasPlan ? 'grab' : 'questions')
  }

  return (
    <main className="screen games-screen" id="main">
      <div className="games-head">
        <div>
          <h1 className="title">{t('games.title')}</h1>
          <p className="tagline">{t('games.hint')}</p>
        </div>
        <fieldset className="levels">
          <legend className="field-label">{t('diff.label')}</legend>
          <div className="level-cards">
            {LEVELS.map((d) => (
              // The visible level name and description are the label text; the linter cannot see runtime text. axe checks it in e2e.
              // oxlint-disable-next-line jsx-a11y/label-has-associated-control
              <label key={d} className={`level${difficulty === d ? " selected" : ""}`}>
                <input type="radio" name="difficulty" className="sr-only" checked={difficulty === d} onChange={() => set({ difficulty: d })} />
                <img src={img(`diff-${d}.webp`)} alt="" width={48} height={48} />
                <span>
                  <strong>{t(`diff.${d}` as Key)}</strong>
                  <small>{t(`diff.${d}.d` as Key)}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="game-cards">
        {GAMES.map((g, i) => {
          const b = bestFor(g.id)
          return (
            <motion.article
              key={g.id}
              className="game-card"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i, duration: 0.35 }}
            >
              <img className="game-art" src={img(g.art)} alt="" width={640} height={360} loading="lazy" />
              <div className="game-body">
                <h2 className="h2">{t(`games.${g.id}` as Key)}</h2>
                <p className="muted">{t(`games.${g.id}.d` as Key)}</p>
                <p className="game-meta">
                  <span>{t('games.minutes', { n: g.minutes })}</span>
                  {b !== undefined && <span className="best">{t('best.label', { score: b })}</span>}
                </p>
                <button type="button" className="btn primary" onClick={() => play(g.id)} aria-label={`${t('games.play')}: ${t(`games.${g.id}` as Key)}`}>
                  {t('games.play')}
                </button>
              </div>
            </motion.article>
          )
        })}
      </div>

      <section className="badges" aria-labelledby="badges-h">
        <h2 id="badges-h" className="h2">
          {t('badges.title')}
        </h2>
        <ul className="badge-list">
          {BADGES.map((b) => {
            const has = badges.includes(b)
            return (
              <li key={b} className={has ? 'earned' : 'locked'} title={t(`badge.${b}.d` as Key)}>
                <img src={img(`badge-${b.replace(/_/g, '-')}.webp`)} alt="" width={56} height={56} loading="lazy" />
                <span>{t(`badge.${b}` as Key)}</span>
                <span className="sr-only">{has ? '✓' : ''} {t(`badge.${b}.d` as Key)}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="row">
        <button type="button" className="btn ghost" onClick={() => go('start')}>
          {t('q.back')}
        </button>
      </div>
    </main>
  )
}
