import { loadArchive } from '../lib/archive'
import { RichText } from '../lib/richtext'
import type { Route } from './+types/project'

/**
 * A case study — the one surface driven by `.typeset-reading` rather than
 * `.typeset-compact`, and the reason two presets exist at all. Note the `typeset`
 * base class is required alongside the preset; the preset is variable overrides
 * only, so on its own it renders nothing.
 *
 * THE LOADER IS PERMITTED BECAUSE A PROJECT NOW CARRIES A BODY (AWK-43). React Router
 * refuses a server `loader` on a route no prerender path matches, and `/projects/:slug`
 * only has paths once a `project` has a non-empty `body` (ADR-0003). Waterfall and
 * Agent A do. If every body were ever emptied again this export would become a hard
 * build failure — `Invalid route exports found when prerendering with ssr:false` — which
 * is loud, not silent, so the old tripwire in the sweep is gone.
 *
 * `clientLoader` stays wrong here: it would need a Contentful token in the browser and a
 * `connect-src` relaxation of ADR-0010. This site has no runtime data source.
 *
 * `loadArchive()` returns `images` and `imageGroups`; without them every embedded figure
 * silently renders as nothing, so they travel to the body as `media`.
 *
 * The cover is NOT rendered above the body: each case study already embeds its own
 * screenshot as the first figure, usually the same asset, so showing both would repeat
 * the image. The body's first image therefore keeps the one eager slot (ADR-0013). If a
 * cover is ever rendered above the body, pass `firstImageEager={false}` to `RichText`.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const { projects, images, imageGroups } = await loadArchive()
  const project = projects.find((p) => p.slug === params.slug)
  if (!project) throw new Response(`No project ${params.slug}`, { status: 404 })
  return { project, images, imageGroups }
}

export default function Project({ loaderData }: Route.ComponentProps) {
  const { project, images, imageGroups } = loaderData
  const meta = [project.organization, project.years].filter(Boolean).join(' · ')

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <article className="max-w-[var(--width-content)]">
          <p className="kicker">Case study</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{project.title}</h1>
          {meta ? <p className="mt-1 text-sm text-muted-foreground">{meta}</p> : null}
          <p className="mt-3 max-w-[52ch] text-base text-muted-foreground">{project.summary}</p>
          {project.liveUrl || project.repoUrl ? (
            <p className="mt-3 flex gap-4 text-sm">
              {project.liveUrl ? (
                <a href={project.liveUrl} rel="noreferrer">
                  Live site
                </a>
              ) : null}
              {project.repoUrl ? (
                <a href={project.repoUrl} rel="noreferrer">
                  Repository
                </a>
              ) : null}
            </p>
          ) : null}
          <div className="typeset typeset-reading">
            <RichText node={project.body} media={{ assets: images, groups: imageGroups }} />
          </div>
        </article>
      </div>
    </main>
  )
}
