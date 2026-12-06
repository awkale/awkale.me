/**
 * Click fireworks — the old site's anime.js burst, without anime.js: 24 discs
 * flying out ±200px and shrinking to nothing, plus one expanding ring that fades.
 * The easing is easeOutExpo, which is what gave the original its snap.
 *
 * This file is the pure part (particle maths); components/fireworks.tsx owns the
 * canvas and the event listeners.
 */

export type Particle = {
  x0: number
  y0: number
  dx: number
  dy: number
  r0: number
  /** Index into TONES: which accent step this particle is painted in. */
  tone: number
  duration: number
}

export type Burst = {
  x: number
  y: number
  born: number
  particles: Particle[]
  ringRadius: number
  ringDuration: number
}

export const PARTICLE_COUNT = 24
export const DISTANCE = 200

/** The accent steps a burst is painted in, lightest-to-strongest: --accent-8..11. */
export const TONES = [8, 9, 10, 11] as const

export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

const between = (min: number, max: number, rand: () => number) => min + rand() * (max - min)

/**
 * Each particle takes one of the accent's own steps (TONES), so a burst is the
 * current Radix scale in four shades, not a rainbow, and follows the page's colour
 * wheel. The component resolves the steps to colours. `rem` is the root font
 * size, as in the original.
 */
export function createBurst(x: number, y: number, rem: number, now: number, rand: () => number = Math.random): Burst {
  return {
    x,
    y,
    born: now,
    ringRadius: between(rem * 8.75, rem * 11.25, rand),
    ringDuration: between(1200, 1800, rand),
    particles: Array.from({ length: PARTICLE_COUNT }, () => ({
      x0: x,
      y0: y,
      dx: between(-DISTANCE, DISTANCE, rand),
      dy: between(-DISTANCE, DISTANCE, rand),
      r0: between(rem, rem * 2, rand),
      tone: Math.min(TONES.length - 1, Math.floor(rand() * TONES.length)),
      duration: between(1200, 1800, rand),
    })),
  }
}

/** True once every part of the burst has finished. */
export const isDone = (b: Burst, now: number) =>
  now - b.born >= Math.max(b.ringDuration, ...b.particles.map((p) => p.duration))
