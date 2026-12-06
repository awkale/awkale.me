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
  hue: number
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

export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

const between = (min: number, max: number, rand: () => number) => min + rand() * (max - min)

/**
 * `hue` is the current accent hue in OKLCH degrees; particles spread ±70° around
 * it so a burst is analogous colour, not a rainbow, and follows the page's own
 * colour-wheel. `rem` is the root font size, as in the original.
 */
export function createBurst(
  x: number,
  y: number,
  hue: number,
  rem: number,
  now: number,
  rand: () => number = Math.random
): Burst {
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
      hue: hue + between(-70, 70, rand),
      duration: between(1200, 1800, rand),
    })),
  }
}

/** True once every part of the burst has finished. */
export const isDone = (b: Burst, now: number) =>
  now - b.born >= Math.max(b.ringDuration, ...b.particles.map((p) => p.duration))
