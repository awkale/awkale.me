import { Link } from 'react-router'

import { loadArchive } from '../lib/archive'
import type { Route } from './+types/home'

/**
 * Home is a landing page distinct from the /projects/ index (ADR-0001).
 *
 * Structure is direction B: a masthead with the counts, then a directory of
 * routes. It gives immediate access to the indexes rather than selling anything,
 * which suits a section that is primarily a tool for its author.
 *
 * The counts are read from the sweep, never quoted. ADR-0006 replaced a fixed
 * page count with a rule precisely because the number moves.
 */
export async function loader() {
  const { concerts, works, composers, projects } = await loadArchive()

  return {
    counts: {
      concerts: concerts.length,
      works: works.length,
      composers: composers.length,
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
        </div>
        <div className="home-right col-start-3 row-start-2">
          <dl className="band mt-16 flex flex-wrap gap-x-10 gap-y-2 px-4 py-3">
            <Stat label="Concerts" value={counts.concerts} />
            <Stat label="Works" value={counts.works} />
            <Stat label="Composers" value={counts.composers} />
          </dl>
          <DirRow to="/projects/" path="Projects" desc="Design and development work" n={String(counts.projects)} />
          <DirRow
            to="/concerts/"
            path="Performance history"
            desc="Indexed by composer and work"
            n={String(counts.concerts)}
          />
          <DirRow
            to="/concerts/composers/"
            path="Composers A–Z"
            desc="Every composer played"
            n={String(counts.composers)}
          />
          {/* Reserved permanently for Alex's own original work (ADR-0001). */}
          <DirRow path="Music" desc="Reserved" n="—" />
        </div>
      </div>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="display-caps text-2xl tabular-nums">{value}</dd>
    </div>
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

  const grid = 'dir-row grid grid-cols-[1fr_auto] items-baseline gap-4 px-2 py-4 sm:grid-cols-[1fr_16rem_4rem]'

  // A row without a destination is rendered flat, never as a dead link.
  if (!to) {
    return <span className={`${grid} text-muted-foreground`}>{cells}</span>
  }

  return (
    <Link to={to} className={grid}>
      {cells}
    </Link>
  )
}
