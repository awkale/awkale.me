import { Link } from 'react-router'

import { findCheatsheet } from '../lib/cheatsheets'
import type { Route } from './+types/cheatsheet'

/**
 * /cheatsheets/<slug>/ — one sheet, as plain preformatted text.
 *
 * The loader returns only the slug's content. An unknown slug throws a 404 Response,
 * though prerendering means one is never requested: the page set is exactly
 * `cheatsheetPaths`.
 */
export function loader({ params }: Route.LoaderArgs) {
  const sheet = findCheatsheet(params.slug)
  if (!sheet) throw new Response('Not found', { status: 404 })

  return { title: sheet.title, body: sheet.body }
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: loaderData ? `${loaderData.title} cheat sheet — Alex W. Kale` : 'Cheat sheet' }]
}

export default function Cheatsheet({ loaderData }: Route.ComponentProps) {
  const { title, body } = loaderData

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <p className="text-sm">
          <Link to="/cheatsheets/" className="text-muted-foreground no-underline hover:text-foreground">
            ← Cheat sheets
          </Link>
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">{title} cheat sheet</h1>

        <pre className="mt-6 overflow-x-auto font-mono text-sm leading-relaxed whitespace-pre">{body}</pre>
      </div>
    </main>
  )
}
