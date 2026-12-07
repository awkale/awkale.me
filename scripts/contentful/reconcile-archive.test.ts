import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * AWK-58: the classification rules in `reconcile_archive.py`, run against a
 * fixture. No network and no token — the script's `--existing` and `--graph`
 * flags exist so this is possible, and are how a live report can be rehearsed.
 *
 * The rules are Python and this suite is TypeScript, so each test runs the script
 * as a subprocess with `--json` and reads the result. The script uses only the
 * standard library, so unlike `parse_archive.py` nothing needs installing.
 */
const here = import.meta.dirname
const script = join(here, 'reconcile_archive.py')
const declaration = JSON.parse(readFileSync(join(here, 'merge-composers.json'), 'utf8')) as {
  arrangementTypes: Record<string, string>
}
const verbs = Object.keys(declaration.arrangementTypes).filter((key) => key !== 'note')

type Rec = Record<string, unknown>
type Bucket = { id: string; label: string; liveId: string | null; archivedAt: string | null }
type Result = {
  buckets: Record<string, Record<'matched' | 'known_divergence' | 'matched_archived' | 'absent', Bucket[]>>
  expected: { type: string; field: string; id: string; reason: string }[]
  signal: { type: string; field: string; id: string; reason: string }[]
  fillable: Record<string, number>
}

function run(types: Record<string, Record<string, Rec>>, live: Record<string, unknown[]>): Result {
  const dir = mkdtempSync(join(tmpdir(), 'reconcile-'))
  writeFileSync(join(dir, 'graph.json'), JSON.stringify({ types }))
  writeFileSync(join(dir, 'live.json'), JSON.stringify(live))
  const out = spawnSync(
    'python3',
    [script, '--json', '--graph', join(dir, 'graph.json'), '--existing', join(dir, 'live.json')],
    { encoding: 'utf8', env: { ...process.env, CONTENTFUL_CMA_TOKEN: '' } }
  )
  if (out.status !== 0) throw new Error(`reconcile_archive.py exited ${out.status}: ${out.stderr}`)
  return JSON.parse(out.stdout) as Result
}

const person = (first: string, last: string): Rec => ({
  firstName: first,
  lastName: last,
  sortName: `${last}, ${first}`,
})
const ids = (bucket: Bucket[]) => bucket.map((b) => b.id).sort()

describe('the buckets — AWK-58', () => {
  const graph = {
    composer: {
      'cmp-ravel-ok': person('Maurice', 'Ravel'),
      'cmp-sullivan-sir-arthur': person('Sir Arthur', 'Sullivan'),
      'cmp-mussorgsky-orch-by-ravel': person('Modest (orch. by Ravel)', 'Mussorgsky'),
      'cmp-newcomer': person('Nobody', 'Newcomer'),
    },
    hall: { 'hal-st-ann': { name: 'Church of St. Ann & other locations', location: null, slug: 'st-ann' } },
  }
  const live = {
    composer: [
      { id: 'cmp-ravel-ok', fields: person('Maurice', 'Ravel') },
      { id: 'cmp-sullivan-sir-arthur', archivedAt: '2026-08-15T10:00:00Z', fields: person('Sir Arthur', 'Sullivan') },
    ],
    hall: [],
  }
  const result = run(graph, live)
  const composers = result.buckets.composer

  it('puts each entry in exactly one bucket, and the buckets cover the graph', () => {
    const all = Object.values(composers).flatMap(ids)
    expect(all.sort()).toEqual(Object.keys(graph.composer).sort())
    expect(new Set(all).size).toBe(all.length)
  })

  it('names a live, unarchived match as matched', () => {
    expect(ids(composers.matched)).toEqual(['cmp-ravel-ok'])
  })

  it('does not count an archived entry as matched — the space retired it', () => {
    expect(ids(composers.matched_archived)).toEqual(['cmp-sullivan-sir-arthur'])
    expect(composers.matched_archived[0].archivedAt).toBe('2026-08-15T10:00:00Z')
    expect(ids(composers.matched)).not.toContain('cmp-sullivan-sir-arthur')
  })

  it('calls an unmatched arranger-in-firstName composer a known divergence', () => {
    expect(ids(composers.known_divergence)).toEqual(['cmp-mussorgsky-orch-by-ravel'])
  })

  it('calls an unmatched, unexplained entry genuinely absent', () => {
    expect(ids(composers.absent)).toEqual(['cmp-newcomer'])
    expect(ids(result.buckets.hall.absent)).toEqual(['hal-st-ann'])
  })

  it.each(verbs)('recognises the declared verb %s as a known divergence', (verb) => {
    const r = run({ composer: { 'cmp-x': person(`Modest (${verb} by Someone)`, 'Mussorgsky') } }, { composer: [] })
    expect(ids(r.buckets.composer.known_divergence)).toEqual(['cmp-x'])
  })

  it('declares the four verbs ADR-0005 names, so the test above is not vacuous', () => {
    expect(verbs.sort()).toEqual(['arr.', 'ed.', 'orch.', 'trans.'])
  })
})

