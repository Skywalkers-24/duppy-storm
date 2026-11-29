import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { categoryFor } from '../../core/dread'
import { fetchLiveStorms, type LiveResult } from '../../core/storms-live'
import { PLACES } from '../../data/locations'
import { STORMS } from '../../data/storms'
import { useApp } from '../ctx'

/** Decorative spiral. Spins slowly unless Calm mode or reduced motion is on (see CSS). */
function HeroStorm() {
  const arm = (() => {
    let d = ''
    for (let i = 0; i <= 28; i++) {
      const f = i / 28
      const th = f * 2.4 * Math.PI
      const r = 46 * (0.1 + 0.9 * f)
      d += `${i ? 'L' : 'M'}${(60 + r * Math.cos(th)).toFixed(1)},${(60 + r * Math.sin(th)).toFixed(1)}`
    }
    return d
  })()
  return (
    <svg className="hero-storm" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="58" className="hero-halo" />
      <g className="hero-spin">
        <path d={arm} className="hero-arm" fill="none" />
        <path d={arm} className="hero-arm" fill="none" transform="rotate(180 60 60)" />
      </g>
      <circle cx="60" cy="60" r="4" className="hero-eye" />
    </svg>
  )
}

const LIVE_ENABLED = import.meta.env.VITE_LIVE_ENABLED === 'true'

export function Start() {
  const { t, go, set, placeId, custom, stormId, hasPlan } = useApp()
  const [msg, setMsg] = useState('')
  const [live, setLive] = useState<LiveResult | null>(null)
  const storm = STORMS.find((s) => s.id === stormId) ?? STORMS[0]

  // Live storm watch: only when the host provides the /api/storms proxy and the device is online.
  useEffect(() => {
    if (!LIVE_ENABLED) return
    let alive = true
    void fetchLiveStorms({ online: navigator.onLine }).then((r) => alive && setLive(r))
    return () => {
      alive = false
    }
  }, [])

  const locate = () => {
    if (!navigator.geolocation) return setMsg(t('start.locationDenied'))
    setMsg(t('start.locating'))
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({ custom: { lat: pos.coords.latitude, lon: pos.coords.longitude } })
        setMsg('')
      },
      () => setMsg(t('start.locationDenied')),
      { timeout: 8000 },
    )
  }

  return (
    <main className="screen start" id="main">
      <motion.div className="hero" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
        <HeroStorm />
        <div>
          <h1 className="title">{t('app.title')}</h1>
          <p className="tagline">{t('app.tagline')}</p>
        </div>
      </motion.div>

      {LIVE_ENABLED && (
        <section className="card live" aria-labelledby="live-h">
          <h2 id="live-h" className="h2">
            {t('start.live.title')}
          </h2>
          <output className="muted">
            {live === null || !live.ok
              ? t('start.live.off')
              : live.storms.length === 0
                ? t('start.live.none')
                : t('start.live.some', { names: live.storms.map((s) => s.name).join(', ') })}
          </output>
        </section>
      )}

      <div className="card stack">
        <label className="field">
          <span>{t('start.where')}</span>
          <select value={custom ? 'custom' : placeId} onChange={(e) => set({ placeId: e.target.value, custom: null })}>
            {custom && (
              <option value="custom">
                📍 {custom.lat.toFixed(2)}, {custom.lon.toFixed(2)}
              </option>
            )}
            {PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn ghost" onClick={locate}>
          {t('start.useLocation')}
        </button>
        {msg && <output className="muted">{msg}</output>}

        <fieldset className="storm-pick">
          <legend className="field-label">{t('start.storm')}</legend>
          <div className="storm-cards">
            {STORMS.map((s) => (
              <label key={s.id} className={`storm-card${s.id === storm.id ? ' selected' : ''}`}>
                <input type="radio" name="storm" className="sr-only" checked={s.id === storm.id} onChange={() => set({ stormId: s.id })} />
                <strong>
                  {s.name} <span className="muted-inline">{s.year}</span>
                </strong>
                <small>
                  {t('replay.category', { n: categoryFor(s.peakKt) })} · {t('storm.peak', { kt: s.peakKt })}
                </small>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="muted">{t('start.whatif', { name: storm.name, year: storm.year })}</p>
      </div>

      <div className="row">
        <motion.button type="button" className="btn primary big" whileTap={{ scale: 0.97 }} onClick={() => go('questions')}>
          {t('start.begin')}
        </motion.button>
        {hasPlan && (
          <button type="button" className="btn ghost" onClick={() => go('plan')}>
            {t('plan.title')}
          </button>
        )}
      </div>

      <section className="card how" aria-labelledby="how-h">
        <h2 id="how-h" className="h2">
          {t('start.how')}
        </h2>
        <ol className="steps">
          {(['start.step1', 'start.step2', 'start.step3'] as const).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ol>
      </section>
    </main>
  )
}
