import { useEffect, useState } from 'react'
import { loadStormMap } from '../components/load-map'
import { img } from '../assets'
import type { HouseholdProfile, HouseType } from '../../core/types'
import type { Key } from '../../i18n'
import { useApp } from '../ctx'

type CountKey = 'adults' | 'children' | 'babies' | 'olderAdults' | 'pets'
type BoolKey = 'medicalNeeds' | 'mobilityNeeds' | 'hasVehicle'

type Step =
  | { kind: 'count'; key: CountKey; label: Key }
  | { kind: 'bool'; key: BoolKey; label: Key }
  | { kind: 'house'; label: Key }

const STEPS: Step[] = [
  { kind: 'count', key: 'adults', label: 'q.adults' },
  { kind: 'count', key: 'children', label: 'q.children' },
  { kind: 'count', key: 'babies', label: 'q.babies' },
  { kind: 'count', key: 'olderAdults', label: 'q.olderAdults' },
  { kind: 'count', key: 'pets', label: 'q.pets' },
  { kind: 'bool', key: 'medicalNeeds', label: 'q.medical' },
  { kind: 'bool', key: 'mobilityNeeds', label: 'q.mobility' },
  { kind: 'house', label: 'q.house' },
  { kind: 'bool', key: 'hasVehicle', label: 'q.vehicle' },
]

const HOUSES: HouseType[] = ['concrete', 'wood', 'apartment', 'lowlying']

function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: string }) {
  return (
    <label className={`btn choice${checked ? ' selected' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  )
}

export function Questionnaire() {
  const { t, go, set, profile, resetPacked } = useApp()
  const [i, setI] = useState(0)
  const [draft, setDraft] = useState<HouseholdProfile>(profile)
  // Start downloading the map while the player answers questions.
  useEffect(() => {
    void loadStormMap()
  }, [])
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const patch = (p: Partial<HouseholdProfile>) => setDraft((d) => ({ ...d, ...p }))

  const next = () => {
    if (!last) return setI(i + 1)
    set({ profile: draft, hasPlan: true, ticked: [] })
    resetPacked()
    go('replay')
  }

  return (
    <main className="screen questions-screen" id="main">
      <output className="muted">{t('q.step', { n: i + 1, total: STEPS.length })}</output>
      <progress className="progress" max={STEPS.length} value={i + 1} aria-hidden="true" />

      <img className="q-duppy" src={img("duppy-calm.webp")} alt="" width={88} height={88} />
      <fieldset className="q-field">
        <legend className="q-title">{t(step.label)}</legend>

        {step.kind === 'count' && (
          <div className="stepper">
            <button type="button" className="btn round" aria-label="−" onClick={() => patch({ [step.key]: Math.max(0, draft[step.key] - 1) })}>
              −
            </button>
            <output className="count">{draft[step.key]}</output>
            <button type="button" className="btn round" aria-label="+" onClick={() => patch({ [step.key]: Math.min(20, draft[step.key] + 1) })}>
              +
            </button>
          </div>
        )}

        {step.kind === 'bool' && (
          <div className="choices">
            {[true, false].map((v) => (
              <Choice key={String(v)} name={step.key} checked={draft[step.key] === v} onChange={() => patch({ [step.key]: v })}>
                {t(v ? 'q.yes' : 'q.no')}
              </Choice>
            ))}
          </div>
        )}

        {step.kind === 'house' && (
          <div className="choices">
            {HOUSES.map((h) => (
              <Choice key={h} name="houseType" checked={draft.houseType === h} onChange={() => patch({ houseType: h })}>
                {t(`house.${h}` as Key)}
              </Choice>
            ))}
          </div>
        )}
      </fieldset>

      <div className="row">
        <button type="button" className="btn ghost" onClick={() => (i === 0 ? go('start') : setI(i - 1))}>
          {t('q.back')}
        </button>
        <button type="button" className="btn primary" onClick={next}>
          {last ? t('q.make') : t('q.next')}
        </button>
      </div>
    </main>
  )
}
