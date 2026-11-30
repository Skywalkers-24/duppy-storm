import { Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CardOption, DecisionCard } from '../../core/game'
import type { Key } from '../../i18n'
import { img } from '../assets'
import { useApp } from '../ctx'

/**
 * One decision moment in The Long Night. The storm pauses; the player taps every step they take now,
 * locks in, and sees which were right, which were traps (with the reason) and which they missed.
 */
export function DecisionDialog({
  card,
  options,
  onDone,
}: {
  card: DecisionCard
  options: CardOption[]
  onDone: (chosenSteps: string[], pickedMyths: string[]) => void
}) {
  const { t } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const label = (o: CardOption) => t((o.kind === 'step' ? `step.${o.id}` : `myth.${o.id}`) as Key)
  const finish = () => {
    const steps = options.filter((o) => o.kind === 'step' && picked.includes(o.id)).map((o) => o.id)
    const myths = options.filter((o) => o.kind === 'myth' && picked.includes(o.id)).map((o) => o.id)
    ref.current?.close()
    onDone(steps, myths)
  }
  const after = card.hoursBefore < 0

  return (
    <dialog ref={ref} className="decision" aria-labelledby="dc-h" onCancel={(e) => e.preventDefault()}>
      <div className="decision-head">
        <img src={img(after ? 'duppy-calm.webp' : card.hoursBefore <= 12 ? 'duppy-scary.webp' : 'duppy-warning.webp')} alt="" width={64} height={64} />
        <div>
          <h2 id="dc-h" className="h2">
            {after ? t('event.after') : t('event.title', { h: card.hoursBefore })}
          </h2>
          <p className="muted">{revealed ? '' : t('event.ask')}</p>
        </div>
      </div>
      <ul className="decision-options">
        {options.map((o) => {
          const on = picked.includes(o.id)
          const verdict = !revealed ? null : o.kind === 'myth' ? (on ? 'trap' : 'dodged') : on ? 'right' : 'missed'
          return (
            <li key={o.id} className={verdict ? `verdict-${verdict}` : ''}>
              <button type="button" className={`decision-option${on ? ' on' : ''}`} aria-pressed={on} disabled={revealed} onClick={() => toggle(o.id)}>
                {verdict === 'right' && <Check aria-hidden size={18} />}
                {verdict === 'trap' && <X aria-hidden size={18} />}
                <span>{label(o)}</span>
              </button>
              {verdict === 'trap' && (
                <p className="verdict-note">
                  <strong>{t('event.wrong')}:</strong> {t(`myth.${o.id}.why` as Key)}
                </p>
              )}
              {verdict === 'missed' && <p className="verdict-note">{t('night.missed')}</p>}
              {verdict === 'right' && <p className="verdict-note good">{t('event.right')}</p>}
            </li>
          )
        })}
      </ul>
      <div className="row">
        {!revealed ? (
          <button type="button" className="btn primary big" onClick={() => setRevealed(true)}>
            {t('night.lock')}
          </button>
        ) : (
          <button type="button" className="btn primary big" onClick={finish} autoFocus>
            {t('event.continue')}
          </button>
        )}
      </div>
    </dialog>
  )
}
