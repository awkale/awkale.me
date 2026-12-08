import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import { SiteFooter } from './site-footer'

describe('SiteFooter', () => {
  afterEach(cleanup)

  it('opens every link in a new window, without handing it the opener', () => {
    const { container } = render(
      <MemoryRouter>
        <SiteFooter />
      </MemoryRouter>
    )
    const links = [...container.querySelectorAll('a')]

    expect(links.length).toBeGreaterThan(1)
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })
})
