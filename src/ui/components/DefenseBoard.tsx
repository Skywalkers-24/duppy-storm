import { useState } from 'react'
import { COUNTERS, GHOST_EMOJI, LANES, activeGhosts, ghostPos, tally, type DefenseSetup, type DefenseState, type Lane } from '../../core/defense'
import { DECOYS } from '../../core/game'
import type { Key } from '../../i18n'
import { DecoyIcon, KitIcon } from './KitIcon'

const LANE_EMOJI: Record<Lane, string> = { window: '🪟', door: '🚪', roof: '🏠' }

export interface DefenseBoardProps {
  t: (k: Key, vars?: Record<string, string | number>) => string
  setup: DefenseSetup
  state: DefenseState
  /** Run progress, 0..1 (ghosts move with the storm, so a pause freezes them). */
  progress: number
  calm: boolean
  started: boolean
  note: string
  onStrike: (lane: Lane, item: string) => void
}

/**
 * Duppy Defense: three lanes run to the house. Pick a kit item, then tap the lane with the ghost it answers
 * (or tap the lane first, then the item). Every control is a native button with its state in text.
 */
export function DefenseBoard({ t, setup, state, progress, calm, started, note, onStrike }: DefenseBoardProps) {
  const [item, setItem] = useState<string | null>(null)
  const [lane, setLane] = useState<Lane | null>(null)
  const name = (id: string) => t(((DECOYS as readonly string[]).includes(id) ? `decoy.${id}` : `kit.${id}`) as Key)
  const active = activeGhosts(setup, state, progress)
  const score = tally(setup, state)

  const pickItem = (id: string) => {
    if (lane) {
      onStrike(lane, id)
      setLane(null)
      setItem(null)
      return
    }
    setItem(item === id ? null : id)
  }
  const pickLane = (l: Lane) => {
    if (item) {
      onStrike(l, item)
      setItem(null)
      return
    }
    setLane(lane === l ? null : l)
  }

  return (
    <section aria-labelledby="def-h" className="card defense">
      <div className="pack-head">
        <h2 id="def-h" className="h2">
          {t('def.title')}
        </h2>
        <span className="def-score">{t('def.score', { ok: score.banished, bad: score.through })}</span>
      </div>
      <output className="def-note">{note || (item ? t('def.nowLane', { item: name(item) }) : lane ? t('def.nowItem') : started ? t('def.hint') : t('def.ready'))}</output>

      <div className="lanes">
        {LANES.map((l) => {
          const ghosts = active.filter((g) => g.lane === l).sort((a, b) => ghostPos(b, progress) - ghostPos(a, progress))
          const front = ghosts[0]
          const label = front
            ? t('def.laneGhost', { lane: t(`def.lane.${l}` as Key), ghost: t(`ghost.${front.kind}` as Key), pct: Math.round(100 * ghostPos(front, progress)) })
            : t('def.laneEmpty', { lane: t(`def.lane.${l}` as Key) })
          return (
            <button key={l} type="button" className={`lane${lane === l ? ' on' : ''}${front ? ' busy' : ''}${front && ghostPos(front, progress) > 0.7 ? ' close' : ''}`} aria-pressed={lane === l} onClick={() => pickLane(l)}>
              <span className="lane-name">{t(`def.lane.${l}` as Key)}</span>
              <span className="sr-only">{label}</span>
              <span className="lane-track" aria-hidden="true">
                {ghosts.map((g) => (
                  <span key={g.id} className="lane-ghost" style={{ left: `${Math.min(100, Math.max(0, ghostPos(g, progress))) * 82}%` }}>
                    <span className="ghost-face">👻</span>
                    <span className="ghost-kind">{GHOST_EMOJI[g.kind]}</span>
                    <small>
                      {t(`ghost.${g.kind}` as Key)}
                      {calm ? ` · ${name(COUNTERS[g.kind])}` : ''}
                    </small>
                  </span>
                ))}
              </span>
              <span className="lane-house" aria-hidden="true">
                {LANE_EMOJI[l]}
              </span>
            </button>
          )
        })}
      </div>

      <h3 className="h3 def-tray-h">{t('def.tray')}</h3>
      <div className="def-tray">
        {setup.tray.map((id) => {
          const decoy = (DECOYS as readonly string[]).includes(id)
          return (
            // The visible item name is the button's name; axe checks it in the e2e tests.
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label
            <button key={id} type="button" className={`def-item${item === id ? ' on' : ''}${state.used.includes(id) ? ' used' : ''}`} aria-pressed={item === id} onClick={() => pickItem(id)}>
              {decoy ? <DecoyIcon className="pack-icon" id={id} size={32} /> : <KitIcon className="pack-icon" id={id} size={32} />}
              <span>{name(id)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
