import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

import { followSystem } from './follow-system'

const build = async (css: string) => (await postcss([followSystem]).process(css, { from: undefined })).css

/** Whitespace is not the contract. */
const squash = (css: string) => css.replaceAll(/\s+/g, '')

describe('followSystem', () => {
  it('applies a .dark rule when the visitor chose dark, or the OS is dark and they chose nothing', async () => {
    expect(squash(await build('.dark, .dark-theme { --sand-1: #111110 }'))).toBe(
      squash(`
        :root:where([data-theme='dark']), .dark-theme { --sand-1: #111110 }
        @media (prefers-color-scheme: dark) {
          :root:where(:not([data-theme='light'])) { --sand-1: #111110 }
        }
      `)
    )
  })

  it('keeps what follows .dark in the selector', async () => {
    const css = squash(await build('.dark .cheatsheet .shiki span { color: red }'))

    expect(css).toContain(squash(`:root:where([data-theme='dark']) .cheatsheet .shiki span {`))
    expect(css).toContain(squash(`:root:where(:not([data-theme='light'])) .cheatsheet .shiki span {`))
  })

  // Radix repeats each dark scale in P3 inside @supports and @media. The twin
  // has to stay inside those, or P3 values would land on every screen.
  it('stays inside the at-rules around it', async () => {
    const css = squash(await build('@media (color-gamut: p3) { .dark { --a: 1 } }'))

    expect(css).toMatch(/^@media\(color-gamut:p3\)\{.*@media\(prefers-color-scheme:dark\)\{.*\}\}$/)
  })

  it('leaves other rules alone', async () => {
    const css = ':root, .light { --a: 1 }\n.darker { --b: 2 }\n.dark\\:underline { --c: 3 }'

    expect(await build(css)).toBe(css)
  })
})
