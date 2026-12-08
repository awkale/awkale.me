import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * AWK-84: a re-harvest reports what it lost against the committed harvest.
 *
 * The script is run as a subprocess inside a throwaway repository, with every
 * `.imslp-cache/` stage pre-filled so nothing reaches Contentful or IMSLP. The
 * fixture's IMSLP is whatever `Imslp` says it is for that run.
 */
const script = join(import.meta.dirname, 'imslp_harvest.py')

const CONCERTO = 'Piano Concerto in A minor, Op.16 (Grieg, Edvard)'
const SUITE = 'Holberg Suite, Op.40 (Grieg, Edvard)'

type Imslp = { eras?: string[]; categories?: Record<string, string[]>; pages?: string[] }

const full: Imslp = {
  eras: ['Romantic'],
  categories: { [CONCERTO]: ['Concertos', 'Romantic style'], [SUITE]: ['Suites'] },
}

const link = (id: string) => ({ sys: { id } })
const work = (id: string, title: string) => ({ sys: { id }, fields: { title, composer: link('cmp-grieg') } })

const archive = {
  composer: [{ sys: { id: 'cmp-grieg' }, fields: { sortName: 'Grieg, Edvard' } }],
  work: [work('wrk-concerto', 'Piano Concerto in A Minor'), work('wrk-suite', 'Holberg Suite')],
  programItem: [
    { sys: { id: 'pi-1' }, fields: { work: link('wrk-concerto') } },
    { sys: { id: 'pi-2' }, fields: { work: link('wrk-suite') } },
  ],
  concert: [{ sys: { id: 'cnc-1' }, fields: { attended: true, program: [link('pi-1'), link('pi-2')] } }],
}

// Without the GIT_* variables a hook exports, which would point at this repository.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))

function repository() {
  const root = mkdtempSync(join(tmpdir(), 'harvest-'))
  const dir = join(root, 'scripts', 'contentful')
  mkdirSync(dir, { recursive: true })
  mkdirSync(join(root, '.imslp-cache'))
  copyFileSync(script, join(dir, 'imslp_harvest.py'))
  writeFileSync(
    join(dir, 'period-and-forms.json'),
    JSON.stringify({ composerAliases: {}, formCategories: { Concertos: 'Concerto', Suites: 'Suite' } })
  )

  const git = (...args: string[]) => {
    const out = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: root,
      encoding: 'utf8',
      env,
    })
    if (out.status !== 0) throw new Error(`git ${args.join(' ')}: ${out.stderr}`)
  }
  git('init', '-q')

  const cache = (name: string, value: unknown) => writeFileSync(join(root, '.imslp-cache', name), JSON.stringify(value))

  function harvest({ eras = [], categories = {}, pages = [CONCERTO, SUITE] }: Imslp) {
    cache('archive.json', archive)
    cache('composer-index.json', ['Category:Grieg, Edvard'])
    cache('eras.json', { 'Grieg, Edvard': { eras, missing: false } })
    cache('members.json', { 'Grieg, Edvard': pages })
    cache('work-categories.json', categories)
    const out = spawnSync('python3', [join(dir, 'imslp_harvest.py')], {
      encoding: 'utf8',
      env: {
        ...env,
        CONTENTFUL_SPACE_ID: 'x',
        CONTENTFUL_ENVIRONMENT: 'x',
        CONTENTFUL_DELIVERY_TOKEN: 'x',
      },
    })
    return { status: out.status, stdout: out.stdout, stderr: out.stderr }
  }

  const commit = () => {
    git('add', 'scripts')
    git('commit', '-qm', 'harvest')
  }

  return { harvest, commit }
}

/** A repository whose committed harvest holds everything in `full`. */
function harvested() {
  const repo = repository()
  repo.harvest(full)
  repo.commit()
  return repo
}

describe('what a re-harvest lost — AWK-84', () => {
  it('names a Work whose forms and styles shrank, with its page and both values', () => {
    const { status, stdout } = harvested().harvest({
      ...full,
      categories: { ...full.categories, [CONCERTO]: [] },
    })

    expect(status).toBe(0)
    expect(stdout).toContain('rows that lost a fact        1')
    expect(stdout).toContain(`work  Piano Concerto in A Minor — kept its page: ${CONCERTO}`)
    expect(stdout).toContain('forms: Concerto → none')
    expect(stdout).toContain('styles: Romantic → none')
    expect(stdout).not.toContain('Holberg Suite —')
  })

  it('reports no losses when the rows match the committed file', () => {
    const { status, stdout } = harvested().harvest(full)

    expect(status).toBe(0)
    expect(stdout).toContain('rows that lost a fact        0')
    expect(stdout).toContain('rows that gained one         0')
  })

  it('tells a Work that stopped matching from one that kept its page', () => {
    const { status, stdout } = harvested().harvest({ ...full, pages: [SUITE] })

    expect(status).toBe(0)
    expect(stdout).toContain(`work  Piano Concerto in A Minor — stopped matching: ${CONCERTO}`)
    expect(stdout).not.toContain('kept its page')
  })

  it('names a Composer whose eras shrank', () => {
    const { status, stdout } = harvested().harvest({ ...full, eras: [] })

    expect(status).toBe(0)
    expect(stdout).toContain('composer  Grieg, Edvard — kept its page: Grieg, Edvard')
    expect(stdout).toContain('eras: Romantic → none')
  })

  it('counts gains without listing them', () => {
    const { stdout } = harvested().harvest({ ...full, eras: ['Early 20th century', 'Romantic'] })

    expect(stdout).toContain('rows that lost a fact        0')
    expect(stdout).toContain('rows that gained one         1')
    expect(stdout).not.toContain('Grieg, Edvard —')
  })

  it('does not call a row the committed file never held a loss', () => {
    const repo = repository()
    archive.concert[0].fields.program = [link('pi-2')]
    repo.harvest(full)
    repo.commit()
    archive.concert[0].fields.program = [link('pi-1'), link('pi-2')]

    const { stdout } = repo.harvest({ ...full, categories: {} })

    expect(stdout).toContain('rows that lost a fact        1')
    expect(stdout).not.toContain('Piano Concerto')
  })

  it('still reports a loss on the next run, until the harvest is committed', () => {
    const repo = harvested()
    repo.harvest({ ...full, eras: [] })

    expect(repo.harvest({ ...full, eras: [] }).stdout).toContain('rows that lost a fact        1')
  })

  it('prints no summary when there is no committed harvest', () => {
    const { status, stdout, stderr } = repository().harvest(full)

    expect(stderr).not.toContain('fatal')
    expect(status).toBe(0)
    expect(stdout).toContain('yielding a form')
    expect(stdout).not.toContain('lost a fact')
  })
})
