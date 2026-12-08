# BSO Archive → Contentful

Parses `Wikipedia BSO Archive.xlsx` (repo root) into a baseline graph and reconciles it
against the Contentful space `3iiyvj5u5c9h`, environment `master`.

**The sheet is not an input.** Contentful is the source of truth for the archive
([ADR-0015](../../docs/adr/0015-contentful-is-the-source-of-truth.md)). Two steps: parse the
spreadsheet into a normalized entity graph, then *report* how the space differs from it.
Nothing writes the graph into the space; the importer's write path was deleted under AWK-58.

Schema is a separate concern with **two** scripts of its own — see below. One
appends fields to existing archive types, one creates whole types. They are
separate because the properties that make appending safe are not the ones that
make creating safe. There are **three** declarations across those two appliers.

| Declaration | Applier | Ticket | Does |
| --- | --- | --- | --- |
| `archive-schema.json` | `migrate_schema.py` | AWK-30 | Appends 12 optional fields to 6 archive types; pins 1 pre-existing field (AWK-73) |
| `portfolio-schema.json` | `migrate_portfolio.py` | AWK-31 | Creates `imageGroup` and `project` |
| `recording-schema.json` | `migrate_portfolio.py --schema` | AWK-32 | Creates `recording` |

Both take `--dry-run`, both reject unrecognized arguments, and both re-activate a
type stranded by a half-finished run.

## Schema migration

`archive-schema.json` is the desired archive schema — every field ADRs 0005–0008
decided that `master` does not have. `migrate_schema.py` applies it.

```bash
# report what is missing -- writes nothing, and this is the safe default
python3 scripts/contentful/migrate_schema.py --dry-run

# add the 12 fields and re-activate the 6 content types
python3 scripts/contentful/migrate_schema.py
```

Twelve fields across six types: `concert.attended` / `satOut`, `composer.slug` /
`period`, `conductor.slug`, `programItem.conductor` (AWK-60), `season.orchestras`
(AWK-59), and `work.period` / `forms` / `arranger` / `arrangementType` /
`arrangementOf`. AWK-30 shipped the first ten; the count in this file lagged
until AWK-81.

**Schema only — it writes no entry data**, so it is safe to run before the
re-import and before any seeding pass. It is also **additive**: a field already
present by id is left exactly as it is, so a re-run resumes, and a hand-edit made
in the Contentful web app is reported as drift rather than silently overwritten.

**Applying is the default; `--dry-run` is opt-in.** Unrecognized arguments are
rejected rather than ignored, so a `--dryrun` typo fails instead of quietly
writing to the space.

**A drifted field exits non-zero.** Drift is never repaired automatically —
reshaping a field is the class of change Contentful refuses anyway, and doing it
silently would undo a deliberate hand-edit. Reconcile it in the web app, or
update `archive-schema.json` to match.

**One difference is not drift, and it is declared rather than inferred.** A field
whose *only* difference from the spec is the key a gate under `gated` sets —
`composer.slug.required`, once `--require-composer-slug` has run — is reported
as `~ slug required, as --require-composer-slug sets; the spec adds it optional` and
exits 0 (AWK-81). The spec keeps declaring every added field optional, because
that is what makes a default run safe on a populated type, and the gate is what
requires it; the two halves of the file disagree on purpose, and the applier is
where they reconcile. The exemption is derived from `gated`, so it cannot cover
a field no gate names; it is scoped to `setRequired`, so a loosening gate aimed
at an added field would still read as drift (and `archive-schema.test.ts`
asserts none is); and it checks the live value is exactly what the gate sets, so
anything else on the field still exits non-zero. Before AWK-81 that line read
`! slug present but its shape differs from the spec` on every run since AWK-59,
which is the state that trains an operator to ignore the mechanism.

**One field is pinned, not added (AWK-73).** `pinnedFields` declares
`soloist.instrument` — a field that pre-dates this pipeline, whose 45-value `in`
list `parse_archive.py`'s `ENUM` mirrors. Every default and `--dry-run` run
compares the live field with the declaration and **never writes it**; a
difference is drift, exits non-zero, and when the `in` list is what differs the
run spells out which values are on which side, or that only the order moved. It
is the by-hand half of a two-half guarantee: `instrument-enum.test.ts` asserts
the parser against the declaration in `bun run test`, and this asserts the
declaration against the space. Neither implies the other — no test reaches the
space, and a clean dry run says nothing about the parser.

```
soloist  (pinned: compared, never written)
  = instrument       matches the spec (Array<Symbol> in[45])
```

### Adding a field is two calls, and it can strand

`PUT /content_types/{id}` writes a **draft**; `PUT /content_types/{id}/published`
is what makes the field visible to the Delivery API. If the first lands and the
second does not — exhausted retries, a dropped connection, Ctrl-C — the fields
exist but nothing reading the CDA can see them, *and they read back as present*.

The script detects that (`version > publishedVersion + 1`) and re-activates the
type. Without it, every re-run would report `0 change(s) applied` over a
permanently half-applied migration, which is the worst available failure: silent,
and indistinguishable from success.

**Every field it adds is optional.** That is what makes adding one to a type
holding published entries safe — no existing entry becomes invalid. `attended`
in particular *must* stay optional, because unset is one of its three meaningful
states (ADR-0006): the 119 pre-tenure concerts rely on it.

### Two things it deliberately does not do on a default run

**It did not delete `work.genre`, and still would not.** [ADR-0007](../../docs/adr/0007-period-and-form-taxonomy.md)
retired the field, but only after the `genre` → `forms` data migration, and
deleting it any earlier would have dropped assignments with nothing left to
migrate from. That was behind `--delete-work-genre` (AWK-66), documented below —
the one gate here the script **checks** rather than confirms. It ran on
2026-09-01; the flag is now a no-op and the section is kept as the record of how
a field gets deleted here.

**It does not remove `unique: true` from `work.slug` on a default run.** That is
behind its own flag:

```bash
python3 scripts/contentful/migrate_schema.py --drop-work-slug-unique
```

It asks for confirmation, and refuses to run unattended without `--yes`. **That
prompt is not a check** — the script cannot see whether AWK-39's assertion is in
the build. `blockedBy` in `archive-schema.json` is a note to a human, so running
the flag to find out whether the gate is satisfied would simply remove the
constraint.

[ADR-0008](../../docs/adr/0008-archive-slug-source.md) removes the constraint
because the invariant the URL scheme needs is `(composer, slug)` — composer-scoped,
which Contentful cannot express — and the space-wide constraint is what forced the
importer to hash in the first place. But the same ADR is explicit that the build
assertion must be written **first**: *"Otherwise there is a window in which nothing
protects the invariant at all."* That assertion is AWK-39, which AWK-30 blocks, so
a default run cannot satisfy the ordering and does not try.

