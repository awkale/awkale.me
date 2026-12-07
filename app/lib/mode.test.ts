import { afterEach, describe, expect, it, vi } from 'vitest'

import { MODE_KEY, themeScript, toggleTheme, type Theme } from './mode'

/** happy-dom's matchMedia knows nothing of the OS, so the test says what it reads. */
function osIs(theme: Theme) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: theme === 'dark' } as MediaQueryList)
}

/** A fresh page load: nothing on <html> until the head script has run. */
function loadPage() {
  document.documentElement.removeAttribute('data-theme')
  // The script ships as a string, so the test runs that string.
  // eslint-disable-next-line no-new-func
  new Function(themeScript)()
}

const pageOverride = () => document.documentElement.getAttribute('data-theme')

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('first visit', () => {
  it('stores nothing and sets no override, so CSS follows the OS', () => {
    loadPage()

    expect(localStorage.length).toBe(0)
    expect(pageOverride()).toBeNull()
  })
})

describe('head script', () => {
  it.each(['light', 'dark'])('applies a stored %s before React loads', (stored) => {
    localStorage.setItem(MODE_KEY, stored)

    loadPage()

    expect(pageOverride()).toBe(stored)
  })

  // The old three-state control wrote "system". It means no override.
  it('reads a leftover "system" as no override', () => {
    localStorage.setItem(MODE_KEY, 'system')

    loadPage()

    expect(pageOverride()).toBeNull()
  })
})

// The table in "Light/Dark Theme Switching: Recommended Approach", row for row.
describe('toggle', () => {
  it.each([
    { os: 'light', stored: null, next: 'dark', after: 'dark' },
    { os: 'light', stored: 'dark', next: 'light', after: null },
    { os: 'dark', stored: null, next: 'light', after: 'light' },
    { os: 'dark', stored: 'light', next: 'dark', after: null },
    { os: 'light', stored: 'light', next: 'dark', after: 'dark' },
    { os: 'dark', stored: 'dark', next: 'light', after: 'light' },
  ] as const)('OS $os, stored $stored: a click shows $next and stores $after', ({ os, stored, next, after }) => {
    osIs(os)
    if (stored) localStorage.setItem(MODE_KEY, stored)
    loadPage()

    expect(toggleTheme()).toBe(next)

    expect(localStorage.getItem(MODE_KEY)).toBe(after)
    expect(pageOverride()).toBe(after)
  })

  it('still switches the page when storage is blocked', () => {
    osIs('light')
    loadPage()
    for (const method of ['setItem', 'removeItem'] as const) {
      vi.spyOn(localStorage, method).mockImplementation(() => {
        throw new Error('blocked')
      })
    }

    expect(toggleTheme()).toBe('dark')
    expect(pageOverride()).toBe('dark')
    expect(toggleTheme()).toBe('light')
    expect(pageOverride()).toBeNull()
  })
})
