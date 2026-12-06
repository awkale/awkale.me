import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * `public/_headers` — the two cutover properties of AWK-44, and the policy that has
 * to survive the edit that establishes them.
 *
 * Both failures are invisible on a working page: a leftover sitewide `noindex`
 * ships a site nobody can find, and a missing per-path one gets `/contact/sent/`
 * indexed. Nothing renders differently either way, and ADR-0010 means nothing
 * reports it. What no local test can see is how Netlify's edge merges these rules,
 * so the manual `curl` of both paths in AWK-46's runbook is still the check on the
 * live site; `curl-sweep.sh` does not look at headers.
 */
const SOURCE = join(import.meta.dirname, '..', 'public', '_headers')
const BUILT = join(import.meta.dirname, '..', 'build', 'client', '_headers')

type Header = { path: string; name: string; value: string }

function parse(file: string): Header[] {
  const headers: Header[] = []
  let path = ''

  const lines = readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'))

  // Netlify's format: an unindented line names a path, indented ones are its headers.
  for (const line of lines) {
    if (/^\s/.test(line)) {
      const colon = line.indexOf(':')
      headers.push({
        path,
        name: line.slice(0, colon).trim().toLowerCase(),
        value: line.slice(colon + 1).trim(),
      })
    } else {
      path = line.trim()
    }
  }

  return headers
}

const headers = parse(SOURCE)

describe('public/_headers', () => {
  it('keeps exactly /contact/sent, in both spellings, out of search engines', () => {
    // One assertion for both halves: nothing sitewide may carry the tag, and the
    // one page that must keep it still does.
    const robots = headers.filter((h) => h.name === 'x-robots-tag')

    expect(robots).toEqual([
      { path: '/contact/sent', name: 'x-robots-tag', value: 'noindex' },
      { path: '/contact/sent/', name: 'x-robots-tag', value: 'noindex' },
    ])
  })

  it('still sends the Content-Security-Policy on every path', () => {
    const policies = headers.filter((h) => h.name === 'content-security-policy')

    expect(policies.map((h) => h.path)).toEqual(['/*'])

    const directives = policies[0].value.split(';').map((d) => d.trim())

    // `form-action` has no fallback to `default-src` (ADR-0011), and `img-src`
    // takes no `data:` (ADR-0013).
    expect(directives).toContain("default-src 'self'")
    expect(directives).toContain("form-action 'self'")
    expect(directives).toContain("img-src 'self'")
    // Exact, because a hash or nonce added "as well" makes browsers ignore
    // 'unsafe-inline' and blocks the route's own inline scripts.
    expect(directives).toContain("script-src 'self' 'unsafe-inline'")
  })
})

describe.skipIf(!existsSync(BUILT))('built _headers', () => {
  it('is copied to build/client byte-for-byte, or none of it applies', () => {
    expect(readFileSync(BUILT, 'utf8')).toBe(readFileSync(SOURCE, 'utf8'))
  })
})
