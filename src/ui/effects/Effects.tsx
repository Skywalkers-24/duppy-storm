import { useEffect, useRef, useState } from 'react'
import { FlashLimiter } from '../../core/flash'
import type { Stage } from '../../core/types'

/** Rain streaks. Density and slant follow dread. Calm mode keeps it gentle. */
export function RainCanvas({ dread, calm }: { dread: number; calm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const dreadRef = useRef(dread)
  useEffect(() => {
    dreadRef.current = dread
  }, [dread])
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let raf = 0
    let drops: { x: number; y: number; l: number; v: number }[] = []
    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)
    const frame = () => {
      const d = dreadRef.current / 100
      const target = Math.floor((calm ? 40 : 40 + 520) * (d > 0.15 ? d : 0))
      while (drops.length < target) drops.push({ x: Math.random() * canvas.width, y: -20, l: 10 + Math.random() * 18, v: 8 + Math.random() * 10 })
      if (drops.length > target) drops = drops.slice(0, target)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (drops.length === 0) {
        // No rain at this dread: keep checking, but skip the drawing work.
        raf = requestAnimationFrame(frame)
        return
      }
      ctx.strokeStyle = `rgba(190,215,225,${0.15 + 0.3 * d})`
      ctx.lineWidth = 1
      const slant = (calm ? 0.1 : 0.15 + 0.6 * d) * 10
      ctx.beginPath()
      for (const p of drops) {
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x + slant, p.y + p.l)
        p.x += slant * 0.6
        p.y += p.v * (calm ? 0.6 : 1)
        if (p.y > canvas.height) {
          p.y = -20
          p.x = Math.random() * canvas.width
        }
      }
      ctx.stroke()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [calm])
  return <canvas ref={ref} className="fx fx-rain" aria-hidden="true" />
}

/** Single lightning flashes, rate-limited. Never runs in calm mode. */
export function Lightning({ stage, calm, running, onThunder }: { stage: Stage; calm: boolean; running: boolean; onThunder: () => void }) {
  const [flash, setFlash] = useState(false)
  const limiter = useRef(new FlashLimiter(3))
  const cb = useRef(onThunder)
  useEffect(() => {
    cb.current = onThunder
  }, [onThunder])
  const active = !calm && running && (stage === 'terror' || stage === 'landfall')
  useEffect(() => {
    if (!active) return
    // Every timer is tracked, so leaving the screen cancels a pending flash-off or thunder.
    const timers = new Set<number>()
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id)
        fn()
      }, ms)
      timers.add(id)
    }
    const schedule = () => {
      const wait = (stage === 'landfall' ? 1800 : 3500) + Math.random() * 3500
      later(() => {
        if (limiter.current.tryFlash(performance.now())) {
          setFlash(true)
          later(() => setFlash(false), 140)
          later(() => cb.current(), 350 + Math.random() * 900)
        }
        schedule()
      }, wait)
    }
    schedule()
    return () => {
      for (const id of timers) window.clearTimeout(id)
      setFlash(false)
    }
  }, [active, stage])
  return <div className={`fx fx-flash${flash ? ' on' : ''}`} aria-hidden="true" />
}

/** At landfall the screen goes dark except a circle that follows the pointer. */
export function Flashlight({ stage, calm }: { stage: Stage; calm: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      ref.current?.style.setProperty('--fx', `${e.clientX}px`)
      ref.current?.style.setProperty('--fy', `${e.clientY}px`)
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  const on = stage === 'landfall'
  return <div ref={ref} className={`fx fx-dark${on ? ' on' : ''}${calm ? ' calm' : ''}`} aria-hidden="true" />
}

/** Cracks creep across the glass as dread rises. */
export function Cracks({ dread, calm }: { dread: number; calm: boolean }) {
  const opacity = calm ? 0 : Math.max(0, (dread - 55) / 45)
  return (
    <svg className="fx fx-cracks" style={{ opacity }} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M72 0 L66 18 L74 30 L60 46 L68 58 L52 74 L58 100" />
      <path d="M66 18 L48 22 L36 14" />
      <path d="M60 46 L40 52 L22 48" />
      <path d="M52 74 L34 80 L20 100" />
      <path d="M74 30 L90 36 L100 32" />
    </svg>
  )
}
