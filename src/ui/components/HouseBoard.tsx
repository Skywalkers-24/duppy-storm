import {
  LOCK_HOURS,
  LOCK_ORDER,
  TASK_EMOJI,
  canDo,
  isLocked,
  pickWorker,
  workFor,
  type HouseSetup,
  type HouseState,
  type HouseTask,
  type LockKind,
  type ReportLine,
  type Worker,
} from '../../core/house'
import type { Stage } from '../../core/types'
import type { Key } from '../../i18n'
import { workerName } from '../worker-name'

const WORKER_EMOJI: Record<Worker['kind'], string> = { adult: '🧑', older: '👵', child: '🧒' }

export interface HouseBoardProps {
  t: (k: Key, vars?: Record<string, string | number>) => string
  setup: HouseSetup
  house: HouseState
  /** Storm hours right now. */
  hours: number
  stage: Stage
  calm: boolean
  evacuated: boolean
  /** Status line (last action or warning). */
  note: string
  report: ReportLine[] | null
  onTask: (id: string) => void
}


/**
 * Hold the House: the right panel of The Long Night. Every job is a native button; its name, work time,
 * who can do it, when it closes and its state are all in text.
 */
export function HouseBoard({ t, setup, house, hours, stage, calm, evacuated, note, report, onTask }: HouseBoardProps) {
  const name = (id: string) => t(`task.${id}` as Key)
  const useful = setup.tasks.filter((x) => !x.trap && !(evacuated && x.home))
  const doneCount = useful.filter((x) => house.done.includes(x.id)).length
  const haunting = stage === 'terror' || stage === 'landfall'
  // Groups whose door is still open come first; closed ones drop to the bottom.
  const groups = LOCK_ORDER.map((lock) => ({ lock, tasks: setup.tasks.filter((x) => x.lock === lock) }))
    .filter((g) => g.tasks.length > 0)
    .map((g) => ({ ...g, shut: g.lock !== null && isLocked({ lock: g.lock }, hours) }))
    .sort((a, b) => Number(a.shut) - Number(b.shut))

  const who = (task: HouseTask) => {
    const anyone = setup.workers.every((w) => canDo(setup, task, w))
    return anyone ? t('effort.light') : t(`effort.${task.effort}` as Key)
  }
  const stateOf = (task: HouseTask) => {
    const job = house.jobs.find((j) => j.task === task.id)
    if (house.done.includes(task.id)) return { kind: 'done' as const, text: t('state.done') }
    if (job) {
      const w = setup.workers.find((x) => x.id === job.worker)
      return { kind: 'running' as const, text: t('state.working', { who: w ? workerName(t, w) : '', pct: Math.round(100 * (house.progress[task.id] ?? 0)) }) }
    }
    if (evacuated && task.home) return { kind: 'left' as const, text: t('state.left') }
    if (house.failed.includes(task.id) || isLocked(task, hours)) return { kind: 'closed' as const, text: t('state.closed') }
    const p = house.progress[task.id] ?? 0
    return { kind: 'open' as const, text: p > 0 ? t('state.paused', { pct: Math.round(100 * p) }) : '' }
  }
  // Hours of work for the fastest person who may do it, if started now (queues included).
  const estimate = (task: HouseTask) => {
    const best = setup.workers.filter((w) => canDo(setup, task, w)).sort((a, b) => b.speed - a.speed)[0]
    const left = 1 - (house.progress[task.id] ?? 0)
    return Math.max(0.5, Math.round(((workFor(task, hours) * left) / (best?.speed ?? 1)) * 2) / 2)
  }
  const lockLabel = (lock: LockKind | null) => {
    if (!lock) return t('lock.none')
    const left = Math.round(hours - LOCK_HOURS[lock])
    return `${t(`lock.${lock}` as Key)} · ${left > 0 ? t('lock.in', { h: left }) : t('state.closed')}`
  }

  return (
    <section aria-labelledby="house-h" className="card house">
      <div className="pack-head">
        <h2 id="house-h" className="h2">
          {t('house.title')}
        </h2>
        <span className="house-count">{t('house.progress', { done: doneCount, total: useful.length })}</span>
      </div>

      <ul className="crew" aria-label={t('house.crew')}>
        {setup.workers.map((w) => {
          const job = house.jobs.find((j) => j.worker === w.id)
          const pct = job ? Math.round(100 * (house.progress[job.task] ?? 0)) : 0
          return (
            <li key={w.id} className={`crew-member${job ? ' busy' : ''}`}>
              <span className="crew-face" aria-hidden="true">
                {WORKER_EMOJI[w.kind]}
              </span>
              <span className="crew-text">
                <strong>{workerName(t, w)}</strong>
                <small>{job ? `${name(job.task)} · ${pct}%` : t('house.free')}</small>
              </span>
              {job && (
                <span className="crew-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </span>
              )}
            </li>
          )
        })}
      </ul>

      <output className="house-status">{note || t('house.hint')}</output>

      {report && (
        <div className="night-report">
          <h3 className="h3">{t('report.title')}</h3>
          <ul>
            {report.map((r) => (
              <li key={r.id} className={r.ok ? 'ok' : 'bad'}>
                <span aria-hidden="true">{r.ok ? '✓' : '✗'}</span> {t(`report.${r.id}.${r.ok ? 'ok' : 'bad'}` as Key)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="house-groups">
        {groups.map((g) => (
          <div key={g.lock ?? 'none'} className={`house-group${g.shut ? ' shut' : ''}`}>
            <h3 className="house-group-h">{lockLabel(g.lock)}</h3>
            <div className="task-grid">
              {g.tasks.map((task) => {
                const st = stateOf(task)
                const canStart = st.kind === 'open' && pickWorker(setup, house, task) !== null
                const haunt = haunting && task.critical && st.kind !== 'done'
                return (
                  // The visible job name, time and state are the button's name; axe checks it in the e2e tests.
                  // oxlint-disable-next-line jsx-a11y/control-has-associated-label
                  <button
                    key={task.id}
                    type="button"
                    className={`task ${st.kind}${haunt ? ' haunt' : ''}${canStart ? '' : ' wait'}`}
                    aria-pressed={st.kind === 'running'}
                    disabled={st.kind === 'done' || st.kind === 'closed' || st.kind === 'left'}
                    onClick={() => onTask(task.id)}
                  >
                    <span className="task-icon" aria-hidden="true">
                      {TASK_EMOJI[task.id] ?? '•'}
                    </span>
                    <span className="task-text">
                      <span>{name(task.id)}</span>
                      <small>
                        {st.kind === 'done' || st.kind === 'closed' || st.kind === 'left'
                          ? st.text
                          : `${t('house.hours', { h: estimate(task) })} · ${who(task)}${st.text ? ` · ${st.text}` : ''}`}
                        {calm && task.critical && st.kind !== 'done' ? ` · ${t('hint.must')}` : ''}
                      </small>
                    </span>
                    {st.kind === 'running' && (
                      <span className="task-bar" aria-hidden="true">
                        <span style={{ width: `${Math.round(100 * (house.progress[task.id] ?? 0))}%` }} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
