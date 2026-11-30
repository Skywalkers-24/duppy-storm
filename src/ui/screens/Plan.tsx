import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toAdviceRequest } from '../../core/advice'
import { fetchAdvice } from '../../core/advice-client'
import { readiness } from '../../core/plan'
import type { EmergencyCard, KitCategory } from '../../core/types'
import type { Key } from '../../i18n'
import { useApp } from '../ctx'
import { img } from "../assets"
import { KitIcon } from "../components/KitIcon"

const ORDER: KitCategory[] = ['water', 'food', 'health', 'light', 'tools', 'baby', 'pets', 'comfort']

export function Plan() {
  const { t, go, plan, ticked, toggleTick, profile, lang, card, set, setNextGame } = useApp()
  const pct = readiness(plan, ticked)
  const setCard = (field: keyof EmergencyCard, value: string) => set({ card: { ...card, [field]: value.slice(0, 200) } })
  const [advice, setAdvice] = useState<{ key: string; text: string } | null>(null)
  const adviceKey = `${lang}|${JSON.stringify(profile)}`
  const ai = advice?.key === adviceKey ? advice.text : null
  const done = plan.kit.filter((k) => ticked.includes(k.id)).length

  // Optional AI summary. Off unless the host sets VITE_ADVICE_ENABLED=true; any problem keeps the template text.
  useEffect(() => {
    if (import.meta.env.VITE_ADVICE_ENABLED !== 'true') return
    let live = true
    void fetchAdvice(toAdviceRequest(profile, lang), { online: navigator.onLine }).then((r) => {
      if (live && r.source !== "template") setAdvice({ key: adviceKey, text: r.text })
    })
    return () => {
      live = false
    }
  }, [profile, lang, adviceKey])

  return (
    <main className="screen plan" id="main">
      <header className="plan-head">
        <h1 className="title">{t('plan.title')}</h1>
        <p className="tagline">{t('plan.summary', { days: plan.horizonDays, people: plan.people })}</p>
      <div className="row no-print">
        <button type="button" className="btn primary" onClick={() => window.print()}>
          <Printer aria-hidden size={18} /> {t('plan.print')}
        </button>
        <button type="button" className="btn ghost" onClick={() => go('replay')}>
          {t('plan.replay')}
        </button>
        <button type="button" className="btn ghost" onClick={() => {
          // The household form leads into a game; from the plan that is always The Long Night.
          setNextGame('night')
          go('questions')
        }}>
          {t('plan.edit')}
        </button>
      </div>
      </header>
      <div className="plan-col plan-col-1">
      <section className="card ring-card" aria-labelledby="ring-h">
        <svg className="ring" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="34" className="ring-bg" fill="none" />
          <circle cx="40" cy="40" r="34" className="ring-fg" fill="none" strokeDasharray={`${(pct / 100) * 213.6} 213.6`} transform="rotate(-90 40 40)" />
          <text x="40" y="46" textAnchor="middle" className="ring-text">{pct}</text>
        </svg>
        <div>
          <h2 id="ring-h" className="h2">{t("plan.score")}</h2>
          <p className="muted">{t("plan.scoreOf", { pct })}</p>
          <progress className="progress" max={plan.kit.length} value={done} aria-label={`${done} / ${plan.kit.length}`} />
        </div>
      </section>

      <section className="card" aria-labelledby="adv-h">
        <h2 id="adv-h" className="h2">
          {t('plan.advice')}
        </h2>
        <p>{ai ?? t('advice.template')}</p>
        {ai && <p className="muted">{t('plan.adviceAi')}</p>}
      </section>
      <section className="card emergency" aria-labelledby="ec-h">
        <h2 id="ec-h" className="h2">{t("card.title")}</h2>
        <p className="muted">{t("card.hint")}</p>
        {(['meeting', 'contact', 'shelter', 'medical'] as const).map((f) => (
          <label key={f} className="field">
            <span>{t(`card.${f}` as Key)}</span>
            <input type="text" value={card[f]} maxLength={200} autoComplete="off" onChange={(e) => setCard(f, e.target.value)} />
          </label>
        ))}
      </section>
      </div>
      <div className="plan-col plan-col-2">

      <section aria-labelledby="kit-h">
        <h2 id="kit-h" className="h2">
          {t('plan.kit')}
        </h2>
        {ORDER.map((cat) => {
          const items = plan.kit.filter((k) => k.category === cat)
          if (!items.length) return null
          return (
            <fieldset key={cat} className="card group">
              <legend>{t(`cat.${cat}` as Key)}</legend>
              {items.map((k) => (
                <label key={k.id} className={`check p-${k.priority}`}>
                  <input type="checkbox" checked={ticked.includes(k.id)} onChange={() => toggleTick(k.id)} />
                  <KitIcon className="check-icon" id={k.id} size={32} />
                  <span>
                    {t(`kit.${k.id}` as Key)}
                    <small>
                      {' '}
                      · {k.quantity} {t(`unit.${k.unit}` as Key)} · {t(`plan.priority.${k.priority}` as Key)}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>
          )
        })}
      </section>
      </div>
      <div className="plan-col plan-col-3">

      <section className="card" aria-labelledby="tl-h">
        <h2 id="tl-h" className="h2">
          {t('plan.timeline')}
        </h2>
        <ol className="timeline">
          {plan.timeline.map((s) => (
            <li key={s.id} className={`p-${s.priority}`}>
              <b>{t('plan.hoursBefore', { h: s.hoursBefore })}</b> {t(`step.${s.id}` as Key)}
            </li>
          ))}
        </ol>
      </section>

      <section className="card" aria-labelledby="ev-h">
        <h2 id="ev-h" className="h2">
          {t('plan.evacuation')}
        </h2>
        <ul className="list">
          {plan.evacuation.map((e) => (
            <li key={e}>{t(`evac.${e}` as Key)}</li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="doc-h">
        <h2 id="doc-h" className="h2 with-icon">
          <img src={img("kit-documents.webp")} alt="" width={32} height={32} loading="lazy" />
          {t('plan.documents')}
        </h2>
        <ul className="list">
          {plan.documents.map((d) => (
            <li key={d}>{t(`doc.${d}` as Key)}</li>
          ))}
        </ul>
      </section>

      <section className="card notes" aria-labelledby="nt-h">
        <h2 id="nt-h" className="h2">
          {t('plan.notes')}
        </h2>
        <ul className="list">
          {plan.notes.map((n) => (
            <li key={n}>{t(`note.${n}` as Key)}</li>
          ))}
        </ul>
      </section>

      </div>
    </main>
  )
}
