import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ModeToggle } from './mode-toggle'

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.restoreAllMocks()
})

// No stylesheet is loaded here, so both labels are in the name. Which one a
// visitor gets is CSS's job and is checked on the built page.
describe('ModeToggle', () => {
  it('is one button, with a label for each direction', () => {
    render(<ModeToggle />)

    const button = screen.getByRole('button')
    expect(button.textContent).toContain('Switch to dark theme')
    expect(button.textContent).toContain('Switch to light theme')
  })

  it('stores nothing until it is pressed', () => {
    render(<ModeToggle />)

    expect(localStorage.length).toBe(0)
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('announces the theme it switched to', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
    render(<ModeToggle />)

    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('status').textContent).toBe('Dark theme on')

    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('status').textContent).toBe('Light theme on')
  })
})
