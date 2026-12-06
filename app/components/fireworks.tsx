import { useEffect, useRef } from 'react'

import { type Burst, TONES, createBurst, easeOutExpo, isDone } from '../lib/fireworks'

import './fireworks.css'

/**
 * Click / tap fireworks on a fixed full-screen canvas. Decorative: aria-hidden,
 * pointer-events none, so it can never swallow a click meant for the page.
 *
 * Does nothing under prefers-reduced-motion — checked per click, so toggling the
 * OS setting mid-session takes effect without a reload. The animation loop only
 * runs while a burst is alive.
 */
export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let bursts: Burst[] = []
    let raf = 0
    let dpr = 1
    let tones: string[] = []

    const resize = () => {
      dpr = window.devicePixelRatio || 1
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
    }

    const frame = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      bursts = bursts.filter((b) => !isDone(b, now))

      for (const b of bursts) {
        const age = now - b.born

        const ringT = Math.min(age / b.ringDuration, 1)
        const ringAlpha = Math.max(0, 1 - age / 500)
        if (ringAlpha > 0) {
          ctx.globalAlpha = ringAlpha
          ctx.beginPath()
          ctx.arc(b.x, b.y, b.ringRadius * easeOutExpo(ringT), 0, Math.PI * 2)
          ctx.lineWidth = 6 * (1 - easeOutExpo(ringT))
          ctx.strokeStyle = tones[b.particles[0].tone]
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        for (const p of b.particles) {
          const t = easeOutExpo(Math.min(age / p.duration, 1))
          const r = p.r0 * (1 - t)
          if (r > 0.1) {
            ctx.beginPath()
            ctx.arc(p.x0 + p.dx * t, p.y0 + p.dy * t, r, 0, Math.PI * 2)
            ctx.fillStyle = tones[p.tone]
            ctx.fill()
          }
        }
      }

      raf = bursts.length ? requestAnimationFrame(frame) : 0
      if (!raf) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }

    const onPointerDown = (e: PointerEvent) => {
      if (reduced.matches || (e.pointerType === 'mouse' && e.button !== 0)) return
      const root = document.documentElement
      // Read at the click, not once: the accent is on a different Radix scale every
      // ~18s, and a burst should be the colour the page is now.
      const style = getComputedStyle(root)
      tones = TONES.map((step) => style.getPropertyValue(`--accent-${step}`).trim())
      const rem = parseFloat(style.fontSize)
      bursts.push(createBurst(e.clientX, e.clientY, rem, performance.now()))
      if (!raf) raf = requestAnimationFrame(frame)
    }

    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  return <canvas ref={ref} className="fireworks" aria-hidden="true" />
}
