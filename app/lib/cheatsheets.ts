/**
 * The cheatsheets carried over from the old site.
 *
 * ADR-0001 redirected all nine `/cheatsheets/*` URLs to gists on the grounds that
 * they held no content of their own. Six were later kept as real pages;
 * Ruby and Rails were not, and still redirect (public/_redirects).
 *
 * The text lives in app/content/cheatsheets/<slug>.txt, copied as it stood in the
 * gist and rendered verbatim in a <pre>. These are static, never edited through
 * Contentful, and need to build without credentials, so they are bundled with the
 * source rather than fetched.
 */
const files = import.meta.glob<string>('../content/cheatsheets/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/**
 * `lang` is a Shiki language. The command sheets are shell-style (command, then a
 * `#` comment), so they share `shellscript`; Terminal is shortcut tables, which no
 * grammar fits, so it stays `text`.
 *
 * Index order. A slug here without a file (or a file without a slug) fails the test. */
const ORDER = [
  { slug: 'bash', lang: 'shellscript', title: 'Bash', note: 'A shell scripting tour, with the comments in Italian.' },
  { slug: 'git', lang: 'shellscript', title: 'Git', note: 'Everyday commands, grouped by what you are doing.' },
  { slug: 'homebrew', lang: 'shellscript', title: 'Homebrew', note: 'Install, upgrade and link packages.' },
  {
    slug: 'javascript',
    lang: 'javascript',
    title: 'JavaScript',
    note: 'Language basics, scope, closures and prototypes.',
  },
  { slug: 'terminal', lang: 'text', title: 'Terminal', note: 'Shortcuts and core commands.' },
  { slug: 'vim', lang: 'shellscript', title: 'Vim', note: 'Quitting, editing, inserting, deleting and yanking.' },
] as const

export type Cheatsheet = { slug: string; title: string; note: string; lang: string; body: string }

export const cheatsheets: Cheatsheet[] = ORDER.map((sheet) => {
  const body = files[`../content/cheatsheets/${sheet.slug}.txt`]
  if (body === undefined) throw new Error(`cheatsheet has no content file: ${sheet.slug}`)
  return { ...sheet, body }
})

export const cheatsheetPaths = ['/cheatsheets', ...cheatsheets.map((sheet) => `/cheatsheets/${sheet.slug}`)]

export function findCheatsheet(slug: string | undefined): Cheatsheet | undefined {
  return cheatsheets.find((sheet) => sheet.slug === slug)
}
