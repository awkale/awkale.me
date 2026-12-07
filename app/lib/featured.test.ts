import { describe, expect, it } from 'vitest'

import { featuredProjects } from './featured'

const project = (title: string, featuredRank: number | null, hasBody = true) => ({
  id: title,
  slug: title,
  title,
  featuredRank,
  hasBody,
})

describe('featuredProjects', () => {
  it('keeps ranked projects with a case study, by rank, at most three', () => {
    const picked = featuredProjects([
      project('fourth', 4),
      project('unranked', null),
      project('second', 2),
      project('first', 1),
      project('no-page', 1, false),
      project('third', 3),
    ])

    expect(picked.map((p) => p.title)).toEqual(['first', 'second', 'third'])
  })
})
