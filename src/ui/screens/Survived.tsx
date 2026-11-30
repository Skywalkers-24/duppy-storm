import { Download, Share2 } from 'lucide-react'
import { useEffect } from 'react'
import { curvePath, downsample, xAt } from '../../core/curve'
import { DECOY_REASONS, scoreRecord } from '../../core/game'
import { METER_IDS } from '../../core/night'
import { STORMS } from '../../data/storms'
import type { Key } from '../../i18n'
import { useApp } from '../ctx'
import { img } from '../assets'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => resolve(null)
    i.src = src
  })
}

/** 1080 x 1350 share card: the painted storm-to-sunrise background with a dark panel so the text stays readable. */
async function drawCard(opts: { title: string; score: string; storm: string; tag: string; ok: boolean }): Promise<HTMLCanvasElement | null> {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const x = c.getContext('2d')
  if (!x) return null
  const [bg, logo] = await Promise.all([loadImage(img('share-card-bg.jpg')), loadImage(img('logo-mark.webp'))])
  if (bg) x.drawImage(bg, 0, 0, c.width, c.height)
  else {
    const g = x.createLinearGradient(0, 0, 0, c.height)
    g.addColorStop(0, '#0f161a')
    g.addColorStop(1, '#9ad7cf')
    x.fillStyle = g
    x.fillRect(0, 0, c.width, c.height)
  }
  x.fillStyle = 'rgba(4, 6, 7, 0.62)'
  x.beginPath()
  x.roundRect(90, 300, 900, 760, 48)
  x.fill()
  if (logo) x.drawImage(logo, 440, 330, 200, 200)
  x.textAlign = 'center'
  x.fillStyle = '#f0f4f3'
  x.font = 'bold 76px sans-serif'
  x.fillText('Duppy Storm', 540, 610)
  x.fillStyle = opts.ok ? '#b8f2a2' : '#ff9484'
  x.font = 'bold 62px sans-serif'
  wrap(x, opts.title, 540, 720, 820, 76)
  x.fillStyle = '#f0f4f3'
  x.font = '46px sans-serif'
  wrap(x, opts.score, 540, 880, 820, 60)
  x.font = 'italic 40px sans-serif'
  wrap(x, `${opts.storm} · ${opts.tag}`, 540, 1000, 820, 50)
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
  const { t, go, plan, packed, stormId, resetPacked, history, packMarks, calm, run } = useApp()
  const breakdown = run ? scoreRecord(run) : null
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
  const download = async () => {
    const c = await card()
    if (!c) return
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = 'duppy-storm.png'
    a.click()
  }
  const share = async () => {
    const c = await card()
    c?.toBlob((blob) => {
      if (!blob) return void download()
      const file = new File([blob], 'duppy-storm.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) void navigator.share({ files: [file], title: t('app.title'), text: `${title}. ${score}` }).catch((e: unknown) => {
            // A cancelled share is fine. Anything else (Safari drops the tap after the async draw) falls back to a download.
            if (!(e instanceof DOMException && e.name === 'AbortError')) void download()
          })
      else void download()
    })
  }

  return (
    <main className={`screen survived ${ok ? 'ok' : 'bad'}`} id="main">
      <img className="result-art" src={img(ok ? "survived.webp" : "found-the-gaps.webp")} alt="" width={960} height={640} />
      <div className="side">
      <h1 className="title">{title}</h1>
      <p className="tagline">{score}</p>

      {run && breakdown && (
        <section className="card score-card" aria-labelledby="sc-h">
          <h2 id="sc-h" className="h2">
            {t('score.title', { score: breakdown.score })} · {t(`grade.${breakdown.grade}` as Key)}
          </h2>
          {run.newBest && <p className="best">{t('score.newBest')}</p>}
          <dl className="breakdown">
            <dt>{t('score.packing')}</dt>
            <dd>{breakdown.packing} / 40</dd>
            <dt>{t('score.steps')}</dt>
            <dd>{breakdown.steps} / 30</dd>
            <dt>{t('score.myths')}</dt>
            <dd>{breakdown.myths} / 15</dd>
            <dt>{t('score.events')}</dt>
            <dd>{breakdown.events} / 15</dd>
            {breakdown.decoys < 0 && (
              <>
                <dt>{t('score.decoys')}</dt>
                <dd>{breakdown.decoys}</dd>
              </>
            )}
            {breakdown.shelter < 0 && (
              <>
                <dt>{t('score.shelter')}</dt>
                <dd>{breakdown.shelter}</dd>
              </>
            )}
          </dl>
          {run.finalMeters && (
            <p className="final-meters">
              {METER_IDS.map((id) => `${t(`meter.${id}` as Key)} ${run.finalMeters?.[id] ?? 0}`).join(' · ')}
            </p>
          )}
          {run.newBadges.length > 0 && (
            <div className="new-badges">
              <h3 className="h3">{t('badges.new')}</h3>
              <ul className="badge-list">
                {run.newBadges.map((b) => (
                  <li key={b} className="earned">
                    <img src={img(`badge-${b.replace(/_/g, '-')}.webp`)} alt="" width={56} height={56} />
                    <span>{t(`badge.${b}` as Key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {run.mythsPicked.length > 0 && (
            <div className="lessons">
              <h3 className="h3">{t('score.lessons')}</h3>
              <ul className="list">
                {[...new Set(run.mythsPicked)].map((m) => (
                  <li key={m}>
                    <strong>{t(`myth.${m}` as Key)}</strong>: {t(`myth.${m}.why` as Key)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(run.decoyIds?.length ?? 0) > 0 && (
            <div className="lessons">
              <h3 className="h3">{t('score.decoyLessons')}</h3>
              <ul className="list">
                {[...new Set(run.decoyIds)].map((d) => (
                  <li key={d}>
                    <strong>{t(`decoy.${d}` as Key)}</strong>: {t((DECOY_REASONS.includes(d) ? `decoy.${d}.why` : 'decoy.why') as Key)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {run.difficulty !== 'hard' && breakdown.grade === 'ready' && (
            <button type="button" className="btn ghost small" onClick={() => go('games')}>
              {t('score.tryHarder', { level: t(run.difficulty === 'easy' ? 'diff.normal' : 'diff.hard') })}
            </button>
          )}
        </section>
      )}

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
        <button type="button" className="btn ghost" onClick={() => go('games')}>
          {t('games.title')}
        </button>
      </div>
      </div>
    </main>
  )
}
