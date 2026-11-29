import { Download, Share2 } from 'lucide-react'
import { useEffect } from 'react'
import { curvePath, downsample, xAt } from '../../core/curve'
import { STORMS } from '../../data/storms'
import type { Key } from '../../i18n'
import { useApp } from '../ctx'

function drawCard(opts: { title: string; score: string; storm: string; tag: string; ok: boolean }): HTMLCanvasElement | null {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const x = c.getContext('2d')
  if (!x) return null
  const g = x.createLinearGradient(0, 0, 0, c.height)
  g.addColorStop(0, opts.ok ? '#f4ecdc' : '#0f161a')
  g.addColorStop(1, opts.ok ? '#9ad7cf' : '#040607')
  x.fillStyle = g
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = opts.ok ? '#14262c' : '#f0f4f3'
  x.textAlign = 'center'
  x.font = 'bold 84px sans-serif'
  x.fillText('Duppy Storm', 540, 240)
  x.font = 'bold 72px sans-serif'
  wrap(x, opts.title, 540, 560, 900, 90)
  x.font = '52px sans-serif'
  wrap(x, opts.score, 540, 800, 900, 70)
  x.font = '44px sans-serif'
  x.fillText(opts.storm, 540, 1000)
  x.font = 'italic 44px sans-serif'
  x.fillText(opts.tag, 540, 1240)
  return c
}

function wrap(x: CanvasRenderingContext2D, text: string, cx: number, y: number, max: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (x.measureText(test).width > max && line) {
      x.fillText(line, cx, y)
      line = w
      y += lh
    } else line = test
  }
  x.fillText(line, cx, y)
}

const CW = 600
const CH = 150

export function Survived() {
  const { t, go, plan, packed, stormId, resetPacked, history, packMarks, calm } = useApp()
  const storm = STORMS.find((s) => s.id === stormId) ?? STORMS[0]
  const critical = plan.kit.filter((k) => k.priority === 'critical')
  const missing = critical.filter((k) => !packed.includes(k.id))
  const ok = missing.length === 0
  const title = ok ? t('survived.title') : t('survived.failed')
  const score = t('survived.score', { done: critical.length - missing.length, total: critical.length })
  const curve = downsample(history, 100)
  const peak = history.length ? Math.max(...history) : 0

  // Sunrise celebration. Skipped in Calm mode. The package loads only when needed.
  useEffect(() => {
    if (!ok || calm) return
    let cancelled = false
    void import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled) return
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.35 }, colors: ['#0b6b66', '#f4b942', '#9ad7cf', '#ffffff'], disableForReducedMotion: true })
    })
    return () => {
      cancelled = true
    }
  }, [ok, calm])

  const card = () => drawCard({ title, score, storm: `${storm.name} ${storm.year}`, tag: t('app.tagline'), ok })
  const download = () => {
    const c = card()
    if (!c) return
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = 'duppy-storm.png'
    a.click()
  }
  const share = () => {
    const c = card()
    c?.toBlob((blob) => {
      if (!blob) return download()
      const file = new File([blob], 'duppy-storm.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) void navigator.share({ files: [file], title: t('app.title'), text: `${title}. ${score}` }).catch(() => undefined)
      else download()
    })
  }

  return (
    <main className={`screen survived ${ok ? 'ok' : 'bad'}`} id="main">
      <h1 className="title">{title}</h1>
      <p className="tagline">{score}</p>

      {curve.length > 1 && (
        <section className="card" aria-labelledby="curve-h">
          <h2 id="curve-h" className="h2">
            {t('survived.curve')}
          </h2>
          <svg className="curve" viewBox={`0 0 ${CW} ${CH}`} role="img" aria-label={`${t('survived.curveAlt')} ${t('survived.peak', { n: peak })}`}>
            <path d={`${curvePath(curve, CW, CH)}L${xAt(1, CW)},${CH - 4}L${xAt(0, CW)},${CH - 4}Z`} className="curve-area" />
            <path d={curvePath(curve, CW, CH)} className="curve-line" fill="none" />
            {packMarks.map((p, i) => (
              <line key={i} x1={xAt(p, CW)} x2={xAt(p, CW)} y1={4} y2={CH - 4} className="curve-mark" />
            ))}
          </svg>
          <p className="muted">{t('survived.peak', { n: peak })}</p>
        </section>
      )}

      {ok ? (
        <p className="card">{t('survived.great')}</p>
      ) : (
        <section className="card" aria-labelledby="miss-h">
          <h2 id="miss-h" className="h2">
            {t('survived.missing')}
          </h2>
          <ul className="list">
            {missing.map((k) => (
              <li key={k.id}>
                {t(`kit.${k.id}` as Key)} · {k.quantity} {t(`unit.${k.unit}` as Key)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="row">
        <button type="button" className="btn primary" onClick={() => go('plan')}>
          {t('survived.plan')}
        </button>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn ghost" onClick={share}>
            <Share2 aria-hidden size={18} /> {t('survived.shareNative')}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={download}>
          <Download aria-hidden size={18} /> {t('survived.share')}
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            resetPacked()
            go('replay')
          }}
        >
          {t('survived.again')}
        </button>
      </div>
    </main>
  )
}
