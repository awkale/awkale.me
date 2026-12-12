// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, posix } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The 2011–2014 Tribune Standard site, kept as a portfolio example and served
 * as plain files at /projects/tribune-standard/site/ (AWK-110). It bypasses React, so nothing
 * else notices when a page of it breaks.
 */
const SITE = join(import.meta.dirname, '..', 'public', 'projects', 'tribune-standard', 'site')

const files = new Set(existsSync(SITE) ? readdirSync(SITE, { recursive: true, encoding: 'utf8' }) : [])

const config = readFileSync(join(import.meta.dirname, '..', 'netlify.toml'), 'utf8')
const allowed = new RegExp(/remote_images = \['([^']+)'\]/.exec(config)?.[1] ?? 'no allowlist')

const pages = [...files]
  .filter((f) => f.endsWith('.html'))
  .map((file) => ({ file, html: readFileSync(join(SITE, file), 'utf8').replaceAll(/<!--[\s\S]*?-->/g, '') }))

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
  it('has a home page', () => {
    expect(files.has('index.html')).toBe(true)
  })

  it('links only to files that exist', () => {
    const broken = pages.flatMap(({ file, html }) =>
      [...html.matchAll(/(?:\s(?:src|href)\s*=\s*|\bhref\s*:\s*)(["'])(.*?)\1/gi)]
        .map((m) => m[2] ?? '')
        .filter((url) => missing(file, url))
        .map((url) => `${file} -> ${url}`)
    )

    expect(broken).toEqual([])
  })

  // The site's Content-Security-Policy is `script-src 'self'`, so a script from
  // anywhere else is silently blocked.
  it('loads every script from this site', () => {
    const remote = pages.flatMap(({ file, html }) =>
      [...html.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']((?:https?:)?\/\/[^"']+)/gi)].map((m) => `${file} -> ${m[1]}`)
    )

    expect(remote).toEqual([])
    expect(pages.filter(({ html }) => html.includes('google-analytics')).map((p) => p.file)).toEqual([])
  })

  // Frames from elsewhere are blocked the same way, under `default-src 'self'`.
  it('frames nothing from another site', () => {
    expect(pages.filter(({ html }) => /<iframe\b/i.test(html)).map((p) => p.file)).toEqual([])
  })

  // The photos live in Contentful (AWK-110); git keeps only the page furniture.
  it('serves its photos through the image CDN, from an allowed source', () => {
    const sources = pages.flatMap(({ html }) =>
      [...html.matchAll(/\/\.netlify\/images\?url=([^"'&\s]+)/g)].map((m) => decodeURIComponent(m[1] ?? ''))
    )

    expect(sources.length).toBeGreaterThan(0)
    expect(sources.filter((source) => !allowed.test(source))).toEqual([])
    expect([...files].filter((f) => /^assets\/images\/[^/]+\/.+\.(?:jpe?g|png|gif)$/i.test(f))).toEqual([])
  })
})
