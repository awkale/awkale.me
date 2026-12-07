import { codeToHtml } from 'shiki'

/**
 * Build-time syntax highlighting for the cheatsheets.
 *
 * Only ever called from a route `loader`, which this site runs at prerender (ssr
 * is off), so Shiki and its grammars never reach the client bundle and the pages
 * need no script and no CSP change.
 *
 * Dual themes with `defaultColor: false` make Shiki emit every token colour as
 * `--shiki-light` / `--shiki-dark` custom properties rather than a fixed colour.
 * app.css picks one per mode with a `.dark` rule (scripts/follow-system.ts), so highlighting
 * follows the theme toggle with no flash and no second render.
 */
export async function highlight(code: string, lang: string): Promise<string> {
  return codeToHtml(code, {
    lang,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
  })
}
