import { Link } from 'react-router'

import { CreditList } from '../components/credit-list'
import { loadArchive, type ProgramEntry } from '../lib/archive'
import { arrangerCredit, formatDate } from '../lib/format'
import type { Route } from './+types/concert'

/**
 * A single concert. Lists ONLY what Alex played: a sat-out work is omitted from
 * the programme entirely, because the page documents his appearance rather than
 * the BSO's event (ADR-0006). The sweep has already applied that rule, so
 * anything reaching this component is his.
 *
 * The arranger byline is NOT decoration. 2019-12-15 carries two distinct works
 * both titled "The Nutcracker Suite" — Tchaikovsky's own and Ellington's
 * arrangement — and without the byline rendered, those two items are an
 * identical repeated line.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const { concerts } = await loadArchive()
  const concert = concerts.find((c) => c.slug === params.date)

  // Unreachable in a build, since every path came from this same sweep. It is
  // here because the alternative is a `!` that turns a data gap into a null
  // dereference three lines further down.
  if (!concert) throw new Response(`No concert on ${params.date}`, { status: 404 })

  return { concert }
}

/** A composer's name, linked when they have a page (AWK-106). */
function ComposerName({ name, slug }: { name: string; slug: string | null }) {
  if (!slug) return name

  // `row-above` keeps this clickable over the work link, which covers the row.
  return (
    <Link to={`/concerts/composers/${slug}/`} className="row-above underline">
      {name}
    </Link>
  )
}

/** `byline` from lib/format, with each of the two people linked separately. */
function Byline({ item }: { item: ProgramEntry }) {
  if (!item.composerName) return '—'

  const credit = arrangerCredit({ arranger: item.arrangerName, arrangementType: item.arrangementType })

  return (
    <>
      <ComposerName name={item.composerName} slug={item.composerSlug} />
      {credit && item.arrangerName ? (
        <>
          , {credit.slice(0, -item.arrangerName.length)}
          <ComposerName name={item.arrangerName} slug={item.arrangerSlug} />
        </>
      ) : null}
    </>
  )
}

export default function Concert({ loaderData }: Route.ComponentProps) {
  const { concert } = loaderData

  // AWK-60, and it is per concert rather than per row on purpose. If ANY item
  // names its own conductor the column appears and every row fills it in,
  // including the rows that inherited — a column present but blank on two rows
  // of three reads as missing data rather than as "the same person as above".
  //
  // The heading line keeps naming `concert.conductor` either way. On a split
  // concert that is the evening's principal, not a claim about every item, and
  // the column is what answers per item.
  const conductorSplit = concert.program.some((item) => item.conductorIsOwn)

  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <p className="kicker">
          <Link to="/concerts/" className="no-underline hover:underline">
            Concert
          </Link>
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">{formatDate(concert.date)}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {/* Hall and location join with a COMMA and count as one segment, so the
              line reads as a place — `Walt Whitman Hall, Brooklyn College` — rather
              than as two peer facts either side of a middot.

              `|| null` is load-bearing: with no hall the inner join yields '', which
              is truthy to nothing but survives no filter of its own, and the outer
              line would open on a middot. Coercing to null lets the same
              filter(Boolean) below drop it. */}
          {[
            [concert.hall, concert.hallLocation].filter(Boolean).join(', ') || null,
            concert.conductor,
            ...concert.orchestras.map((o) => o.name),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>

        <table className="mt-6 w-full border-collapse text-[0.8rem]">
          <thead>
            <tr>
              <th className="eyebrow w-10 border-b border-border px-2 py-1.5 text-right font-medium">#</th>
              <th className="eyebrow border-b border-border px-2 py-1.5 text-left font-medium">Composer</th>
              <th className="eyebrow border-b border-border px-2 py-1.5 text-left font-medium">Work</th>
              {conductorSplit ? (
                <th className="eyebrow border-b border-border px-2 py-1.5 text-left font-medium">Conductor</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {concert.program.map((item) => (
              <tr key={item.id}>
                <td className="tabular border-b border-border-subtle px-2 py-1.5 text-right align-baseline text-muted-foreground">
                  {item.order}
                </td>
                <td className="border-b border-border-subtle px-2 py-1.5 align-baseline">
                  <Byline item={item} />
                </td>
                <td className="border-b border-border-subtle px-2 py-1.5 align-baseline">
                  {/* Works are addressed canonically under their composer
                      (ADR-0001), so an item whose work has no composer has no
                      address and renders flat rather than as a dead link. */}
                  {item.composerSlug && item.workSlug ? (
                    <Link
                      to={`/concerts/composers/${item.composerSlug}/works/${item.workSlug}/`}
                      className="row-stretch no-underline"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                  {/* AWK-68. Under the work, INSIDE its cell — not a fifth
                      column. CreditList carries the why. */}
                  <CreditList credits={item.credits} className="mt-0.5" />
                </td>
                {conductorSplit ? (
                  <td className="border-b border-border-subtle px-2 py-1.5 align-baseline text-muted-foreground">
                    {item.conductorName ?? '—'}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>

        {/* ADR-0012: an outbound text link to whoever already publishes the
            recording. Never embedded, never self-hosted. An item-less recording
            covers the whole concert. */}
        {concert.recordings.length > 0 ? (
          <section className="mt-6 border-t border-border-subtle pt-3">
            <h2 className="eyebrow">Recordings</h2>
            <ul className="m-0 mt-1.5 list-none p-0 text-sm">
              {concert.recordings.map((recording) => (
                <li key={recording.id}>
                  <a href={recording.url} className="row-link block px-2 py-1">
                    {recording.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-6 max-w-[var(--measure)] border-t border-border-subtle pt-3 text-xs text-muted-foreground">
          Only what I played is listed.
        </p>
      </div>
    </main>
  )
}
