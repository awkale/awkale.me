import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import About from './about'

describe('/about', () => {
  afterEach(cleanup)

  function renderPage() {
    return render(
      <MemoryRouter>
        <About />
      </MemoryRouter>
    )
  }

  it('renders one h1 and links to the three sibling sections with trailing slashes', () => {
    const { container } = renderPage()

    expect(container.querySelectorAll('h1')).toHaveLength(1)
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/concerts/', '/projects/', '/contact/'])
  })

  it("keeps the brief's guardrails: no pronouns, no family, no banned phrase", () => {
    const text = renderPage().container.textContent ?? ''

    expect(text).not.toMatch(/\b(he|him|his|she|her|hers)\b/i)
    expect(text).not.toMatch(/\b(wife|husband|kids?|children|family|daughter|son)\b/i)
    expect(text).not.toMatch(/load-bearing/i)
  })

  it('keeps every sentence under 25 words', () => {
    const blocks = [...renderPage().container.querySelectorAll('p, li')].map((el) => el.textContent ?? '')
    const long = blocks.flatMap((b) => b.split(/(?<=[.!?])\s+/)).filter((s) => s.split(/\s+/).length >= 25)

    expect(long).toEqual([])
  })
})
