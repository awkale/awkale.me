import { Link } from 'react-router'

import { cheatsheets } from '../lib/cheatsheets'

/** /cheatsheets/ — the index. Static content, no loader (see lib/cheatsheets.ts). */
export default function Cheatsheets() {
  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <div className="max-w-[var(--width-content)]">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Cheat sheets</h1>
          <p className="mt-1 max-w-[56ch] text-sm text-muted-foreground">
            Notes I keep for myself, carried over from the old site.
          </p>

          <ul className="mt-6 divide-y divide-border-subtle border-y border-border-subtle text-sm">
            {cheatsheets.map((sheet) => (
              <li key={sheet.slug}>
                <Link
                  to={`/cheatsheets/${sheet.slug}/`}
                  className="row-link flex flex-wrap items-baseline gap-x-4 px-2 py-3"
                >
                  <span className="font-medium">{sheet.title}</span>
                  <span className="row-link-note">{sheet.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  )
}
