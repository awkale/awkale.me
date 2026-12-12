// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, posix } from 'node:path'

import { describe, expect, it } from 'vitest'

import { SITE_PATH, oldSitePaths, renderOldSitePage } from '../app/tribune-standard/site'

/**
 * The 2011–2014 Tribune Standard site, kept as a portfolio example at
 * /projects/tribune-standard/site/ (AWK-110). The pages are rendered from
 * app/tribune-standard/; their stylesheets, script and page furniture are files
 * under public/. Nothing else notices when a page of it breaks.
 */
const PUBLIC = join(import.meta.dirname, '..', 'public', 'projects', 'tribune-standard', 'site')

const assets = new Set(existsSync(PUBLIC) ? readdirSync(PUBLIC, { recursive: true, encoding: 'utf8' }) : [])

const config = readFileSync(join(import.meta.dirname, '..', 'netlify.toml'), 'utf8')
const allowed = new RegExp(/remote_images = \['([^']+)'\]/.exec(config)?.[1] ?? 'no allowlist')

const pages = oldSitePaths().map((path) => {
  const file = path.slice(SITE_PATH.length + 1)
  return { file, html: renderOldSitePage(file) ?? '' }
})

const files = new Set([...assets, ...pages.map((page) => page.file)])

/** Exact-case lookup: macOS would forgive a wrong capital and the host would not. */
function missing(file: string, url: string): boolean {
  const [path] = url.split(/[#?]/)
  // Empty, another scheme, or the image CDN: nothing on disk to find.
  if (!path || path === '/.netlify/images' || /^(?:[a-z]+:|\/\/|&)/i.test(path)) {
    return false
  }
  return !files.has(posix.normalize(posix.join(posix.dirname(file), path)))
}

describe('the Tribune Standard site', () => {
  it('has a page for the home page, each season and each look', () => {
    expect(pages.map((page) => page.file)).toContain('index.html')
    expect(pages).toHaveLength(208)
  })

  it('links only to pages and files that exist', () => {
    const broken = pages.flatMap(({ file, html }) =>
      [...html.matchAll(/\s(?:src|href)="(.*?)"/g)]
        .map((m) => m[1] ?? '')
        .filter((url) => missing(file, url))
        .map((url) => `${file} -> ${url}`)
    )

    expect(broken).toEqual([])
  })

  // The site's Content-Security-Policy is `script-src 'self'`, so a script from
  // anywhere else is silently blocked. Frames fall under `default-src 'self'`.
  it('loads nothing the Content-Security-Policy would block', () => {
    const blocked = pages.filter(
      ({ html }) => /<script\b[^>]*\ssrc="(?:https?:)?\/\//i.test(html) || /<iframe\b/i.test(html)
    )

    expect(blocked.map((page) => page.file)).toEqual([])
  })

  // The photos live in Contentful (AWK-110); git keeps only the page furniture.
  it('serves its photos through the image CDN, from an allowed source', () => {
    const sources = pages.flatMap(({ html }) =>
      [...html.matchAll(/\/\.netlify\/images\?url=([^"&\s]+)/g)].map((m) => decodeURIComponent(m[1] ?? ''))
    )

    expect(sources.length).toBeGreaterThan(0)
    expect(sources.filter((source) => !allowed.test(source))).toEqual([])
    expect([...assets].filter((f) => /^assets\/images\/[^/]+\/.+\.(?:jpe?g|png|gif)$/i.test(f))).toEqual([])
  })
})
