import type { Plugin } from 'postcss'

/**
 * Makes dark mode follow the OS in CSS alone (AWK-105).
 *
 * Radix ships its dark scales under a `.dark` class, which only JavaScript can
 * set. So `.dark` in this site's CSS is a MARKER, not a class: at build time each
 * rule using it becomes two,
 *
 *   - the visitor chose dark:      :root[data-theme='dark']
 *   - they chose nothing, OS dark: @media (prefers-color-scheme: dark), unless
 *                                  :root[data-theme='light']
 *
 * which keeps the stock Radix files as they are, with no copied values.
 *
 * `:where()` keeps each selector as specific as the `.dark` it replaces, so the
 * cascade does not change.
 */
// Not `.darker`, and not an escaped utility name such as `.dark\:underline`.
const DARK = /\.dark(?![\w\\-])/g
const CHOSEN = ":root:where([data-theme='dark'])"
const INHERITED = ":root:where(:not([data-theme='light']))"

export const followSystem: Plugin = {
  postcssPlugin: 'awkale-follow-system',
  Rule(rule, { AtRule }) {
    const dark = rule.selectors.filter((selector) => selector.search(DARK) !== -1)
    if (dark.length === 0) return

    const media = new AtRule({ name: 'media', params: '(prefers-color-scheme: dark)' })
    media.append(rule.clone({ selectors: dark.map((selector) => selector.replaceAll(DARK, INHERITED)) }))
    rule.after(media)

    rule.selectors = rule.selectors.map((selector) => selector.replaceAll(DARK, CHOSEN))
  },
}
