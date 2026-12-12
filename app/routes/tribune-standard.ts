/**
 * The old Tribune Standard site, one whole HTML document per path.
 *
 * A RESOURCE ROUTE (no default export), so the build writes what the loader
 * returns straight to the file: no React Router shell, no hydration, none of this
 * site's stylesheets. The pages are in app/tribune-standard/.
 */
import { renderOldSitePage } from '../tribune-standard/site'
import type { Route } from './+types/tribune-standard'

export function loader({ params }: Route.LoaderArgs) {
  const html = renderOldSitePage(params['*'])

  if (!html) throw new Response('Not found', { status: 404 })

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