**Run the flag only once AWK-39's `(composer, slug)` assertion is in the build and
passing.** Until then `unique: true` is the only thing standing between the space
and 20 work slugs colliding across 9 title families.

### Deleting `work.genre` — AWK-66

**Ran 2026-09-01, and `work.genre` no longer exists.** The `work` type holds 11
fields. The migration ran first — 3 entries from the in-scope pass, then 203 from
`--all-works` — and the gate read 0 before the delete. `bun run build` answered
**642 paths** before and after, so the page count did not move, which is what
ADR-0007 predicted: Period and Form are filters and neither is routed.

A re-run reports `= work.genre does not exist; nothing to do`.

```bash
python3 scripts/contentful/migrate_schema.py --dry-run --delete-work-genre
python3 scripts/contentful/migrate_schema.py --delete-work-genre
```

ADR-0007's last step, and the only gated step whose precondition this script can
verify. The other four name a test or a backfill it cannot see, so their prompt
is the operator's word; this one is a live count.

**The gate is: no Work may hold a `genre` without holding a PUBLISHED `forms`.**
The script reads every Work over the CMA and refuses above zero, because a field
is the only record of its own data and a deleted one cannot be re-derived —
ADR-0007 says so in as many words. It was not zero by default: AWK-37's seed is
scoped to the played Works, so measured live on 2026-09-01, 203 of the 430 Works
carrying a `genre` were out of scope and held no `forms` at all. Closing that gap
was `seed_period_and_forms.py --all-works`, retired under AWK-80 once the field
was gone — see below.

Three things make that check trustworthy rather than decorative, and each closes
a way it could have passed on nothing:

* **The CMA returns the DRAFT.** A Work whose `forms` sits in an unpublished
  draft is *not* migrated — delete the field and the published version carries
  neither. That is the exact state the seed leaves when a publish is refused, so
  those rows are counted separately and also refuse. They need publishing, not
  rewriting; the seed republishes them on its next run.
* **Every field value is keyed by locale**, so a `CONTENTFUL_LOCALE` the space
  does not use makes every field read as absent — the count reads 0 and the
  script deletes the field it exists to protect. It now asserts `LOCALE` against
  `/locales` first.
* **A valid but unused locale defeats that assertion**, and `master` has one:
  it carries `en-US` *and* `fr-FR`, so `CONTENTFUL_LOCALE=fr-FR` names a real
  locale and still reads every field as empty. So the script also refuses when
  **no** Work appears to hold a `genre` at all — 430 do, and a zero read is a
  failed look rather than a migrated space.

**Deleting a field is two phases and it can strand between them.** Contentful
requires `omitted: true` activated first — which hides the field from the
Delivery API while leaving the data in place — and only then accepts
`deleted: true`. That is four calls. The trap is worse than the one adding a
field has: an omitted field reads back as **present** from the management API,
because the CMA returns the draft, so a re-run after a failed activate would skip
phase 1 and send `deleted` against an omission the CDA has never seen. The script
detects each phase and finishes it.

A **missing** field is success here, not an error, which is where this differs
from every other gated step: they exit when their field is absent because for
them absence means the wrong space or a typo. A second run reports nothing to do.

**Not in scope: the `genre` content type and its 17 entries.** ADR-0007 observes
the type has no remaining reader once this runs, but does not say to delete it,
and the 25-value vocabulary lives in `archive-schema.json` now. Deleting a type
and 17 entries is a bigger one-way door and buys nothing but tidiness.

~~**`import_to_contentful.py` (retired into `reconcile_archive.py`, AWK-58) still writes `work.genre`**, and `parse_archive.py`
still derives one per Work. Once the field is gone a re-import PUTs an unknown
field and fails.~~ **Repaired under AWK-78 on 2026-09-06.** Neither script knows
the field now: the parser derives no genre, so a regenerated `bso-graph.json`
carries no `genre` type and no `genre` key on any Work, and the importer neither
fetches the `genre` type nor maps the link. The graph held the one real choice —
it could have kept saying what the spreadsheet implied and let only the importer
change — and it does not, because a parser output describing a deleted field is
a second thing to drift and `work.forms` already carries the answer.
`bso-graph.test.ts` pins both absences.

A `--dry-run` against the live space the same day planned `work create=1
unchanged=624` with no `genre` anywhere in its output. The same run before the
fix would have queued `update:genre` on every Work the parser derived one for,
because the merge fills any field the live entry lacks and, after AWK-66, every
Work lacked this one. **That dry run also planned `composer create=26`, `hall
create=1` and `work create=1`** — entries the sheet has and the space does not.
Read the `create=` rows before trusting a re-import; the 422 was not the only
thing standing between the sheet and the space.

### What guards the file

`archive-schema.test.ts` runs in `bun run test` and pins the vocabularies — the
nine IMSLP periods, the 25 form values, the four arrangement verbs — plus the
shapes that carry a decision, such as every added field being optional.

It asserts the *file*, not the space: nothing here proves the migration ran,
because that needs a CMA token and ADR-0002 forbids one reaching CI. It also
cannot catch a wrong decision, only drift away from a recorded one.

## Portfolio content types

`portfolio-schema.json` declares ADR-0003's two types and `migrate_portfolio.py`
creates them. **Applied 2026-08-14** — the space now holds 13 content types.

```bash
# report what is missing -- writes nothing, and this is the safe default
python3 scripts/contentful/migrate_portfolio.py --dry-run

# create the two types and activate them
python3 scripts/contentful/migrate_portfolio.py
```

`imageGroup` (4 fields) and `project` (**14** fields — see below). Schema only:
it writes no entry data, so both types are created empty and stay that way until
AWK-43 authors the five entries.

### Why this is a second script rather than a flag on the first

`migrate_schema.py` appends **optional** fields to four types holding 1,155
entries between them (`concert` 249, `composer` 244, `conductor` 37, `work` 625,
counted 2026-08-14), and *every field being optional* is the property that makes
it safe. Note that the 1,228 quoted in `facts.md` and ADR-0007 is a different
five-type set — it includes `hall` and `soloist` and excludes `concert` — so it is
not the figure that describes this risk.
This schema is mostly **required** fields, which is safe only because the types
have no entries. Those are different guarantees, and one script whose safety
depends on which branch it took is a script whose safety nobody can state.

### Three things the ticket gets wrong or leaves open

**`project` has 14 fields, not 13.** AWK-31's summary says 13; ADR-0003's schema
table has fourteen rows, and the ticket itself says to copy the tables from the
record rather than re-deriving them. The record won. The field set is asserted in
`portfolio-schema.test.ts`, so the count cannot drift silently.

