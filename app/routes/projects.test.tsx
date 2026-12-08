import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import Projects from './projects'

const project = (title: string, hasBody: boolean) => ({
  id: title,
  slug: title.toLowerCase(),
  title,
  summary: `About ${title}.`,
  organization: 'dv01',
  years: '2020',
  featuredRank: null,
  hasBody,
})

function renderProjects() {
  const props = {
    loaderData: { projects: [project('Waterfall', true), project('Wizard', false)] },
  } as unknown as React.ComponentProps<typeof Projects>
  return render(
    <MemoryRouter>
      <Projects {...props} />
    </MemoryRouter>
  )
}

describe('Projects route', () => {
  afterEach(cleanup)

  it('links a project only when it has a case study (ADR-0003)', () => {
    const { container } = renderProjects()

    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/projects/waterfall/'])
    expect(container.textContent).toContain('About Wizard.')
  })

  it('shows no table and no counts', () => {
    const { container } = renderProjects()

    expect(container.querySelector('table')).toBeNull()
    expect(container.textContent).not.toMatch(/\d+ of \d+/)
  })
})
