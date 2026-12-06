import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { Project as ProjectRecord } from '../lib/archive'
import Project from './project'

/**
 * AWK-43: the case study page renders the project it was handed rather than the old
 * "Nothing here yet" state. Loader data is passed by hand, per the note in
 * vite.config.ts — the reactRouter plugin is omitted under Vitest.
 */
const record = (over: Partial<ProjectRecord> = {}): ProjectRecord => ({
  id: 'prj-a',
  slug: 'agent-a',
  title: 'Agent A',
  summary: 'A rebuild of a studio site.',
  organization: '',
  technologies: [],
  years: '2026',
  liveUrl: 'https://www.agent-a-ny.com',
  repoUrl: null,
  featuredRank: 2,
  coverImage: null,
  hasBody: true,
  body: {
    nodeType: 'document',
    content: [{ nodeType: 'paragraph', content: [{ nodeType: 'text', value: 'The body copy.', marks: [] }] }],
  },
  ...over,
})

function renderProject() {
  const props = {
    loaderData: { project: record(), images: {}, imageGroups: {} },
  } as unknown as React.ComponentProps<typeof Project>
  return render(<Project {...props} />)
}

describe('Project route', () => {
  afterEach(cleanup)

  it('renders the title, summary and body', () => {
    const { container, getByRole } = renderProject()

    expect(getByRole('heading', { level: 1 }).textContent).toBe('Agent A')
    expect(container.textContent).toContain('The body copy.')
    expect(container.textContent).not.toContain('Nothing here yet')
  })

  it('links the live site and omits an absent repository', () => {
    const { container } = renderProject()

    expect([...container.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Live site'])
  })
})