**`technologies`' allowed list was never specified.** ADR-0003 writes
`in: […], explicit allowed list` and enumerates nothing, and neither does the
ticket. The eleven live values were derived under AWK-31 from `package.json` and
`docs/agents/facts.md`. They cover awkale.me and the Waterfall Design System and
**do not cover Agent A or the 2019 Cision tooling** — AWK-43 will likely need to
extend the list and republish the type. `vocabularyNotes.technologies` in the JSON
records the derivation and the gap.

**`body` permits `entry-hyperlink` to any entry type.** ADR-0003 restricts
embedded *blocks* to `imageGroup` and assets, and a hyperlink is not a block, so
nothing stops a case study hyperlinking a `work` or a `concert`. Left open
deliberately — cross-linking to an archive page is plausibly wanted — but AWK-39's
RichText renderer has to resolve such a link or emit a dead href.

### Creation order is load-bearing

`imageGroup` is declared first because `project.body` restricts its embedded
blocks to `imageGroup` *by id*, and Contentful rejects a `linkContentType` naming
a type that does not exist. Creating `project` first fails the migration on its
first write. The applier walks the file in order and never sorts;
`portfolio-schema.test.ts` pins the order so a later tidy-up cannot alphabetize it.

### It refuses to add a required field to a populated type

Only reachable on a re-run against a type that already exists. Adding a required
field to a type holding entries invalidates **every one of them at once** — they
all fail validation on a field none of them has a value for. So before appending
any required field the applier counts the type's entries and refuses if there are
any, exiting non-zero. Populate the field by hand first, or add it as optional.

On the greenfield path this branch never runs, which is exactly why it is worth
having: the dangerous case is the second run, months later, against a type that
by then holds the five project entries.

### Two invariants are deliberately absent

Both are handed to AWK-39's build assertions, and both are recorded under
`deferredInvariants` in the JSON with the reasoning:

* **`sideBySide` means two images**, but a Contentful array's `size` cannot depend
  on another field's value — a `max: 2` would cap `grid` and `fullWidth` too, and
  the wizard item alone needs five. So `images` carries no size validation, and
  the consequence is permanent: **the component must tolerate N forever.** An
  assertion catches bad data at build time; it does not stop a three-asset
  `sideBySide` group existing in the space.
* **`featuredRank` requires a non-empty `body`**, or the home page gets a card
  that does not click. Both fields must stay independently optional — three of the
  five entries that ship are index-only.

`portfolio-schema.test.ts` asserts these are *absent*. An absence is invisible on
inspection, so without the test the next reader adds a `max: 2` in good faith and
breaks an invariant that lives somewhere else entirely.

**A third gap, found while implementing and not in any record:** ADR-0003 chose a
single nullable `featuredRank` over a boolean-plus-order pair *"so the
contradictory state does not exist"* — but nothing stops two projects both being
rank 1, which reintroduces the same non-deterministic home-page order the record
rejected a bare boolean for. `unique: true` was considered and **not** applied,
because swapping ranks 1 and 2 transiently needs a duplicate and Contentful would
block the publish — a real cost on a 2–3 item hand-edited list. Assert
distinctness in the build instead.

### What guards the file

`portfolio-schema.test.ts` runs in `bun run test` and pins the field sets, the
three vocabularies, the required set, the RichText restrictions, the creation
order, and the deliberate absences above. Same limits as the archive guard: it
asserts the file, not the space, and it cannot catch a wrong decision.

## The `recording` content type

`recording-schema.json` declares [ADR-0012](../../docs/adr/0012-performance-recordings.md)'s
one type. **Applied 2026-08-14** — the space now holds 14 content types.

```bash
# report -- writes nothing, and this is the safe default
python3 scripts/contentful/migrate_portfolio.py \
    --schema scripts/contentful/recording-schema.json --dry-run

# create the type and activate it
python3 scripts/contentful/migrate_portfolio.py \
    --schema scripts/contentful/recording-schema.json
```

Five fields, of which **four are required**: `url` (required, unique) · `label`
(required) · `kind` (required, `video` or `audio`) · `concert` (required) ·
`programItem` (**the only optional one** — empty means the recording covers the
whole concert rather than one item).

### Why it reuses `migrate_portfolio.py` instead of a third script

The safety property that matters here is the one that makes **creation** safe —
a GET proves the type absent, the creating PUT carries no version header so a
concurrent create 409s rather than clobbering, and required fields are refused on
a type that already holds entries. That is exactly `migrate_portfolio.py`, and
copying ~300 lines to change one filename would mean the next fix to that logic
has to land in two places.

So it grew a `--schema PATH`, defaulting to `portfolio-schema.json` — AWK-31's
invocation is unchanged, and the file kept its name so AWK-31's records still
name a script that exists. **The name is narrower than the script.** It applies
any schema shaped like `portfolio-schema.json`: a `createTypes` array of whole
types. It is still the wrong tool for appending to a populated type; that is
`migrate_schema.py`.

A mistyped `--schema` path exits rather than falling back to the default, because
the failure mode of falling back is applying the *portfolio* schema while an
operator reads a report about recordings.

### It is the fourteenth type, not the twelfth

ADR-0012 says "the twelfth content type in the space" and AWK-31 says `project`
and `imageGroup` are "the twelfth and thirteenth". Both were written against an
11-type space; AWK-31 landed first, so the space went 11 → 13 → 14. ADR-0012 was
corrected under AWK-32. Ordinals are the fragile way to say this, which is why
`portfolio-schema.json` flagged the collision when it landed.

### One validation is not in the record

`url` carries Contentful's URL regexp alongside `unique: true`; ADR-0012
specifies `Symbol, unique` and is silent on format. Added because the field's only
consumer is an `<a href>`, so a non-URL value fails in a built page rather than at
authoring time — and `project.liveUrl`/`repoUrl` already carry that exact pattern.
It is a format check, not an editorial policy, which is the line
`portfolio-schema.json` drew when it declined to trim RichText marks. Recorded
under `beyondTheRecord` in the JSON and pinned by the test, so it can be reversed
deliberately.

### The sixth invariant Contentful cannot hold

`recording.programItem` must belong to `recording.concert.program`. Both links
can be individually valid while the pair is nonsense — and that is not
hypothetical: it is precisely the Mexico-tour error ADR-0012's longest section
exists to prevent, where the works *are* on `cnc-20200223`'s program but the
performance was the tour, not the Brooklyn Museum night.

Deferred to AWK-39. The harness is `scripts/assert-pages.test.ts` (built under
AWK-17), but the check cannot run until entries are readable through the Delivery
API. Note "joins the CI assertion" is aspirational in ADR-0012's sense: there is
no CI in this repo, so it runs in `bun run test` and nothing runs it
automatically.

### Two absences are load-bearing

