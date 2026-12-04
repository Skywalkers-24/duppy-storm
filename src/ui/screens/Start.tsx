import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { categoryFor } from '../../core/dread'
import { fetchLiveStorms, type LiveResult } from '../../core/storms-live'
import { fetchPlaceName, formatCoords } from '../../core/place-name'
import { PLACES } from '../../data/locations'
import { RUNGS, STORMS } from '../../data/storms'
import { Disclaimer } from '../components/Header'
import { useApp } from '../ctx'
import { img, scene } from "../assets"

const LIVE_ENABLED = import.meta.env.VITE_LIVE_ENABLED === 'true'

export function Start() {
  const { t, go, set, placeId, custom, customName, stormId, hasPlan, lang, openStorms, stormsDone } = useApp()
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

  // Only the latest tap may name the place (a slow reply must not rename a newer location).
  const lookup = useRef(0)
  const locate = () => {
    if (!navigator.geolocation) return setMsg(t('start.locationDenied'))
    setMsg(t('start.locating'))
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lon: pos.coords.longitude }
        set({ custom: c, customName: null })
        const id = ++lookup.current
        void fetchPlaceName(c.lat, c.lon, lang).then((name) => name && id === lookup.current && set({ customName: name }))
        setMsg('')
      },
      () => setMsg(t('start.locationDenied')),
      { timeout: 8000 },
    )
  }

  return (
    <main className="screen start" id="main">
      <figure className="banner">
        <img className="banner-scene" {...scene("hero-haunted")} sizes="(max-width: 1024px) 100vw, 60vw" alt="" width={960} height={540} fetchPriority="high" />
        <img className="banner-duppy" src={img("duppy-warning.webp")} alt="" width={160} height={160} />
      </figure>
      <motion.div className="hero" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
        <img className="hero-logo" src={img("logo-mark.webp")} alt="" width={96} height={96} />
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
          <select value={custom ? 'custom' : placeId} onChange={(e) => {
            if (e.target.value === 'custom') return
            lookup.current++
            set({ placeId: e.target.value, custom: null, customName: null })
          }}>
            {custom && (
              <option value="custom">
                📍 {customName ? `${customName} (${formatCoords(custom.lat, custom.lon)})` : formatCoords(custom.lat, custom.lon)}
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
        {custom && customName && <p className="osm-credit">{t("start.osm")}</p>}

        <fieldset className="storm-pick">
          <legend className="field-label">{t('start.storm')}</legend>
          <div className="storm-cards">
            {RUNGS.map((s, i) => {
              const open = openStorms.has(s.id)
              return (
                <label key={s.id} className={`storm-card${s.id === storm.id ? ' selected' : ''}${open ? '' : ' locked'}`}>
                  <input type="radio" name="storm" className="sr-only" checked={s.id === storm.id} disabled={!open} onChange={() => set({ stormId: s.id })} />
                  <span className="rung">{t('ladder.rung', { n: i + 1 })}{stormsDone.includes(s.id) ? ' ✓' : ''}</span>
                  <strong>
                    {open ? '' : '🔒 '}{s.name} <span className="muted-inline">{s.year}</span>
                  </strong>
                  <small>
                    {open ? `${t('replay.category', { n: categoryFor(s.peakKt) })} · ${t('storm.peak', { kt: s.peakKt })}` : t('ladder.locked', { name: RUNGS[i - 1]?.name ?? '' })}
                  </small>
                </label>
              )
            })}
          </div>
        </fieldset>
        <p className="muted">{t('start.whatif', { name: storm.name, year: storm.year })}</p>
        <Disclaimer />
        <div className="row start-actions">
          <motion.button type="button" className="btn primary big" whileTap={{ scale: 0.97 }} onClick={() => go('games')}>
            {t('start.begin')}
          </motion.button>
          {hasPlan && (
            <button type="button" className="btn ghost" onClick={() => go('plan')}>
              {t('plan.title')}
            </button>
          )}
        </div>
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
        <div className="row">
          <button type="button" className="btn ghost small" onClick={() => go("intro")}>
            {t("start.replayIntro")}
          </button>
          <a className="btn ghost small" href="https://youtu.be/_1LNAlOpfMc" target="_blank" rel="noopener noreferrer">
            {t("start.demo")}
          </a>
        </div>
      </section>
    </main>
  )
}
