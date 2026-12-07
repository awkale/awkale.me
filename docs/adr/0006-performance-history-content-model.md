---
status: accepted
---

# Content model for the performance history

Participation is two optional fields on the existing `concert` type — `attended`
and `satOut` — and it is **positively asserted** rather than inferred from a date.
`/concerts` publishes only what Alex performed: a Concert gets a page when
`attended` is true, a Work gets one when he played it on at least one occasion,
and nothing that he sat out is surfaced anywhere. No new content type, and no
performer entity.

> **See [ADR-0015](0015-contentful-is-the-source-of-truth.md) (AWK-58).** Every mention below
> of a "re-import" or of the importer describes machinery that has since been retired: the
> space is the source of truth and the sheet is a reconciliation baseline.

## The section is a repertoire, not an archive

This record exists because the question it answers was posed backwards. The
ticket asked how to represent participation *on top of* the concert archive,
which framed the archive as the subject and Alex's involvement as an annotation
on it.

It is the other way round. The section exists to say **"I played Beethoven's
Fifth Symphony in 2012"** — the atomic claim is a work, a date, and a first
person. The Brooklyn Symphony Orchestra's institutional record is *substrate* for
that claim, one source among future others, and the orchestra can publish its own
programs. [ADR-0001](0001-url-structure.md) already called the section personal;
this makes it operative, because it decides what gets a page.

Everything below follows from that inversion, including the two decisions that
would otherwise look over-strict: that unmarked data publishes nothing, and that
a sat-out work is omitted rather than annotated.

## Participation is asserted, never inferred

`attended: true` is set explicitly on every Concert Alex played. **The build
reads no dates.**

The alternative — treat `date >= 2001-05-24` as the scope filter and record only
the exceptions — was the working assumption for most of this map's life, and it
survives only while the space holds exactly one source. It breaks in both
directions the moment a second arrives, and a second is planned: Alex intends to
add pre-BSO youth-orchestra programs. Those fall *outside* the window while being
performances, and the 119 pre-tenure BSO concerts sit *inside* the database while
not being performances. A date window cannot separate them, and bolting a second
window on per source multiplies the special cases forever.

Positive assertion also has a property no window has: **it fails closed.** An
import can only ever add rows that publish nothing, because nothing publishes
until a human marks it. That is the guarantee worth having on a space whose bulk
loading is done by script.

So `attended` carries three meaningful states, not two:

| Value | Meaning | Publishes? |
| --- | --- | --- |
| `true` | Alex played this Concert | yes |
| `false` | he was in the orchestra and missed this date | no |
| unset | not his history — the 119 pre-tenure seed entries | no |

`false` and unset both publish nothing, and the distinction is still worth
keeping: `false` is a considered judgement about a date he could have played,
unset is a row he was never part of. Collapsing them would lose the record of
which concerts were actually reviewed.