* **No `date` field.** It derives from `concert`. The trap is specific: the RSS
  feed hands you a `<published>` per video and it is the wrong date every time —
  3.5 months out on the Tchaikovsky, ~6 months on the Nimrod from the same
  concert.
* **No uniqueness on the (`concert`, `programItem`) pair.** One Program Item
  legitimately holds several recordings — the Tchaikovsky Violin Concerto is
  published twice, first movement and complete, both `pi-20221218-3`.

### Seeding is by hand, and the curation is written down

ADR-0012's "seeding cannot be scripted" is a conclusion with three independent
proofs, not a warning. The per-video pass lives in
[`docs/archive/recording-curation.md`](../../docs/archive/recording-curation.md):
of the fifteen uploads the feed returns, **three are seedable** (two Program
Items, one Concert), three are blocked on a Mexico tour date no source here
records, four are not performances, and five are absent from the archive.

The type is created **empty**. Nothing in this repo authors a `recording` entry.

## Participation seeding

`seed_participation.py` writes `concert.attended` and `concert.satOut` from
[`docs/archive/participation-checklist.md`](../../docs/archive/participation-checklist.md).
AWK-36. ADR-0006 made every route participation-driven, so this one pass is what
generates the site's page set — **121 concerts, 322 works, 147 composers = 590
routed pages**.

```bash
# regenerate the plan -- offline, no token, no space access
python3 scripts/contentful/seed_participation.py --plan

# report what would change -- writes nothing, and this is the safe default
python3 scripts/contentful/seed_participation.py

# write, then publish
python3 scripts/contentful/seed_participation.py --apply --publish
```

Ran on 2026-08-15: 127 concerts written and published, 121 `true` against 6
`false`, 4 carrying a `satOut` link.

### Dry run is the default here, unlike every other script

`archive_orphans.py` writes unless told otherwise.
This one reports unless told to `--apply`, because participation is **destructive
to the sitemap**: a stray `attended: false` does not annotate a page, it deletes
one, and after the apex cutover it 404s a live URL.

### The date is the identity, and the derived id is not

The plan keys on **date** and carries `graphId` only to join `bso-graph.json`.
Addressing the CMA by the derived id 404s on four of the 127: the importer matches
concerts on date and reuses whatever entry it finds, so 33 hand-curated concerts
live under Contentful auto-ids — 2001-05-24 is `1LPJsOTpuDin0YfbRM2RPW` — and
`cnc-20081213-2` still carries the suffix left by the row 912/913 duplicate header.

### satOut is resolved, never constructed

Program item ids are positional and derive from the **concert** id, so a run's
second night carries the first night's ids. Building `pi-{own date}-{index}` is
wrong for 20 items across 14 concerts. Every link is read out of that concert's own
`program` array instead, and the run refuses outright if the live `program`
disagrees with the graph's — a stale graph aims `satOut` at a renumbered item, and
Contentful cannot validate `satOut ⊆ program` itself.

### Three states, and the third is not a default

`true` played, `false` was-around-and-missed, **unset** arrived via the BSO seed
and was never Alex's history. The 119 pre-tenure concerts are absent from
`participation.json` entirely, so they cannot be written even by accident. After
the run the space holds 121 / 6 / 122 — and 122 is those 119 plus the 3 undated
concerts.

### What guards the file

`participation.test.ts` re-derives the whole plan from the checklist and the graph
independently, rather than reading the generator's output, and asserts the page
counts ADR-0006 predicts. It asserts the FILE, not the space; proving the space
matches is AWK-39's build assertion.

## The arranger merge

`merge_composers.py` executes [ADR-0005](../../docs/adr/0005-composer-identity-and-arrangements.md),
and `merge-composers.json` holds the decisions it executes. **Applied 2026-08-19**
under AWK-23; the space went from 242 composer records to 241.

```bash
# report what would change -- writes nothing, and this is the safe default
python3 scripts/contentful/merge_composers.py

# create 24 records, relink 25 works, delete 25 -- and publish all of it
python3 scripts/contentful/merge_composers.py --apply
```

The archive stored the arranger inside `composer.firstName`, so one person existed
as several records: `Modest Mussorgsky`, `Modest (orch. by Ravel) Mussorgsky`,
`Modest (arr. by Peters) Mussorgsky` and `Modest (orch. by Rimsky-Korsakov)
Mussorgsky` are four records for one man. This collapses them and moves the
arranger onto `work.arranger`, a link.

Five passes: create the five canonical composers that exist only in arranged form,
create the nineteen arrangers who are not in the space yet, relink the 25 works
(setting `arranger`, `arrangementType`, and `arrangementOf` on the two pairs),
re-read the space to confirm nothing still points at the 25, then delete them.

### `--apply` publishes, unlike every sibling script

There is no drafts-only mode here and that is deliberate. `backfill_slugs.py` can
leave drafts because the worst case is stale URLs; this script **deletes 25
published records**, so a relink left unpublished while the delete still lands
leaves the Delivery API serving 25 works whose composer link points at an entry
that no longer exists. Staging that as drafts has no use worth the failure mode.

### Delete is forced, and so is the order

`composer.sortName` is `unique: true` and is the only unique field the type has.
That is not incidental — **it is the mechanism that let the duplicates exist**, and
it also means there is no "strip the text but keep both records" option: cleaning a
duplicate's `sortName` while its canonical twin holds the clean value is rejected.
Archiving does not help either, because an archived entry still consumes the unique
value. So works are relinked **before** the old records are deleted, and the script
re-reads inbound links from the space between the two rather than trusting its own
plan.

### Canonical targets resolve by cleaned `sortName`, never by id shape

All eight hand-curated composers carry auto-generated ids — `cmp-mahler-gustav`
**404s**, and the live record is `2xlZPpzsieUWQMguPlmRip`. Three of the merges pair
an auto-id target with a derived-id source, so matching `cmp-<x>` against
`cmp-<x>-arr-by-*` misses **exactly the three records holding curated dates**.

### Scope is tenure, not attendance

In scope means `concert.attended` is **non-null**. Unset is the pre-tenure seed
rows; `false` is one of the 6 concerts Alex missed, which are still his history and
whose works are still in scope. Reading scope as `attended == true` finds **17 of
the 25** contaminated records and silently leaves 8 behind. The counts in
`merge-composers.json` are abort thresholds that catch exactly that, and `--force`
downgrades them to warnings.

Those thresholds have **two** valid readings for the contamination counts —
25/37 before and 0/12 after — because a migration that aborts on its own past work
trains an operator to reach for `--force`, which disables the guard that matters.

### It leaves 12 records contaminated on purpose

37 records are contaminated archive-wide and 25 are in scope. The other 12 are
pre-tenure, and four of them are a **different pattern entirely**: a bare `(arr.)`
naming no arranger, where the arranger *is* the filed composer of traditional
material and there is nothing to merge toward. One is not even a person — `English
Carol`. A sweep over every `arr. by` match is wrong.

