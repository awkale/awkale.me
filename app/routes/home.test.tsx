import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import Home from './home'

function renderHome() {
  const props = {
    loaderData: { counts: { concerts: 133, projects: 5 } },
  } as unknown as React.ComponentProps<typeof Home>
  return render(
    <MemoryRouter>
      <Home {...props} />
    </MemoryRouter>
  )
}

describe('Home route', () => {
  afterEach(cleanup)

  it('introduces Alex in one line', () => {
    const { container } = renderHome()

    expect(container.textContent).toContain('UX leader working where design meets engineering.')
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
