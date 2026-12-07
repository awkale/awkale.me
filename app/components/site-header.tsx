import { Link, NavLink } from 'react-router'

import { ModeToggle } from './mode-toggle'
import { SiteSearch } from './site-search'

/**
 * Internal links carry a TRAILING SLASH deliberately. AWK-17: the build emits
 * <path>/index.html throughout and Netlify 301s the slash-free form, so every
 * slash-free <Link to> costs a needless redirect hop on fresh load across ~590
 * pages. Cheap to get right now, tedious later.
 *
 * (The prerender path list is the opposite — slash-free there is a hard build
 * failure the other way. Two layers, both correct; only the enumerator cares.)
 */
export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-20 flex flex-wrap items-center gap-x-6 gap-y-2 px-[var(--gutter)] py-2.5">
      <Link to="/" className="site-mark display-caps no-underline">
        awkale.me
      </Link>

      {/* NavLink, not Link: aria-current="page" is what draws the accent bar under
          the current section (dexel.css). `end` so /concerts/ is not also "current"
          on every composer page beneath it. */}
      <nav className="site-nav mr-auto flex flex-wrap gap-x-5 gap-y-1">
        <NavLink to="/projects/" end>
          Projects
        </NavLink>
        <NavLink to="/cello/" end>
          Cello
        </NavLink>
        <NavLink to="/concerts/" end>
          Performance history
        </NavLink>
        <NavLink to="/concerts/composers/" end>
          Composers
        </NavLink>
        <NavLink to="/cheatsheets/" end>
          Cheat sheets
        </NavLink>
      </nav>

      {/* ADR-0011: site-wide, in the header of every page — including Projects,
          because a search that cannot find a case study is a site-wide search
          that quietly isn't one. It loads its index on first interaction. */}
      <SiteSearch />

      <ModeToggle />
    </header>
  )
}