**It is 11 now, not 12.** One of the pre-tenure records,
`cmp-bach-johann-sebastian-arr-by-stokowski`, came into scope on 2026-09-01 when
a sixth LIYO concert reached its one work, and AWK-79 merged it into
`cmp-bach-johann-sebastian` **by hand in the web app** rather than by re-running
this script. Two reasons. The scope guard had already drifted — concerts
transcribed and entered by hand since AWK-23 moved the structural counts to
138/443/394 — so a run would have needed `--force` to delete one record. And the work already carried the credit correctly
as `Orchestration`; the script derives the verb from the name, and `arr.` would
have overwritten it to `Arrangement`. The work keeps its `-stokowski` slug, which
is what makes it unique beside Bach's other works. The merge is recorded under
`afterAwk23` in `merge-composers.json`; the guard is not re-baselined, because
the migration is complete and nothing in scope is contaminated.

### What guards the file

`merge-composers.test.ts` pins the four verbs, cross-checks them against the `in`
validation `archive-schema.json` puts on the field, pins the two arrangement pairs
and the scope thresholds, and records the three counts this migration corrected in
ADR-0005. It asserts the FILE, not the space.

## Seasons carry their institution — AWK-59

`season.number` never identified a Season on its own, and once a second
institution exists it plainly does not: the space holds two entries numbered 29,
one Brooklyn and one Long Island Youth Orchestra. `backfill_seasons.py` gives
every Season an `orchestras` list and a label of the form
`BSO Season 30, 2002-2003`.

Three things about it are worth knowing before running it.

**The year is read from concert dates, never computed from the number.**
`1972 + number` is right through Season 47 (2019-2020) and wrong after it —
Season 48 is **2021-2022**, because the cancelled COVID season consumed no
number. An offset that holds for 47 consecutive seasons and breaks on the last
five survives every spot-check anyone would think to run.

**`orchestras` is an array because one Season straddles a renaming.** Season 5
opens at the Music Society and closes at the Heights Orchestra. Season 28 looks
like a second case against the live space and is not — its 2001-05-24 concert is
mislinked there to BSO, against the spreadsheet, against the entry's own title,
and against `participation-checklist.md`. That is recorded under
`knownLiveErrors` in `season-orchestras.json`, and deriving from the graph rather
than from the space is what keeps the migration from ratifying it.

**Dry run is the default.** It rewrites `label`, which is the season type's
displayField, on 52 published entries. It also preserves publication state rather
than picking one: published entries are republished, and the LIYO draft Alex made
by hand stays a draft.

```bash
python3 scripts/contentful/migrate_schema.py      # adds season.orchestras first
python3 scripts/contentful/backfill_seasons.py    # report, writes nothing
python3 scripts/contentful/backfill_seasons.py --apply
```

`season-orchestras.test.ts` asserts the FILE and re-derives from the graph in
TypeScript what the applier derives in Python — deliberate double-entry, so a
bug in either shows up as a disagreement rather than a confident migration.

## Period, form and diacritics — AWK-37

ADR-0007 retires `genre` for two axes: `period`, held on the composer and
overridable on the work, and `forms`, a tag set on the work. Both are filters and
neither is routed, so **the published page count is unchanged**. Two scripts and
two artifacts, because the derived half and the decided half have different
review costs:

| File | Is | Regenerate? |
| --- | --- | --- |
| `imslp_harvest.py` | The only thing here that talks to IMSLP | — |
| `imslp-harvest.json` | Derived: matched pages, eras, styles, harvested forms | Yes, freely |
| `period-and-forms.json` | Decided: aliases, hand periods, form curation, guards | **Never** |
| `seed_period_and_forms.py` | Applies the second layered over the first | — |

```bash
python3 scripts/contentful/imslp_harvest.py            # cached under .imslp-cache/
python3 scripts/contentful/seed_period_and_forms.py    # report, writes nothing
python3 scripts/contentful/seed_period_and_forms.py --apply
```

The harvest ends by comparing itself with the `imslp-harvest.json` at `HEAD`
(AWK-84). It names every Work or Composer that lost a form, style or era, says
whether the row kept its IMSLP page or stopped matching one, and counts the rows
that gained. It informs and never aborts, so read it before committing. A row
that left scope altogether is not compared.

Seven things are worth knowing before running it.

**Only an exact folded name match is accepted automatically.** Every looser rule
was tried and produced confident nonsense — surname-only gives `Gustavson, Mark`
→ `Gustavson, Eva` and `Marquez, Arturo` → `Márquez, Antonio`; surname-plus-initial
gets Prokofiev and Rimsky-Korsakov right and `Thompson, Randall` → `Thompson, Ray`
wrong. A rule right four times in five is worse than none, because nothing
downstream can tell which five. The 40 names a fold cannot settle are decided in
`composerAliases`, where **a null means checked-and-absent**, not unchecked.

**Diacritics come from the pair, not from a probe.** IMSLP holds both spellings
as separate pages — `Bartok, Bela` *and* `Bartók, Béla` — so an identical folded
key means the same person by construction and the accented page is the canonical
spelling. Probing the folded title instead does **not** work: `Dvorak, Antonin`
404s, `Bartok, Bela` resolves to a page carrying no era, and `Faure, Gabriel`
resolves and returns `Romantic`, which looks exactly like success. 13 composers
gain an accent; slugs fold to ASCII and are untouched.

**IMSLP runs a MediaWiki old enough to answer `query-continue`.** A pagination
loop written against current MediaWiki docs stops at the first page and reports a
complete result — it silently capped Bach at 500 of 1,431 work pages. A short
list looks exactly like a small composer.

**The form harvest yields seven works, and that is not a bug to fix.** Of the 124
played works carrying no genre, 25 match an IMSLP page and 7 carry a whitelisted
category. (Those counts moved with AWK-66's re-baseline, from 114 and 24 — they
are live-derived and will move again. Read them off the pass, not off this line.) The cause is structural: the archive names excerpts (`Act II, Carmen`)
where IMSLP names works, and Barber, Bernstein, Britten, Khachaturian, Glass,
Tippett, Rota, Piazzolla and John Williams have **no IMSLP work pages at all**,
being in copyright. The remaining 114 are seeded as **blank rows in `workForms`**
since AWK-65 — `{ "title": …, "forms": [] }`, so curating one is filling an array
rather than authoring an object. `docs/archive/form-curation.md` still lists them
as a readable index but is not where the work happens, and nothing reads it.
ADR-0007 permits `forms` to stay incomplete; a work looked at and deliberately
left empty takes `"settled": true`, which is what tells it apart from a blank
nobody has reached.

