import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { cheatsheetPaths, cheatsheets, findCheatsheet } from './cheatsheets'

describe('cheatsheets', () => {
  it('lists exactly the six kept sheets, each with content', () => {
    expect(cheatsheets.map((s) => s.slug)).toEqual(['bash', 'git', 'homebrew', 'javascript', 'terminal', 'vim'])
    for (const sheet of cheatsheets) expect(sheet.body.trim().length).toBeGreaterThan(100)
  })

  it('has no content file the index does not list', () => {
    const files = readdirSync(join(import.meta.dirname, '..', 'content', 'cheatsheets'))
      .map((f) => f.replace(/\.txt$/, ''))
      .sort()

    expect(files).toEqual(cheatsheets.map((s) => s.slug).sort())
  })

  it('enumerates slash-free paths for the prerenderer', () => {
    expect(cheatsheetPaths).toHaveLength(7)
    for (const path of cheatsheetPaths) expect(path.endsWith('/')).toBe(false)
  })

  it('does not collide with the redirected sheets', () => {
    expect(findCheatsheet('ruby')).toBeUndefined()
    expect(findCheatsheet('rails')).toBeUndefined()
  })
})
