import { Link } from 'react-router'

import { loadArchive } from '../lib/archive'
import type { Route } from './+types/projects'

/**
 * The index is a set of posters, like /cello/'s, with no table and no counts
 * (AWK-107).
 *
 * The property ADR-0003 protects: a stub graduates to a case study by filling
 * one field — no migration, no new entry, no URL change. So there is ONE card
 * component varying on data presence, not two. A card is a link only when a
 * body exists; otherwise it is an outline with no arrow and no hover. A card
 * that looks clickable but is not is worse than an obviously flat one.
 */
export async function loader() {
  const { projects } = await loadArchive()

  return { projects }
}

export default function Projects({ loaderData }: Route.ComponentProps) {
  const { projects } = loaderData
  const caseStudies = projects.filter((p) => p.hasBody)

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <div className="max-w-[var(--width-content)]">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Projects</h1>
          {projects.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Nothing published yet.</p> : null}

          <ul className="project-posters mt-6">
            {projects.map((p) => (
              <li key={p.id}>
                {/* The two fills alternate down the case studies. */}
                <ProjectPoster project={p} fill={caseStudies.indexOf(p) % 2 === 0 ? 'poster-accent' : 'poster-ink'} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  )
}

type ListedProject = Route.ComponentProps['loaderData']['projects'][number]

function ProjectPoster({ project, fill }: { project: ListedProject; fill: string }) {
  const meta = [project.organization, project.years].filter(Boolean).join(' · ')
  const body = (
    <>
      <span className="poster-title">{project.title}</span>
      {meta ? <span className="poster-meta">{meta}</span> : null}
      <span className="poster-desc">{project.summary}</span>
    </>
  )

  if (!project.hasBody) return <div className="poster poster-flat">{body}</div>

  return (
    <Link to={`/projects/${project.slug}/`} className={`poster ${fill}`}>
      <span className="poster-arrow" aria-hidden="true">
        →
      </span>
      {body}
    </Link>
  )
}