**`work.genre` no longer exists, and the pass computes forms from three sources,
not four.** ADR-0007 sequenced this as three separately-owned steps: AWK-30 added
`forms`, this pass migrated the data, and `migrate_schema.py --delete-work-genre`
deleted the field on 2026-09-01 (AWK-66). The `genreForms` term of the union has
been empty ever since, and **that broke the "keep" half of every curated row**:
a row written as "keeps Suite, gains Ballet" had only ever declared Ballet, and
19 in-scope works reported a permanent CONFLICT from the day the field went.
AWK-80 (2026-09-06) made the rows name the whole set — 14 ballet suites gain
`Suite`, five works gain the one form `genre` used to supply — and settled the
row it was opened for: **Tzigane is `[Rhapsody]`**, Ravel's *rapsodie de
concert*, with the hand-set `Concerto` withdrawn in the web app first because the
applier only ever adds. The same measurement found **337 Works (172 in scope)**
holding forms nothing in the repo derives any more; they never conflict, because
an empty computed set skips the check, and whether they belong in `workForms` is
an open decision on that ticket.

**`--all-works` is retired (AWK-80).** After the delete it planned `358 played
plus 0 holding a genre` — the default mode with period suppressed — and aborted
on its own guard, 0 against 203. The three guards it owned went with it. What
follows is the record of what it did.

**`--all-works` widened the WORK set and nothing else (AWK-66).** It ran the
`genre` → `forms` mapping over the played Works *plus* every Work holding a
`genre` — 554 of 659 on 2026-09-01, not all 659 — and it is what makes the delete safe: for
the 203 out-of-scope rows the retired field was the only record of their form.
Composers keep their own scope, so **period and diacritics keep theirs**: an
out-of-scope Work receives `forms` and never a `period`, because period is what
the site renders and forms is what deletion would destroy.

**It does not widen the PUBLISH set either**, and that took a fix. `--apply`
republishes a row holding unpublished edits, which is how the pass resumes after
a refused publish — but out in the unplayed archive an unpublished draft is far
likelier to be a person mid-edit, and republishing it would *choose* a
publication state rather than preserve it. So a pending row is republished only
where it already holds exactly what was computed, which is the refused-publish
signature: values present, change set empty.

Three details carry decisions. The mode **suppresses period explicitly** rather
than letting it fall out — out there `inherited` is also null, and the override
rule is *write a harvested style unless it agrees with the inherited period*, so
a style with nothing to agree with reads as a disagreement and the day the
harvest widens this pass would start writing redundant periods. It has **its own
ceiling**, `maxWorkWritesAllWorks`, rather than a raised `maxWorkWrites`, because
a single raised ceiling would stop catching the one thing a ceiling is for. And
the set is **554, not 659**: 7 out-of-scope Works hold no `genre` and would still
receive a form from the derived Excerpt rule matching their titles — the film
music, `Selections from "Star Wars"` and its neighbours. Nothing migrates off
them, so they stay in AWK-65's backlog, which the ticket is explicit does not
block the delete.

The mapping carried **199 of the 203** out-of-scope rows with no judgement at
all. The residue is exactly **4**, all from the `Aria` bucket `genreForms` maps
to nothing, and all four fall outside the Excerpt pattern — `Excerpt from …` and
`from The Magic Flute` have no comma before `from` and no quoted title after, the
same gap `Scenes from I Pagliacci` fell through. Three are excerpts the rule
missed; the fourth, `Tales from the Vienna Woods Waltzes`, is a waltz misfiled as
an aria — a clean specimen of the ~6% ADR-0007 measured as actively wrong. They
are named in `workForms` and flagged `outOfScope`, which is what exempts them
from the test's harvest check and nothing else.

Both modes reported **the gate**: how many Works held a `genre`, how many of
those held no `forms`, and how many would still hold none afterwards. That last
number reaching zero is what unblocked `--delete-work-genre`; the report went
with the field.

Dry run is the default, `--apply` publishes, and **a disagreeing value is never
overwritten** — the contested FIELD is reported as a CONFLICT and skipped while
the rest of the row still writes, which is what makes a hand correction durable
across re-runs. Skipping the whole row instead would quietly drop an unrelated
change beside the contested one, and it would first do so on the first re-run
after a correction — exactly when the conflict check is supposed to help.

**A refused publish does not stop the run.** One entry can fail to publish for a
reason that has nothing to do with this pass, and killing a 234-entry migration
over it leaves the space half-seeded and tells nobody which half. The entry is
reported as written-but-unpublished — the Delivery API keeps serving its previous
value, so the site stays consistent — and the pass **republishes it on the next
run without rewriting it**. That last property is not free: a row already holding
the planned values computes an empty change set, so without an explicit
pending-publish check it would be skipped forever and stay stale silently. This
is not hypothetical; it is how the 11 works blocked by the `work.slug` collision
were recovered on 2026-08-30.

`period-and-forms.test.ts` asserts the FILE against `archive-schema.json`'s
vocabularies and against the harvest, the same double-entry as above. It cannot
check whether Sibelius should read Romantic or Early 20th century; those five
two-era composers are judgement calls, and the test only asserts that whatever
was chosen is one of the two IMSLP actually files.

## The Tilles Center transcription — AWK-64

Three scanned Long Island Youth Orchestra programs — 1992-12-13, 1993-05-02 and
1995-06-11 — written into the space by `transcribe_programs.py` from
`tilles-center-programs.json`. Ran 2026-08-31: 35 entries created, one merged,
all published. The space went from two LIYO Concerts to five.

**The declaration is DECIDED and never regenerated**, in the sense
`period-and-forms.json` is. The sources are image-only scans with no text layer;
nothing derives this file, there is no parser to re-run, and re-reading it means
rendering two pages by eye. A correction to it is the only record of that
correction. (To read the scans, extract the embedded `DCTDecode` streams — each
page *is* a JPEG, and no renderer is installed here.)

Four things about it are worth knowing before running it.

**Eleven of the seventeen program lines were already in the space, and the
ticket said to create all seventeen.** Works are shared across Concerts — 649 of
them serve 253 Concerts — so a Work is looked up before it is created, and only
six were new. This is not an optimisation. Creating all seventeen would have
written a second `"Theme and Variations", from Suite No. 3 in G Major` under
Tchaikovsky, colliding with the one AWK-59 made for the 1993-07-26 program and
failing `work-slug-unique-per-composer` at build time — the guard that replaced
`work.slug`'s `unique` when AWK-37 dropped it. The eleven reused ids live under
`reuse.works`, each with a `why` recording how the printed line was identified.