This demotes **2001-05-24 from a rule to a seeding convenience.** It is how the
first 127 flags get their value, and it is read nowhere afterwards. The date and
its robustness are still recorded in
[AWK-10](https://linear.app/awkale/issue/AWK-10/list-the-concerts-i-missed-in-seasons-28-52);
they simply no longer govern anything at build time.

## The join is expressed by which Concert holds the link

Participation is per piece, and
[AWK-10](https://linear.app/awkale/issue/AWK-10/list-the-concerts-i-missed-in-seasons-28-52)
established why it cannot be a field on `programItem`: **seven in-scope programs
were performed on two dates each and share one set of `programItem` entries.**
Twenty items are shared this way, across fourteen Concerts. A flag on the item
cannot distinguish night one from night two, and sit-outs genuinely differ
between nights.

`satOut` on `concert` satisfies that requirement structurally rather than by
adding a type. The two nights are two `concert` entries, each holding its own
`satOut` array, so they diverge freely while pointing at shared items. The
`(concert, programItem)` pair is identified by *which entry the link lives on* —
there is no composite key to construct.

That also means AWK-10 ruled out slightly more than it needed to when it
dismissed "a boolean on `concert`". A lone boolean is genuinely insufficient; a
boolean *plus a link array* on the same type is not.

**Read the Concert from the link's owner, never from the item's id.** Program-item
ids are positional and derived from the concert id, and a run's second night
carries the *first* night's ids — `cnc-20070523` links `pi-20070520-*`. Anything
inferring a date from an id prefix misattributes those twenty items.

## What publishes

| Surface | Rule |
| --- | --- |
| Concert page | `attended == true` |
| Work page | at least one pair where `attended` **and** the item is not in that Concert's `satOut` |
| Composer page | at least one qualifying Work |

**The Work rule is per pair, not per Work.** Of the 348 in-scope works, 294 were
played once, 52 twice and 2 three times. Sitting out one performance of a work
played at another must not erase it, so the rule quantifies over occasions and
takes the disjunction.

Both axes cut. A missed Concert removes its page and any Work reachable only
through it; a sat-out item removes the Work if that was its only performance.
Letting `satOut` merely annotate was the runner-up and is rejected below.

**Today that yields 121 Concerts, 322 Works and 148 Composers — 591 routed pages,
roughly 597 with indexes, plus N case studies** — against 127 / 348 / 156 for the
full in-scope archive.

> **Corrected to 147 Composers by
> [ADR-0008](0008-archive-slug-source.md).** Walton is one person split across two
> records by an honorific — `Walton, Sir William` and `Walton, William` — and both
> halves hold played Works, so every figure from this record onward counted him
> twice. The Concert and Work counts are unaffected and reconcile exactly. **590
> routed pages, roughly 596 with indexes, plus N.**

The two axes cost different things, which is worth seeing separately:

| Marked | Concert pages | Work pages | Composers |
| --- | --- | --- | --- |
| 6 Concerts missed | −6 | −22 | −8 |
| 4 items sat out | 0 | −4 | 0 |

The sit-outs remove four Works because each was the only performance of that
Work; none of their Composers disappear, since Haydn, Strauss and Stravinsky all
have other Works he did play. That is the per-pair rule doing exactly its job —
had any of the four been played on another date, the sit-out would have removed
nothing.

**This replaces a fixed page count with a rule.** ADR-0001 quoted a figure;
there is now no figure to quote, because the count moves — down as the
participation checklist is filled in, up as pre-BSO programs are added. Anything
that needs the number must compute it from the same rules above.

## Surfaces

Concerts, Works and Composers are routed, as ADR-0001 set out. Of the remaining
dimensions, **Conductor and Hall are browse filters; Soloist and Ensemble are
credits that display but do not filter.**

> **Amended 2026-09-06.** "Credits that display" now has a defined shape: the
> per-item credit line is the verbatim `credits` array, and an opera cast is that
> line with several names. See
> [the amendment](#amendment--a-cast-is-its-credits-2026-09-06) at the foot of
> this record.

Restricting the page set to what Alex played is what makes the filters worth
having. **16 conductors and 5 halls** read as one player's career; the
archive-wide 37 and 13 read as an institution's history. Soloist is the
instructive rejection — 144 distinct names sounds like the richest facet
available, but **256 of the 404 pairs have no soloist at all**, so as a filter it
would be empty across two-thirds of the library while remaining essential as a
per-item credit. Cardinality was the wrong measure; coverage was the right one.

**Season is dropped as a surface entirely.** This is the one facet cut on
scoping rather than data quality: it is complete, 25 seasons appear in scope, and
it is still removed, because a numbered season is a property of the orchestra's
calendar and means nothing for a youth-orchestra date or anything else added
later. `concert.season` stays on the type and stays populated for BSO entries; it
is simply never rendered. **The chronological spine is the date, grouped by
year** — the one temporal key every source can supply.

> **Amended 2026-08-29.** "A property of the orchestra's calendar" is the right
> instinct pointed at the wrong entity, and "populated for BSO entries" describes
> only half of what the space already holds. See
> [the amendment](#amendment--season-is-scoped-to-an-institution-2026-08-29) at
> the foot of this record. The decision it qualifies — that Season is never a
> published surface — is unchanged.

Genre is deliberately left open, as
[AWK-13](https://linear.app/awkale/issue/AWK-13/decide-the-genre-coverage-policy-for-my-348-works).
Under the published set the gap is **104 of 322 works, 32%**, with 14 of the 17
genres appearing at all.

## Rendering

**Work pages assert it — "I played this"** — with the date, conductor and hall as
provenance.

The hedged alternative ("on a program I played") was adopted first and then
reversed, and the reversal is worth recording because it was *earned* rather than
preferred. The hedge was proposed on a real asymmetry: whole-concert absences are
recallable and that axis can converge on complete, while individual sit-outs
mostly are not, so `satOut` will always be under-reported. But once sat-out works
are excluded from the page set altogether, every Work page that exists is a work
Alex played. The strict rule above is what buys the plain claim; with a laxer
rule the hedge would have been mandatory.

**Concert pages list only what he played.** A sat-out work is omitted, not marked.
Shown-but-unmarked and shown-with-a-marker were both considered on the argument
that a Concert page documents an event and a program with holes misrepresents it
— which is correct about events and wrong about this page, whose subject is
Alex's appearance on that date. Listing a work he sat out would put music in his
record that is not his.

Review state is **not** tracked. Distinguishing "reviewed and played" from "not
yet considered" requires writing to every played Concert, which is 121 writes and
defeats the seeding that makes this model cheap. The under-reporting of `satOut`
is therefore a known and accepted limitation rather than a modelled one.

**The first pass of real sit-out data suggests the asymmetry is milder than
feared, though.** All four items marked are wind pieces — Haydn's *Divertimento
(Feldparthie)*, Strauss's *Serenade for 13 Winds*, Stravinsky's *Octet for Winds*
and Strauss's *Sonatina No. 1 for Winds*. They were not recalled individually so
much as **derived from instrumentation**: a piece scored without Alex's section is
a piece he did not play, which is a rule he can apply to a program he barely
remembers. That makes `satOut` far more tractable than "what do you remember about
a Thursday in 2004" implies, and it means the residual risk is concentrated in
ordinary absences from otherwise-scored works rather than spread across all 404
occasions.

## Schema

Two optional fields added to `concert`. No other type changes.

> **Amended 2026-08-30.** "No other type changes" no longer holds: `programItem`
> gained an optional `conductor` under AWK-60, because a concert shared between
> two conductors could otherwise name only one of them. See
> [the amendment](#amendment--a-program-item-may-name-its-own-conductor-2026-08-30)
> at the foot of this record.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `attended` | Boolean | no | `true` published, `false` missed, unset not-his-history |
| `satOut` | Array\<Link\<`programItem`\>\> | no | items sat out at this Concert; must be a subset of this Concert's `program` |

No performer entity. On a personal site every participation record is implicitly
Alex's, and a shared `person` type spanning composer, conductor and soloist was
already ruled out of scope by
[ADR-0005](0005-composer-identity-and-arrangements.md). No instrument or chair
field either: both were constant across all 127 Concerts, so the instrument is a
site-wide constant stated in copy, and a field that never varies is not data.

## Considered options

**Where participation lives.** A dedicated `participation` type per
`(concert, programItem)` pair — up to 404 entries — is the textbook join and the
only shape in which "played" is asserted per item rather than implied by absence
from `satOut`. It was rejected as 404 entries to author and publish for
information that two fields already carry. A `participation` type per Concert, up
to 127 entries, keeps the personal fact off the institutional `concert` type,
which is a separation this map states elsewhere; rejected because the separation
is notional in a single-tenant space with no other consumer, and
[ADR-0003](0003-portfolio-content-model.md) set the precedent of extending
existing types over adding new ones. A roster or membership concept spanning date
ranges was listed in the ticket and has no application at all — instrument and
chair were constant, and positive assertion removes the date reasoning a roster
would encode.

**What a sit-out does.** Having `attended: false` cut pages while `satOut` only
annotates has a real argument behind it: it puts the structural consequence on
the recallable axis and leaves the unreliable one cosmetic, so the page set stops
moving as sit-outs surface years later. Rejected because it leaves music on the
site that Alex did not play, which is the single thing the section exists not to
do. The cost is accepted knowingly — see Consequences.

**Index defaults.** Publishing all 127 in-scope Concerts with a "did not play"
marker was the initial recommendation, on the grounds that data entry should
never delete URLs and that ADR-0001's count assumed the full set. Rejected on the
reframe: that is an archive with annotations, and the orchestra can publish its
own archive.

## Consequences

**ADR-0001's page count is superseded, and the CI assertion changes shape.**
[ADR-0002](0002-hosting-and-deploy-pipeline.md) and
[ADR-0004](0004-design-system-and-tokens.md) both quote a fixed total; those
numbers now describe the in-scope archive rather than the published site.
ADR-0004's landmine — that an `ssr: false` route missing from the `prerender`
list degrades silently to an empty `HydrateFallback` shell — makes this more than
bookkeeping: the count assertion guarding it **must derive its expectation from
Contentful using the rules above**, because a hardcoded number is now guaranteed
to drift wrong, and the failure it catches is invisible without it.

**Contentful cannot enforce that `satOut` is a subset of `program`.** Array
validations cannot be conditional on another field — the same limit ADR-0004 hit
on `imageGroup.sideBySide`. Unenforced, a sit-out can point at a work that was
never on that program, and it would render as a silently missing item rather than
an error. This must be asserted in the build.

**Data entry now deletes URLs.** Marking a Concert missed removes its page and any
Work reachable only through it — 22 Work pages for the six already marked — and a
sit-out removes a Work outright when it was that Work's only performance, as all
four marked sit-outs were. Before
cutover that is harmless; afterwards it 404s live URLs, and Contentful offers no
confirmation step, so a mistaken `attended: false` is a silent deletion. Two
mitigations, neither of which is a decision: finish
[AWK-19](https://linear.app/awkale/issue/AWK-19/mark-up-the-participation-checklist)
before cutover, and treat later corrections as redirect work under ADR-0002's
`_redirects` mechanism.

**Participation data must be loaded after the pending re-import, not before.**
Program-item ids are positional, so the re-import that applies the `shares` fix
renumbers items on the eight run Concerts — invalidating any `satOut` link already
recorded against them. Tracked as
[AWK-20](https://linear.app/awkale/issue/AWK-20/re-import-the-archive-after-the-shares-fix-and-clean-up-13-orphaned),
which must precede
[AWK-19](https://linear.app/awkale/issue/AWK-19/mark-up-the-participation-checklist)'s
output reaching Contentful.

**One data gap now hides a Concert from a browse filter.** The 2007-12-16
Concert is the only played Concert with no conductor recorded — a ditto in the
source that AWK-10 flagged for hand-filling. With Conductor now one of only two
browse filters, that Concert is invisible to it until the cell is filled.

**Every performance added must carry a real date.** ADR-0001 keys Concert URLs by
date and the importer derives ids as `cnc-YYYYMMDD`, so a program recovered with
only a year or a month has no route and no id. This was raised as a possible
blocker for pre-BSO material and dissolved — Alex confirms those programs carry
dates — but it is a standing constraint on anything added later, not a solved
problem. `concert.dateNote` exists for imprecision in *display*; it does not
supply a key.

**The archive keeps growing while the published site shrinks.** The 119
pre-tenure Concerts, the 3 undateable ones, and every unmarked row stay in
Contentful as substrate. Anything counting entries to sanity-check the build will
find far more than the site publishes, and the difference is not an error.

**Alex is in none of the source data.** No "Kale" appears among the 310 soloists,
37 conductors or 27 ensembles, which confirms from the other direction that
section players were never recorded. Participation is entirely net-new data, so
there is nothing to reconcile against and no existing field to migrate.

## Amendment — Season is scoped to an institution (2026-08-29)

Filed from [AWK-59](https://linear.app/awkale/issue/AWK-59), which began as manual
entry from a printed Long Island Youth Orchestra program and immediately asked what
`Season 12` means once a second orchestra exists.

**This record cut Season as a surface for the right reason and described the data
wrongly on the way.** Two claims above do not survive contact with the space.

### "A property of the orchestra's calendar"

It is a property of the *institution's* calendar, and the two are not the same
thing here. The 52 Seasons are **one continuous numbering carried across two
renamings**:

| Orchestra | Concerts | Dates | Seasons |
| --- | --- | --- | --- |
| Brooklyn Heights Music Society | 15 | 1974-11-20 → 1977-10-25 | 1–5 |
| Brooklyn Heights Orchestra | 108 | 1977-12-17 → 2001-05-24 | 5–28 |
| Brooklyn Symphony Orchestra | 127 | 2001-11-08 → 2026-06-14 | 29–52 |

Season 5 **straddles a renaming mid-season** — it opens at BHMS on 1977-10-25 and
continues at BHO from 1977-12-17. So a single `season.orchestra` link would be
false for it, and AWK-59 adds `season.orchestras` as an array instead. The
numbering belongs to the institution; the array records which orchestra held the
year.

> **One case, not two.** The first survey of AWK-59 reported Season 28 as a
> second straddle, because the live space links its 2001-05-24 concert to BSO.
> Three sources disagree with that link — the spreadsheet, the concert's own
> title, and `docs/archive/participation-checklist.md` — and Alex settled it on
> 2026-08-29: **the link is wrong.** Season 28 is wholly BHO and the BSO name
> begins at Season 29. The array is still the right shape; it just rests on one
> case rather than two. The bad link is recorded under `knownLiveErrors` in
> `scripts/contentful/season-orchestras.json` and is not fixed by that migration.

### "Stays populated for BSO entries"

The archive was never BSO-only. Of 251 concerts, **127 are BSO, 108 BHO, 15 BHMS**,
and one is an All County Orchestra date that carries no season at all and keeps
none — a one-off guest appearance has no numbered calendar to belong to. The
sentence should have read *for the Brooklyn lineage*.

### What this does not change

**Season is still never rendered, and still not a facet.** It stays out of
`loadArchive()` and out of `app/lib/invariants.ts`; AWK-59's `(number, orchestra)`
uniqueness is enforced script-side, against a committed plan file, precisely so the
build does not start fetching data no route reads. The chronological spine remains
the date grouped by year.

What changes is that the field now has to be *correct* for a second institution
rather than merely unrendered, because manual entry writes it by hand.

### The trap worth recording

**A Season's number does not imply its year.** `1972 + number` holds exactly
through Season 47 (2019-2020) and then breaks — Season 48 is **2021-2022**, not
2020-2021, because the cancelled COVID season consumed no number. Season 47's own
`notes` field says so: `SUSPENDED; 2020-2021 SEASON CANCELED, DUE TO COVID-19
PANDEMIC`.

Any code that interpolates a year from a season number is silently wrong for the
last five seasons, and right for the first 47 — which is the worst available
failure shape. The year is derived from concert dates or it is not derived at all.
Two Seasons have no dated concerts and carry a hand-assigned year on that basis:
Season 1 (1973-1974, extrapolated back from Season 2) and Season 11 (1983-1984,
bracketed by Seasons 10 and 12, and `LOST` per its own note).

## Amendment — a Program item may name its own conductor (2026-08-30)

AWK-60. This record's Schema section said **two** optional fields on `concert` and
"no other type changes". There is now a third change, on a second type:
`programItem.conductor`, an optional `Link<conductor>`.

### The case that forced it

`concert.conductor` is a single Link, so a concert conducted by two people can
record only one. Two concerts need it:

* **2022-12-18** — Nicholas Armstrong and Felipe Tristan shared a BSO programme at
  the Brooklyn Museum of Art. Armstrong took the Rossini and the Elgar; Tristan
  conducted the Tchaikovsky Violin Concerto. The entry named Armstrong, and
  `participation-checklist.md` recorded the same, so Tristan appeared nowhere.
* **1993-07-26** — the Long Island Youth Orchestra at Dallas Brooks Hall,
  Melbourne. The printed programme names **six** conductors across six blocks:
  four choir conductors, Bruce Worland for the combined choirs and orchestra, and
  Martin Dreiwitz for the orchestral half and the closing item.

### Empty means "the concert's conductor"

The field is optional and **normally empty**, which is a decision rather than a
default. The alternative — stamping the concert's conductor onto every one of the
819 program items — copies a value that already exists once per concert, is free
to drift from it, and answers a question nobody asked of 807 of them.

So the fallback is resolved at read time in `app/lib/archive.ts`, and
`ProgramEntry` carries both the resolved `conductorName` and a `conductorIsOwn`
flag saying whether it was inherited. A caller never re-implements the fallback.

**An empty field that carries a meaning is invisible in the web app**, which is
why this one's help text is load-bearing rather than decorative.
`archive-schema.json` cannot set help text — Contentful stores it on the editor
interface — so it is a manual step, and the schema file's own `note` says so.

> **Amended 2026-09-12.** "A manual step" no longer holds. `archive-schema.json`
> now declares all six help texts the space carries and `migrate_schema.py`
> writes them to the editor interface, under AWK-62. The sentence this qualifies
> — that an empty field carrying a meaning makes its help text load-bearing — is
> why that work was done. See
> [the amendment](#amendment--help-text-is-declared-in-the-repo-2026-09-12) at
> the foot of this record.

### Why not `credits`

`programItem.credits` already holds 27 guest-choir conductors as
`"Jason Asbury, Director"` strings, which makes it look like the answer this
record already chose. It is not, and the reason is worth stating plainly:
**nothing reads it.** `app/lib/archive.ts` types a program item as
`{ label, order, work, soloists, conductor }` — `credits`, `note`, `character` and
`composer` are stored by the importer and never fetched. A conductor recorded
there renders nowhere.

An unlinked `conductor` entry fares no better. There is no `/conductors` route,
conductor is not a search kind, and the sweep resolves a conductor to a name only
through a link. A conductor record that nothing links is invisible too.

This does not settle whether `credits` should be rendered. That is a separate
question and is left open; accompanists remain unrendered.

> **Amended 2026-09-06.** Settled: `credits` is the record of a cast and is what
> a cast list renders from. Whether AWK-68 draws it as a column or a line beneath
> the work is still that ticket's call. See
> [the amendment](#amendment--a-cast-is-its-credits-2026-09-06) at the foot of
> this record.

### Rendering — per concert, not per row

A concert shows a Conductor column only if **at least one** of its items names its
own conductor, and then every row fills it in, inherited or not. A column present
but blank on two rows of three reads as missing data rather than as "the same
person as above". All 251 existing concerts render unchanged, because none of them
had an override until 2022-12-18 gained one.

The concert heading keeps naming `concert.conductor` either way. On a split
concert that is the evening's principal, not a claim about every item.

### One thing this quietly changes

Each Work's performance list carries `{ date, hall, conductor }`, and that
conductor was always the concert's. It is now the **item's** — a work page names
who conducted *that work*, which on a split concert is the finer answer and
everywhere else is the identical string.

### The trap, and why there is no ninth invariant

A run is one programme played on two nights, and both Concerts link the **same**
program items — 24 items in the space are shared that way. Such an item can carry
only one conductor, so a run that split its conducting between nights could not be
expressed.

Verified 2026-08-30: of those 24 shared items, **none** sit on concerts with
different conductors. Nothing is wrong, and an invariant guarding a case that does
not exist is a check that can only ever fire on a false positive. It is recorded
as a comment at the point of resolution instead. Promote it to a ninth invariant
in `app/lib/invariants.ts` when a real case appears — not before.

## Amendment — a cast is its Credits (2026-09-06)

AWK-75. This record made Soloist a credit that displays but does not filter, and
the conductor amendment above left "whether `credits` should be rendered" open.
The question that forced an answer was narrower: `programItem.character` cannot
hold an opera cast, and the parser knows it — it keeps the field only when the
credit naming a Character is the item's only credit, so the Act II _Carmen_ item,
nine singers and nine characters, carries none. Only 3 of 853 live items hold
`character` at all.

### What was measured

From the parser's graph, read on 2026-09-06 against the 43-value instrument
list: 67 (item, credit) pairs carry a role that is not on the list, across 17
items. 12 of those items are casts of two to nine. 3 are one-credit items, and
theirs is the role that reaches `character` — Isolde, Dancer, Filmmaker. The
other 2 carry one such role among several credits, so it reaches nothing. 53 of
the graph's 310 Soloists have no instrument, and 43 of them are cast members
whose credit names a Character instead — the source never recorded their voice
type. The live space is larger by the transcribed Soloists and, after AWK-74's
three fixes, reads 50 of 321. Recount both before trusting either.

### The rule

Three terms, **Credit**, **Credited role** and **Character**, are defined in
`CONTEXT.md`; the definitions live there and are not repeated here. What this
record adds is the decision behind them:

* `soloist.instrument` is the Credited role, of whatever kind. The field's
  label, _Instrument / Voice / Role_, was already the honest name — it holds
  Director (18), Narrator (9) and Soloist (8), and AWK-69 filed Bass-Baritone
  there on the strength of the 82 voice types it counted. `Dancer` and
  `Filmmaker` belong there too; moving them is AWK-86, not this record.
  _(AWK-86 moved them on 2026-09-06; `character` now holds `Isolde` alone.)_
* `Royal Pianist` stays a Character. It says who was played, and the fact that
  the name contains an instrument does not change what kind of fact it is.
* A cast list on the site is the item's Credits — "Nicholle Bittlingmeyer,
  Carmen" — rendered as written. That is a display of the Soloist credit this
  record already grants, not a new surface, and it needs no new type.

### Considered and rejected

**A pair entity** — a `credit` type between Program item and Soloist holding the
Character and voice type per singer — is the correct relational model and was
rejected. It is a new content type in a space that holds 14, 67 entries to seed,
a parser and importer change and one more `fetchAll` in the sweep on top of the
two AWK-68 already needs, and it buys a query nothing runs: Soloist is not a facet (see Surfaces), Character is not one,
and a cast list renders from the strings as they stand.
`scripts/contentful/README.md`'s known-gaps entry says a join type "would fix
it"; this record says the gap is accepted.

> **Amended 2026-09-08.** "The two AWK-68 already needs" priced a cost that
> turned out not to exist: the rule this record set — that a cast list renders
> from the strings as they stand — is what makes both of those `fetchAll` calls
> unnecessary. AWK-68 needs **zero**. The pair entity stays rejected, and more
> cheaply than this paragraph claims. See
> [the amendment](#amendment--the-credit-is-the-render-path-2026-09-08) at the
> foot of this record.

**Instrument as "what the performer is"** — with Character as "who they played"
— reads well and fails on contact: Director, Narrator and Soloist are neither,
so 35 records would need a third home the model does not have.

**Recovering the 43 voice types by hand** is not worth it. The xlsx never held
them, a printed program names the Character sung rather than the voice type, and
no surface reads the value. An empty `instrument` on a cast member is the rule.

### What this does not change

Nothing renders yet — `credits` and `character` are still unread by
`app/lib/archive.ts`, and drawing them is AWK-68's work. `soloist.instrument`'s
controlled list and its hand-mirrored `ENUM` in the parser move together as
before. The parser's one-credit condition on `character` is now the documented
rule rather than a workaround, and it stays.

## Amendment — the Credit is the render path (2026-09-08)

AWK-68, triaged. The amendment above decided *what* a cast list is — the item's
Credits, rendered as written. This one settles what that means for the sweep,
and the answer is smaller than either record assumed: **`programItem.credits` is
the only field the render path reads, and the `programItem.soloists` links are
never resolved.**

### What was measured

From the parser's graph, regenerated 2026-09-06, across its 807 Program items:

| | count |
| --- | --- |
| items with at least one `soloists` link | 258 |
| items with at least one `credits` string | 260 |
| links but **no** credit | **0** |
| credits but no link | 2 |
| link and credit counts disagree | 3 |

`credits` is a strict superset. Nothing a link names is missing from the
strings, so reading the strings alone loses nothing — and the transcribed LIYO
Program items pair the two 1:1 as well, which is the case the graph does not
cover.

### The rule

* The sweep resolves **no** new content type. `credits` is a string array on
  `programItem`; it is passed through to the page as it stands.
* The `soloists` links stay in the space as the relational record — they are
  what makes a Soloist an entity with a Credited role rather than a name in a
  sentence — and are simply not on the render path.
* `programItem.character` is never rendered. It holds `Isolde` alone, on 1 of
  866 items, and on a one-credit item the Credit string already says it.

### Why this is worth a record

It leaves `soloists: Link[]` declared on the sweep's field type, read from the
Delivery API, and resolved by nothing — which reads as an oversight to the next
person who looks, and is the exact shape of the bug AWK-68 was filed as. It is
now a decision.

The polymorphism is the other half of the reason. `soloists` links to both
`soloist` and `ensemble`, whose display names are `fullName` and `name`, so
resolving it means branching on content type at the one place the build's cost
is measured. The strings need no branch: `'Grace Choral Society of Brooklyn'` is
already what that Ensemble should render as.

### Considered and rejected

**An invariant tying each link to a credit that names it** was the one argument
for resolving them — it would catch a Soloist linked but left out of the
billing. Rejected because it cannot be stated cleanly. Three items already
disagree on count, and each for a legitimate reason: `'3 Genii:'` is a group
heading, `'-Ambassador of The Netherlands'` continues the line above it, and
James Busby holds one link against two credits, `Director` and `Baritone`. An
invariant loose enough to admit all three admits nearly anything.

**Rendering `credits` in a table column** — the AWK-60 conductor precedent,
where a column appears if any row needs it and every row then fills it in — was
rejected on cardinality. A conductor is always exactly one name, which is what
makes a column the right container. A Credit is one to fourteen: the *Serenade
to Music* item of 2003-05-21 carries fourteen, and it is a played item, so that
page exists. The credit therefore renders as a stacked list in the flow of the
row it describes, in array order, unsorted — the array is the printed order, and
that order is the only thing making the continuation line legible.

### What this does not change

The Surfaces decision stands: Soloist and Ensemble display and never filter, and
there is no fourth routed surface. `soloist.instrument` is still the Credited
role and still moves in step with its mirrored `ENUM`. And two of the 260 credit
strings name nobody at all — `'unknown'` and
`'with Puppets in Japanese Bunraku style'` — which are not Credits under
`CONTEXT.md`'s definition but stray transcription lines in the field. Fixing
them is data, not rendering, and is
[AWK-88](https://linear.app/awkale/issue/AWK-88/two-programitemcredits-strings-name-nobody-and-are-not-credits)
rather than a display rule here. Neither reaches a page in any case: both sit on
Concerts with `attended` unset, one of them dateless and the other from 1975, so
the page-set rule already excludes them.

## Amendment — help text is declared in the repo (2026-09-12)

AWK-62. The conductor amendment above says `archive-schema.json` cannot set help
text and that setting it is a manual step in the web app. That was true when it
was written and is not true now: the file declares all six texts the space
carries, and `migrate_schema.py` reconciles them against the live editor
interface on every run.

### What was actually wrong

Not the mechanism — Contentful really does keep help text on
`/content_types/{id}/editor_interface`, which the Delivery API does not serve, so
`loadArchive()` cannot see it and no build invariant can assert it. ADR-0002
still forbids a CMA token reaching CI, so that half is unchanged.

What was wrong was concluding that nothing could therefore govern it. The
applier already had the shape this needed — declare the desired state, diff it
against the space, apply the difference — and it was being used for content-type
fields only. Extending it to a second endpoint cost one function.

The gap that argued for doing it: `programItem.conductor`'s text is the only
place the inheritance rule is legible to the person entering data, and it lived
in exactly one mutable place with nothing watching it. Deleting it in the web app
failed no test and broke no build.

### The shape

* Six texts — `work.slug`, `composer.slug`, `programItem.conductor`,
  `programItem.composer`, `programItem.credits`, `season.orchestras` — declared
  as a `helpText` map at the type-group level, a sibling of `addFields`.
* **Not a key inside a field object**, which is the shape that suggests itself
  and does not work: three of the six fields are not in `addFields` at all,
  a field object is sent to the Management API verbatim, and the applier's drift
  check would report a permanent difference on every field carrying one.
* `archive-schema.test.ts` asserts the file — the six keys and no others, and
  that the conductor text states what empty means. `--dry-run` asserts the
  space. Neither implies the other, which is the same split `pinnedFields` uses.

### The property this gives up

`migrate_schema.py` is additive: a field already present is left exactly as it
is, so a hand-edit in the web app survives a run. **Help text is now the one
exception** — a live text that differs from the declaration is overwritten. That
is the point of making the file the source of truth, and it is recorded in the
script's own docstring rather than only here.

It is safe to give up because help text is documentation of a rule decided in
this repo, not data. It is not safe to give up silently, so the run prints the
live text and the declared text before replacing one with the other: Contentful
records `updatedBy` as the token owner whether a person or a script wrote it, so
after the fact there is no telling the two apart, and that printout is the only
chance anyone gets to see what is about to go.
