import { Download, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LANGS } from '../../i18n'
import type { Lang } from '../../core/types'
import { useApp } from '../ctx'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
}

export function Header() {
  const { t, lang, calm, sound, set, screen, go } = useApp()
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  return (
    <header className="topbar">
      {/* The brand is the way home from any screen. */}
      <button type="button" className="brand" onClick={() => go("start")} aria-current={screen === "start" ? "page" : undefined}>
        <img src={`${import.meta.env.BASE_URL}img/logo-mark.webp`} alt="" width={28} height={28} />
        <span>{t("app.title")}</span>
        <span className="sr-only"> · {t("nav.home")}</span>
      </button>
      <div className="topbar-controls">
        <label className="field-inline">
          <span className="sr-only">{t('lang.label')}</span>
          <select value={lang} onChange={(e) => set({ lang: e.target.value as Lang })} aria-label={t('lang.label')}>
            {LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {/* One Sound switch for the whole app (WCAG 1.4.2): wind, thunder, heartbeat and tap sounds. */}
        <button type="button" className="btn ghost small sound-toggle" aria-pressed={sound} aria-label={t("sound.label")} onClick={() => set({ sound: !sound })}>
          {sound ? <Volume2 aria-hidden size={18} /> : <VolumeX aria-hidden size={18} />}
          <span className="sound-text">{t('sound.label')}</span>
        </button>
        <label className="toggle">
          <input type="checkbox" checked={calm} title={t('calm.toggle')} aria-label={t('calm.toggle')} onChange={(e) => set({ calm: e.target.checked })} />
          <span>{t('calm.label')}</span>
        </label>
        {installEvent && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              void installEvent.prompt()
              setInstallEvent(null)
            }}
          >
            <Download aria-hidden size={16} /> {t('install.button')}
          </button>
        )}
      </div>
    </header>
  )
}

/** "Not an official warning" (safety.md rule 1). Shown on the start screen and as the first plan note. */
export function Disclaimer() {
  const { t } = useApp()
  return <p className="disclaimer-note">{t('disclaimer')}</p>
}
