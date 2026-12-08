// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { ACCENT_PERIOD_MS, accentScript } from './accent'

const css = (file: string) => readFileSync(join(import.meta.dirname, '..', file), 'utf8')

describe('the accent wheel', () => {
  afterEach(() => vi.restoreAllMocks())

  it('starts every page load at the point in the cycle the clock is at', () => {
    vi.spyOn(Date, 'now').mockReturnValue(ACCENT_PERIOD_MS * 1000 + 12_500)

    // eslint-disable-next-line no-eval -- the string under test is the one the page runs
    eval(accentScript)

    expect(document.documentElement.style.getPropertyValue('--accent-delay')).toBe('-12500ms')
  })

  it('runs for the same period in CSS, delayed by that value', () => {
    expect(css('hue-cycle.css')).toContain(
      `animation: accent-wheel ${ACCENT_PERIOD_MS / 1000}s linear var(--accent-delay, 0s) infinite`
    )
  })

  it('is never switched off by a page, which would restart it out of step', () => {
    expect(css('dexel.css')).not.toMatch(/animation:\s*none/)
  })
})
