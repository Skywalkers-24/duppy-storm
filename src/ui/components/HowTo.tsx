import type { Key } from '../../i18n'
import { useApp } from '../ctx'

/** Numbered "How to play" steps shown before a game starts. */
export function HowTo({ steps, className = '' }: { steps: Key[]; className?: string }) {
  const { t } = useApp()
  return (
    <section className={`howto ${className}`} aria-labelledby="howto-h">
      <h2 id="howto-h" className="h2">
        {t('howto.title')}
      </h2>
      <ol>
        {steps.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ol>
    </section>
  )
}
