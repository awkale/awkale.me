// @vitest-environment node
// Shiki loads its WASM, which happy-dom cannot.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { highlight } from '../app/lib/highlight'

/**
 * Alex's rule: every colour on the site is a stock Radix step, and none is pure
 * white or black. So no literal colour, no blend of two steps, and neither the
 * black nor the white alpha scale, in any stylesheet or highlighted code.
 */
const NOT_A_STEP =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(|\b(?:white|black)\b(?!-space)/gi

const APP = join(import.meta.dirname, '..', 'app')

const stylesheets = readdirSync(APP, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.css'))

describe('colours', () => {
  it.each(stylesheets)('%s uses only Radix steps', (file) => {
    const css = readFileSync(join(APP, file), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '')

    expect(css.match(NOT_A_STEP)).toBeNull()
  })

  it('highlights code with variables, which app.css points at Radix steps', async () => {
    const html = await highlight('const a = "b" // c', 'js')

    expect(html.match(NOT_A_STEP)).toBeNull()

    const css = readFileSync(join(APP, 'app.css'), 'utf8')
    const used = [...html.matchAll(/var\((--shiki-[a-z-]+)\)/g)].map((m) => m[1])
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((name) => !css.includes(`${name}:`))).toEqual([])
  })
})
