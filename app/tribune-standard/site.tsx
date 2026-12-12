/** Every page of the old Tribune Standard site, by the file it is served as. */
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { CollectionPage, LookPage } from './collections'
import seasons from './data/seasons.json'
import { CollaborationsPage, ContactPage, HomePage, OurStoryPage, PressPage, StoresPage } from './pages'

/** Where the site is served. `public/` holds its stylesheets and scripts at the same address. */
export const SITE_PATH = '/projects/tribune-standard/site'

function pages(): Map<string, () => ReactElement> {
  const all = new Map<string, () => ReactElement>([
    ['index.html', () => <HomePage />],
    ['ourstory.html', () => <OurStoryPage />],
    ['stores.html', () => <StoresPage />],
    ['collaborations.html', () => <CollaborationsPage />],
    ['press.html', () => <PressPage />],
    ['contact.html', () => <ContactPage />],
  ])

  for (const season of seasons) {
    all.set(`collections/${season.slug}.html`, () => <CollectionPage season={season} />)

    for (const [index, look] of season.looks.entries()) {
      all.set(`${season.slug}/${look.slug}.html`, () => <LookPage season={season} index={index} />)
    }
  }

  return all
}

const PAGES = pages()

/** The paths the build must prerender. */
export function oldSitePaths(): string[] {
  return [...PAGES.keys()].map((file) => `${SITE_PATH}/${file}`)
}

/** The whole HTML document for one file, or `undefined` if the old site had no such page. */
export function renderOldSitePage(file: string): string | undefined {
  const page = PAGES.get(file)

  return page && `<!doctype html>${renderToStaticMarkup(page())}`
}