describe('the conflicts split — AWK-58', () => {
  const graph = {
    composer: {
      'cmp-kodaly': person('Zoltan', 'Kodaly'),
      'cmp-beethoven': person('Ludwig', 'van Beethoven'),
      'cmp-same': { ...person('Maurice', 'Ravel'), slug: 'ravel-hashed-abc123' },
    },
    hall: { 'hal-b': { name: 'Brooklyn Academy', location: 'Brooklyn', slug: 'x-1' } },
  }
  const live = {
    composer: [
      { id: 'cmp-kodaly', fields: person('Zoltán', 'Kodály') },
      { id: 'cmp-beethoven', fields: person('Ludwig', 'Beethoven') },
      { id: 'cmp-same', fields: { ...person('Maurice', 'Ravel'), slug: 'ravel' } },
    ],
    hall: [{ id: 'hal-b', fields: { name: 'Brooklyn Academy', location: 'Brooklyn, NY', slug: 'brooklyn-academy' } }],
  }
  const result = run(graph, live)
  const signalFields = result.signal.map((s) => `${s.id}.${s.field}`)

  it('keeps slug and location-prefix rows out of the signal', () => {
    expect(result.expected.map((e) => `${e.id}.${e.field}`).sort()).toEqual([
      'cmp-same.slug',
      'hal-b.location',
      'hal-b.slug',
    ])
    expect(signalFields).not.toContain('cmp-same.slug')
  })

  it('surfaces the unaccented and the prefix-filed names as signal', () => {
    expect(signalFields).toContain('cmp-kodaly.firstName')
    expect(signalFields).toContain('cmp-kodaly.lastName')
    expect(signalFields).toContain('cmp-beethoven.lastName')
    expect(result.signal.find((s) => s.id === 'cmp-kodaly' && s.field === 'lastName')?.reason).toMatch(/diacritics/)
  })

  it('treats an unrecognised difference as signal, never as expected', () => {
    const r = run(
      { hall: { 'hal-c': { name: 'Hall', location: 'Queens', slug: 's' } } },
      { hall: [{ id: 'hal-c', fields: { name: 'Hall', location: 'Bronx', slug: 's' } }] }
    )
    expect(r.signal.map((s) => s.field)).toEqual(['location'])
    expect(r.expected).toEqual([])
  })

  it('reports no conflicts for an archived match', () => {
    const r = run(
      { composer: { 'cmp-a': person('Sir Arthur', 'Sullivan') } },
      { composer: [{ id: 'cmp-a', archivedAt: '2026-08-15T00:00:00Z', fields: person('Arthur', 'Sullivan') }] }
    )
    expect(r.signal).toEqual([])
  })
})

describe('the real baseline — AWK-58', () => {
  const graph = JSON.parse(readFileSync(join(here, 'bso-graph.json'), 'utf8')) as {
    types: Record<string, Record<string, Rec>>
  }

  it('accounts for every composer in the graph against an empty space', () => {
    const r = run({ composer: graph.types.composer }, { composer: [] })
    const counted = Object.values(r.buckets.composer).reduce((n, b) => n + b.length, 0)
    expect(counted).toBe(Object.keys(graph.types.composer).length)
    // The contaminated forms are recognised from the declaration, not hardcoded.
    expect(r.buckets.composer.known_divergence.length).toBeGreaterThan(0)
  })
})

describe('the script cannot write — AWK-58', () => {
  const source = readFileSync(script, 'utf8')

  it('issues no write verb to the CMA and offers no write flag', () => {
    expect(source).not.toMatch(/\b(POST|PUT|DELETE|PATCH)\b/)
    expect(source).not.toMatch(/--(publish|apply)/)
  })

  it('refuses an unknown flag instead of ignoring it', () => {
    const out = spawnSync('python3', [script, '--publish'], { encoding: 'utf8' })
    expect(out.status).not.toBe(0)
    expect(out.stderr).toMatch(/unrecognised argument/)
  })
})
