import { Link } from 'react-router'

import { loadArchive } from '../lib/archive'
import type { Route } from './+types/cello'

/**
 * /cello/ — the landing page for Alex playing the cello, and the front door to
 * the Performance history. Home's "Performance history" row points here rather
 * than straight at the concert index, so the index has a page of context before
 * it. The index stays at /concerts/ (ADR-0001) and is linked from here.
 *
 * Copy holds only what Alex has stated: he plays cello, plays in the Brooklyn
 * Symphony Orchestra, and goes to live music around New York. Do not add years,
 * repertoire claims or family details without asking him.
 *
 * Counts come from the sweep, never quoted (ADR-0006).
 */
export async function loader() {
  const { concerts, composers } = await loadArchive()

  return { counts: { concerts: concerts.length, composers: composers.length } }
}

export default function Cello({ loaderData }: Route.ComponentProps) {
  const { counts } = loaderData

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      {/* Left-aligned: the wide wrapper puts the left edge where /concerts/ has it,
          and the inner column keeps its own measure. */}
      <div className="mx-auto max-w-[var(--width-wide)]">
        <div className="max-w-[var(--width-content)]">
          <p className="kicker mb-3">Performance history</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Playing the cello</h1>

          <div className="mt-4 max-w-[56ch] space-y-3 text-sm">
            <p>
              I am a cellist with a background in music. I play in the Brooklyn Symphony Orchestra, and I go to live
              music around New York.
            </p>
          </div>

          <h2 className="eyebrow mt-10">The archive</h2>
          <p className="mt-2 max-w-[56ch] text-sm text-muted-foreground">
            I keep a record of the concerts I played, so I can look up what we performed and who wrote it.
          </p>

          <ul className="mt-4 divide-y divide-border-subtle border-y border-border-subtle text-sm">
            <li className="flex flex-wrap items-baseline gap-x-4 py-3">
              <Link to="/concerts/" className="font-medium no-underline hover:underline">
                Concert index
              </Link>
              <span className="text-muted-foreground">Every concert, filterable by conductor and hall</span>
              <span className="tabular ml-auto">{counts.concerts}</span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-4 py-3">
              <Link to="/concerts/composers/" className="font-medium no-underline hover:underline">
                Composers A–Z
              </Link>
              <span className="text-muted-foreground">Every composer I played, with their works</span>
              <span className="tabular ml-auto">{counts.composers}</span>
            </li>
          </ul>
        </div>
      </div>
    </main>
  )
}
