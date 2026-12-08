import { Link } from 'react-router'

import { loadArchive } from '../lib/archive'
import type { Route } from './+types/home'

/**
 * Home is a landing page distinct from the /projects/ index (ADR-0001).
 *
 * Structure is direction B: a masthead, then a directory of routes. The page
 * focuses on three things — work, performance and music. Performance history
 * leads to the /cello/ landing page, which links on to the concert index.
 *
 * The counts are read from the sweep, never quoted. ADR-0006 replaced a fixed
 * page count with a rule precisely because the number moves.
 */
export async function loader() {
  const { concerts, projects } = await loadArchive()

  return {
    counts: {
      concerts: concerts.length,
      projects: projects.length,
    },
  }
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { counts } = loaderData

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="home-grid mx-auto max-w-[var(--width-wide)]">
        {/* Type turned on its side beside a heavy bar — Dexel's HERBST 1925. Pure
            decoration, so hidden from assistive tech and from narrow screens. */}
        <div className="spine" aria-hidden="true">
          <span>Brooklyn · New York</span>
        </div>

        <div className="home-title col-span-1">
          <p className="kicker mb-5">Design systems &amp; front-end engineering</p>
          <h1 className="home-name display-caps">Alex Kale</h1>
          <p className="mt-5 max-w-[48ch] text-lg">UX leader working where design meets engineering.</p>
        </div>
        <div className="home-right col-start-3 row-start-2">
          <DirRow to="/projects/" path="Projects" desc="Design and development work" n={String(counts.projects)} />
          <DirRow to="/cello/" path="Performance history" desc="Playing the cello" n={String(counts.concerts)} />
          {/* Reserved permanently for Alex's own original work (ADR-0001). */}
          <DirRow path="Music" desc="In progress" n="—" />
        </div>
      </div>
    </main>
  )
}

function DirRow({ to, path, desc, n }: { to?: string; path: string; desc: string; n: string }) {
  const cells = (
    <>
      <span className="dir-path">{path}</span>
      <span className="hidden text-sm font-medium sm:block">{desc}</span>
      <span className="tabular text-right text-sm">{n}</span>
    </>
  )

  /* The description column gives way, never the count. From 72rem the rows sit in
     half the page, where a fixed 16rem beside "PERFORMANCE" pushed the concert
     count off screen (AWK-107). The name's floor is that word's width, set on
     every row so the descriptions stay aligned. */
  const grid =
    'dir-row grid grid-cols-[1fr_auto] items-baseline gap-4 px-2 py-4 sm:grid-cols-[minmax(14.5rem,1fr)_minmax(0,16rem)_4rem]'

  // A row without a destination is rendered flat, never as a dead link, and not
  // dimmed: Music is work in progress, not a disabled control.
  if (!to) {
    return <span className={grid}>{cells}</span>
  }

  return (
    <Link to={to} className={grid}>
      {cells}
    </Link>
  )
}