**The program's wording lives on `programItem.label`, not on the Work.** ADR-0006
makes a Work the composition as performed and the ticket said to keep the printed
wording, but a reused Work already carries a title written for a different
concert. Both hold at once because `app/lib/archive.ts` resolves an item as
`label ?? work.title`. So 1992-12-13 item 1 reads **Carneval Overture** while the
Work it links stays **Carnival Overture**; the scan says one, the archive has said
the other since the import, and neither is corrected to match.

**The pre-flight is the interesting half of the script.** Before any write it
resolves all 31 reused ids and aborts on three conditions — the id resolves to
nothing, to a different content type, or to an entry whose live name no longer
matches the declaration. That last one is the checked redundancy this file
describes for `seed_period_and_forms.py`'s curated work ids, and it earned itself
immediately: `Franck, Cesar` became `Franck, César` when the period seed restored
his diacritic an hour later. It then re-checks all six new slugs against their
composer's live works, which is the half `tilles-center-programs.test.ts` cannot
do offline.

**Period and form are deliberately absent from the new records.** ADR-0007 keeps
every form judgement in `period-and-forms.json` and lets Form stay incomplete, so
the applier writes neither. Period arrives on its own — run `imslp_harvest.py`
then `seed_period_and_forms.py` afterwards. **The harvest needs `--refresh`
here**: it caches the Delivery API read in `.imslp-cache/archive.json`, so a
plain re-run after a transcription reports the *previous* scope and matches none
of the new composers. Partial invalidation does not work either, because
`eras.json`, `members.json` and `work-categories.json` are all keyed off the
resolved composer set.

**`programItem.character` is for a Character, not a Credited role**, and this
transcription got that wrong first time. The field holds the credit left over
once `parse_archive.py`'s instrument enumeration has claimed what it recognises —
`Isolde`, and until AWK-86 `Dancer` and `Filmmaker`, which CONTEXT.md's rule
calls Credited roles and which moved to `soloist.instrument` on 2026-09-06 —
while the Credited role belongs on `soloist.instrument`. All five of AWK-64's
soloist items set it to the instrument, copying AWK-59's `pi-19930726-12`; both
were cleared on 2026-08-31 so the field means one thing. This paragraph then
said three live values elsewhere (`Piccolo`, `Organ`, `Bass-Baritone`) were
still instruments and left alone; AWK-69 cleared those the same day, 2026-08-31,
and AWK-86 the two functions, so `character` holds `Isolde` alone. Corrected
2026-09-06.

`tilles-center-programs.test.ts` asserts the FILE: contiguous orders, ids unique
and following AWK-59's naming, every link resolving to something the declaration
declares, each soloist's `credits` string agreeing with their own record, no item
restating an instrument as a `character`, and no slug in either shape ADR-0008
rejects. Its last pass builds an `ArchiveShape` out
of the declaration and runs the build's own `findViolations` over it, so the
transcription is checked by the same code that would fail the build — and a rule
added to `app/lib/invariants.ts` later starts guarding this file for free.

## Credits that name nobody — AWK-88

| Declaration | Applier | Ticket | Does |
| --- | --- | --- | --- |
| `credit-corrections.json` | `correct_credits.py` | AWK-88 | Clears `credits` on 2 Program items; moves 1 staging note to `note` |

```bash
# report what would change -- writes nothing, and this is the safe default
python3 scripts/contentful/correct_credits.py

# write and republish both entries
python3 scripts/contentful/correct_credits.py --apply
```

`pi-s1-unknown-1` carried `['unknown']` and `pi-19750429-2` carried `['with
Puppets in Japanese Bunraku style']` — a placeholder and a staging note, each
with no soloist linked. The parser filed them as Credits because it appended
every Soloists-column string before asking whether it named anyone; it now drops
a blank and routes a `with …` line to `note`, so a re-import agrees.

**It empties a populated field, which is why it is not `transcribe_programs.py`**
— that applier merges and never clobbers. To make that safe it is pinned: each
entry must hold its declared `expect` values, be published, and carry no draft
edits, or pre-flight aborts before anything is written. An entry already holding
its `set` values reads `already`, so a re-run is a no-op.

`credit-corrections.test.ts` asserts each `set` equals what `bso-graph.json`
holds for the same item, and `bso-graph.test.ts` pins the rule itself: no Program
item carries a Credit with no soloist link.

## Usage

```bash
# 1. parse the spreadsheet -> scripts/contentful/bso-graph.json
python3 -m venv /tmp/bso && /tmp/bso/bin/pip install -q openpyxl
/tmp/bso/bin/python scripts/contentful/parse_archive.py "Wikipedia BSO Archive.xlsx"

# 2. reconcile the graph against the space -- READ-ONLY, cannot write (ADR-0015)
python3 scripts/contentful/reconcile_archive.py
```

Step 1 needs `openpyxl`. Steps 2–5 are stdlib only.

### Step 5 is not optional after a merge

**The importer never deletes**, and program item ids derive from the *concert*
id (`pi-{concert-date}-{index}`). So merging a two-performance run moves its
items into the first date's namespace, creates them there, and abandons the
second date's originals — referenced by nothing, but still counted and still in
the space.

`archive_orphans.py` derives that set as *live programItems minus the ones
`bso-graph.json` accounts for*, refuses to touch anything a concert still links
to, and unpublishes then archives the remainder. It is **archive, not delete**:
reversible from the web app, and out of Delivery API results either way.

Run under AWK-20 on 2026-08-14, which archived **16** — the 13 the ticket
predicted from the `shares` fix, plus 3 more it did not. `cnc-20081213-2` is an
older artifact of the row 912/913 duplicate header: live carried
`pi-20081213-2-1…3` while the post-fix graph derives `pi-20081213-1…3` from a
single concert row. The importer matches concerts **on date**, so it reused the
existing entry and rewrote its program; the three superseded items were verified
field-by-field as identical before being archived.

**A count through the CMA still shows them.** `/entries` returns archived entries
by default, so `programItem` reads 823 against 807 active. Every query in
`archive_orphans.py` carries `sys.archivedAt[exists]=false` for that reason —
without it the script re-reports its own previous run as a fresh set of orphans,
forever. The Delivery API hides them, so the built site sees 807.

### Credentials

A Content Management token (`CFPAT-...`), from Contentful → Settings → API keys
→ Content management tokens. **Not** a Delivery/Preview key — those are
read-only and fail on the first write. Resolved in this order:

1. `CONTENTFUL_CMA_TOKEN` env var
2. `--token-file PATH`
3. `~/.contentful-cma-token`

Never commit the token. `.gitignore` covers the usual filenames, but this repo
is a public GitHub Pages site, so treat a leaked token as compromised and
rotate it.

Space and environment can be overridden with `CONTENTFUL_SPACE_ID` and
`CONTENTFUL_ENVIRONMENT_ID`.

