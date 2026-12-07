import { cleanup, render, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import Home from './home'

const featured = [
  { id: 'prj-w', slug: 'waterfall', title: 'Waterfall Design System' },
  { id: 'prj-a', slug: 'agent-a', title: 'Agent A' },
]

function renderHome(list = featured) {
  const props = {
    loaderData: { counts: { concerts: 133, projects: 5 }, featured: list },
  } as unknown as React.ComponentProps<typeof Home>
  return render(
    <MemoryRouter>
      <Home {...props} />
    </MemoryRouter>
  )
}

describe('Home route', () => {
  afterEach(cleanup)

  it('introduces Alex in one sentence and links to the About page', () => {
    const { getByRole, container } = renderHome()

    expect(container.textContent).toContain('I lead UX at dv01 and own its design system.')
    expect(getByRole('link', { name: 'About me' }).getAttribute('href')).toBe('/about/')
  })

  it('links each featured project to its case study, in the order given', () => {
    const { getByRole } = renderHome()
    const links = within(getByRole('navigation', { name: 'Featured projects' })).getAllByRole('link')

    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Waterfall Design System', '/projects/waterfall/'],
      ['Agent A', '/projects/agent-a/'],
    ])
  })

  it('shows no featured block when nothing is featured', () => {
    const { queryByRole } = renderHome([])

    expect(queryByRole('navigation', { name: 'Featured projects' })).toBeNull()
  })

  it('keeps the three directory rows', () => {
    const { container } = renderHome()

    expect([...container.querySelectorAll('.dir-path')].map((el) => el.textContent)).toEqual([
      'Projects',
      'Performance history',
      'Music',
    ])
  })
})
