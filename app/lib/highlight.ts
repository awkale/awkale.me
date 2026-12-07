import { codeToHtml, createCssVariablesTheme } from 'shiki'

const theme = createCssVariablesTheme()

/**
 * Build-time syntax highlighting for the cheatsheets.
 *
 * Only ever called from a route `loader`, which this site runs at prerender (ssr
 * is off), so Shiki and its grammars never reach the client bundle and the pages
 * need no script and no CSP change.
 *
 * The CSS-variables theme writes every token colour as a `--shiki-*` variable, and
 * app.css points those at Radix steps. So highlighting follows light and dark with
 * no second theme, no flash and no second render.
 */
export async function highlight(code: string, lang: string): Promise<string> {
  return codeToHtml(code, { lang, theme })
}
