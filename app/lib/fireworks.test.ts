import { describe, expect, it } from 'vitest'

import { PARTICLE_COUNT, createBurst, easeOutExpo, isDone } from './fireworks'

describe('fireworks', () => {
  it('creates a full burst at the click point, hues around the accent', () => {
    const b = createBurst(10, 20, 100, 16, 0, () => 0.5)
    expect(b.particles).toHaveLength(PARTICLE_COUNT)
    expect(b.particles.every((p) => p.x0 === 10 && p.y0 === 20 && p.hue === 100)).toBe(true)
  })

  it('finishes after the longest duration', () => {
    const b = createBurst(0, 0, 0, 16, 0, () => 1)
    expect(isDone(b, 1799)).toBe(false)
    expect(isDone(b, 1800)).toBe(true)
  })

  it('eases from 0 to 1', () => {
    expect(easeOutExpo(0)).toBe(0)
    expect(easeOutExpo(1)).toBe(1)
    expect(easeOutExpo(0.5)).toBeGreaterThan(0.9)
  })
})