## Reconciliation, not import (AWK-58, ADR-0015)

`reconcile_archive.py` is the former importer with its write path deleted. The space is
the source of truth and the sheet is a frozen baseline: the importer could only ever push
stale data into a space that is ahead of it, so it is gone, along with `import-state.json`.
**The 26 arranger-contaminated Composers it reports are expected divergence, not a to-do.**

* **It cannot write.** GET requests only, no write flag, and an unrecognised flag is refused.
* **Every difference is named, in one bucket.** Known divergence (an arranger in
  `firstName`; the verbs are read from `merge-composers.json`), genuinely absent, and
  matched-but-archived. Entries the space archived are never reported as unchanged.
* **Conflicts are split.** Expected (hashed vs hand-authored slugs, `Brooklyn` vs
  `Brooklyn, NY`) is summarised; signal (the sheet's unaccented `Kodaly`, a name filed under
  its prefix) is printed in full, and anything unrecognised counts as signal.
* **Exit 0 on any divergence.** Nothing watches it. It still needs the CMA token, because
  the CDA cannot see archived entries or drafts.
* **`--existing SNAPSHOT.json --graph FILE`** run it with no token and no network, which is
  how `reconcile-archive.test.ts` exercises the rules.

`bso-graph.json` is committed so the baseline exists on every clone.

## Sheet conventions the parser relies on

Verified against the source; these are what make the 1,489 rows parseable:

* `SEASON n` in column A starts a season, `SEASON n, cont.` continues it.
* A non-empty column A that isn't a season header starts a new concert.
* **Leading whitespace means "continues the row above."** Wrapped piece titles
  and extra soloist credits are indented.
* A row with no piece and no composer carries **additional soloists for the
  piece above** — 232 rows do this.
* A dated row can be an **additional performance of the preceding program** (a
  two-night run) rather than a new program. Both concerts link the same program
  items. The sheet writes this three ways, 9 rows in total:
  * **Bare date** — no piece and no composer (4 rows).
  * **Date on the run's next piece**, leaving conductor, orchestra and venue
    empty (4 rows: 879, 966, 1006, 1091). All three cells must be blank to
    qualify. Row 266 (`var. dates, 1983`) has a blank conductor and venue but
    names BHO, and is a genuine concert — testing only two of the three would
    silently swallow it.
  * **Declared in `SOURCE_CORRECTIONS`** (1 row: 913). The only form that is not
    sniffed, because the other two **cannot express a run at two different
    venues**: both require a blank venue, and a blank venue is exactly what makes
    the second night inherit the first's hall. Those are the same condition, so a
    two-venue run is undetectable by any widening of the heuristic and is named
    instead. See *Source corrections* below.

  `report["shared_program"]` labels which form matched, so a future edit to the
  sheet that trips the heuristic is visible rather than silent.

* Each soloist cell holds exactly one credit, `Name` or `Name, Role[, Role...]`.
  Multiple roles mean one player on several instruments. Roles that aren't
  instruments or voices are treated as opera characters.

### Source corrections

Three transcription errors in the spreadsheet are fixed in `parse_archive.py`'s
`SOURCE_CORRECTIONS`, keyed by sheet row — **not** in the `.xlsx`, which is a
received primary source this repo keeps intact. A correction in code is greppable,
shows up in a diff, and is covered by `archive-corrections.test.ts`; an edited
binary is none of those.

| Row | Correction | Why |
| --- | --- | --- |
| 888 | Fill conductor / orchestra | 2007-12-16 left both blank. ADR-0006 ships conductor as one of two browse filters, so a blank made it the one played concert no filter could reach. |
| 912 | Clear piece / composer | Sat 2008-12-13 at Grand Street, the run's first night. Its piece cell restates only the opening work; row 913 carries the program. |
| 913 | Date → 2008-12-14 | Labelled `Sun, Dec 13, 2008`, but Dec 13 2008 was a **Saturday**. The weekday is right; the day-of-month is the typo. |

**Every entry pins the value it expects to find and the run aborts on a mismatch** —
the same posture `migrate_schema.py` takes toward drift. A correction applied
silently to data that has since changed is worse than no correction.

`duplicate_header()` consequently **matches nothing now** and is kept anyway: rows
912–913 were its only instance, but the artifact it guards against is a property of
how the sheet was maintained, not of that one pair.

## Known gaps

* ~~**Genre is inferred from the title** by keyword and covers ~68% of works.~~
  **Nothing is inferred about form any more.** ADR-0007 retired `genre`, AWK-66
  deleted the field, and AWK-78 took the keyword table out of the parser. Form
  lives in `work.forms`, seeded by `seed_period_and_forms.py` from IMSLP plus
  `period-and-forms.json`, and is permitted to stay incomplete.
* **Composer birth/death dates are not in the spreadsheet.** Only the handful
  curated by hand have them.
* **Opera casts live in `credits`, by decision.** A single performer's
  Character lands in `programItem.character`; a full cast keeps its per-singer
  Characters in the verbatim `credits` array, since one field can't hold six.
  Lossless as text, not queryable, and AWK-75 accepted that: a `credit` join
  type was considered and rejected because nothing filters by Character, and a
  cast list renders from the strings as they stand. See ADR-0006's amendment of
  2026-09-06 and the Credit / Credited role / Character entries in `CONTEXT.md`.
* Three concerts have no usable date (`unknown`, `May, 1981 (date n/a)`,
  `var. dates, 1983`); the raw text is preserved in `concert.dateNote`.
* ~~**Rows 912–913 (Dec 13 2008) are ambiguous in the source.**~~ **Resolved by
  AWK-38**, and close to the way this entry guessed: they are one program
  performed at two venues, so row **913** now carries a declared `shares`-style
  link to row **912's** program — the reverse of the direction this entry
  guessed, and the direction that matters: item ids are named from the FIRST
  night, so they stay `pi-20081213-*`. The other thing the guess got wrong is
  that it is not *one day* —
  Alex confirmed **Saturday at Grand Street, Sunday at St Ann**, and Dec 13 2008
  was a Saturday, so row 913's `Sun` label is right and its day-of-month is the
  typo. `duplicate_header()` was kept rather than deleted; see *Source
  corrections*. `Grand Street Campus High Schools` is no longer orphaned, which is
  what closed the graph's 12 halls against Contentful's 13.

## Content model

```
concert ──┬─ season
          ├─ hall
          ├─ orchestra[]
          ├─ conductor
          └─ program[] ─→ programItem ──┬─ work ─── composer
                                        ├─ composer      (when no work is named)
                                        └─ soloists[] ─→ soloist | ensemble
```

`programItem` is what makes the archive queryable: it records a work *as
performed on one occasion*, so the soloists attach to the specific piece they
played. A flat `program` array of works and soloists cannot express that.
