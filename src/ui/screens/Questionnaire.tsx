import { Accessibility, Baby, Dices, Building2, Car, Home, Minus, PawPrint, PersonStanding, Pill, Plus, TreePine, User, Users, Waves, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DEFAULT_PROFILE } from '../../core/plan'
import { randomHousehold } from '../../core/night'
import { rng } from '../../core/game'
import type { HouseholdProfile, HouseType } from '../../core/types'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { loadStormMap } from '../components/load-map'
import { useApp } from '../ctx'

type CountKey = 'adults' | 'children' | 'babies' | 'olderAdults' | 'pets'
type BoolKey = 'medicalNeeds' | 'mobilityNeeds' | 'hasVehicle'

const COUNTS: { key: CountKey; label: Key; icon: LucideIcon }[] = [
  { key: 'adults', label: 'q.adults', icon: User },
  { key: 'children', label: 'q.children', icon: PersonStanding },
  { key: 'babies', label: 'q.babies', icon: Baby },
  { key: 'olderAdults', label: 'q.olderAdults', icon: Users },
  { key: 'pets', label: 'q.pets', icon: PawPrint },
]
const NEEDS: { key: BoolKey; label: Key; icon: LucideIcon }[] = [
  { key: 'medicalNeeds', label: 'q.medicalShort', icon: Pill },
  { key: 'mobilityNeeds', label: 'q.mobilityShort', icon: Accessibility },
  { key: 'hasVehicle', label: 'q.vehicleShort', icon: Car },
]
const HOUSES: { id: HouseType; icon: LucideIcon }[] = [
  { id: 'concrete', icon: Home },
  { id: 'wood', icon: TreePine },
  { id: 'apartment', icon: Building2 },
  { id: 'lowlying', icon: Waves },
]

/** One screen, no steps: counters, a few toggles and the home type. Everything has a sensible default. */
export function Questionnaire() {
  const { t, go, set, profile, resetPacked, nextGame } = useApp()
  const [draft, setDraft] = useState<HouseholdProfile>(profile)
  const patch = (p: Partial<HouseholdProfile>) => setDraft((d) => ({ ...d, ...p }))

  // Start downloading the map while the player fills this in.
  useEffect(() => {
    void loadStormMap()
  }, [])

  const start = (p: HouseholdProfile) => {
    // Keep the plan's ticks when the household did not change; a new household means a new plan.
    const same = JSON.stringify(p) === JSON.stringify(profile)
    set(same ? { profile: p, hasPlan: true } : { profile: p, hasPlan: true, ticked: [] })
    resetPacked()
    go(nextGame === 'bag' ? 'bag' : 'replay')
  }

  return (
    <main className="screen questions-screen" id="main">
      <div className="q-head">
        <img className="q-duppy" src={img("duppy-warning.webp")} alt="" width={72} height={72} />
        <div>
          <h1 className="q-title">{t('q.title')}</h1>
          <p className="muted">{t('q.hint')}</p>
        </div>
      </div>

      <fieldset className="q-block">
        <legend className="field-label">{t('q.people')}</legend>
        <div className="counters">
          {COUNTS.map(({ key, label, icon: Icon }) => (
            <div key={key} className="counter">
              <Icon aria-hidden size={22} />
              <span className="counter-label" id={`c-${key}`}>
                {t(label)}
              </span>
              <div className="counter-ctrl">
                <button type="button" className="btn round sm" aria-label={`${t(label)} −`} onClick={() => patch({ [key]: Math.max(0, draft[key] - 1) })}>
                  <Minus aria-hidden size={16} />
                </button>
                <output className="count" aria-labelledby={`c-${key}`}>
                  {draft[key]}
                </output>
                <button type="button" className="btn round sm" aria-label={`${t(label)} +`} onClick={() => patch({ [key]: Math.min(20, draft[key] + 1) })}>
                  <Plus aria-hidden size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="q-block">
        <legend className="field-label">{t('q.needs')}</legend>
        <div className="chips">
          {NEEDS.map(({ key, label, icon: Icon }) => (
            <label key={key} className={`chip${draft[key] ? ' selected' : ''}`}>
              <input type="checkbox" className="sr-only" checked={draft[key]} onChange={(e) => patch({ [key]: e.target.checked })} />
              <Icon aria-hidden size={18} /> {t(label)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="q-block">
        <legend className="field-label">{t('q.house')}</legend>
        <div className="chips">
          {HOUSES.map(({ id, icon: Icon }) => (
            <label key={id} className={`chip${draft.houseType === id ? ' selected' : ''}`}>
              <input type="radio" name="houseType" className="sr-only" checked={draft.houseType === id} onChange={() => patch({ houseType: id })} />
              <Icon aria-hidden size={18} /> {t(`house.${id}` as Key)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="row q-actions">
        <button type="button" className="btn ghost" onClick={() => go('start')}>
          {t('q.back')}
        </button>
        <button type="button" className="btn ghost" onClick={() => start(DEFAULT_PROFILE)}>
          {t('q.quick')}
        </button>
        <button type="button" className="btn ghost" onClick={() => start(randomHousehold(rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)))}>
          <Dices aria-hidden size={18} /> {t('q.random')}
        </button>
        <button type="button" className="btn primary big" onClick={() => start(draft)}>
          {t('q.make')}
        </button>
      </div>
    </main>
  )
}
