# AGENTS.md

Instructions for coding agents working in this repository.

Moved here from `awkale/awkale.github.io` on 2026-08-03, along with the spec it
points at. That repo is retired per [ADR-0002](docs/adr/0002-hosting-and-deploy-pipeline.md);
this one replaces it.

## Agent skills

### Issue tracker

Issues live in **Linear** — workspace `awkale`, team **AWKALE** (key `AWK`) —
reached via the `linear-server` MCP. Not GitHub Issues.
See `docs/agents/issue-tracker.md`.

Note that doc was written while the tracker governed the *old* repo. The team,
the `AWK-<n>` identifiers, the label conventions and the wayfinding operations
are all unchanged — only the repository moved.

### Triage labels

The five canonical roles, used verbatim (`needs-triage`, `needs-info`,
`ready-for-agent`, `ready-for-human`, `wontfix`) as a mutually-exclusive Linear
label group. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — `CONTEXT.md` + `docs/adr/` at the repo root.
See `docs/agents/domain.md`.

## What is where

| Path | Holds |
| --- | --- |
| `CONTEXT.md` | The ubiquitous language. Read before naming anything. |
| `docs/adr/` | Fifteen accepted records. The spec. |
| `docs/research/` | Research output backing a decision — currently ADR-0009's rendering-layer comparison. |
| `docs/agents/facts.md` | 63 findings — the AWK-5 map's 58 plus later additions, which carry an `Added by` line. Findings, not spec — verify before trusting. The file's own header still says fifty-nine; count with `grep -c '^\* '` rather than trusting either number. |
| `docs/archive/participation-checklist.md` | What Alex played: 6 concerts missed, 4 items sat out, across 127. **Seeded into Contentful under AWK-36** — tick the boxes here and regenerate, never hand-edit the plan. |
| `scripts/contentful/participation.json` | The seeding plan derived from that checklist. Generated, guarded by `participation.test.ts`. Keys on **date**; `graphId` is a join key, not an address. |
| `.env.example` | The three build variables, with the token blank. Committed on purpose — `.gitignore` carries a `!.env.example` exception — because the NAMES are what has to be right, and a wrong one renders an empty site rather than erroring. |
| `app/lib/contentful.ts` | The CDA client. No SDK: `fetch`, pagination, retry. Asserts the three env vars before fetching anything. |
| `app/lib/archive.ts` | **The one build-time sweep.** Three consumers — `prerenderPaths`, `buildEnd`'s search index, and every route loader — all read `loadArchive()`, which fetches once and memoizes. A second enumeration is the thing this exists to prevent. **Two fields are resolved here rather than at the route**, and both carry an `…IsOwn` flag saying whether the value was the entry's own: `ProgramEntry.conductorName` (AWK-60) and `Work.period` (AWK-37, which inherits from the composer per ADR-0007). Resolve a third the same way — a route that repeats a fallback is a route that can disagree with the next one. |
| `app/lib/invariants.ts` | The **eleven** checks — for **eight** rules — that Contentful cannot express as validations. See ADR-0008's amendment on the hashed-slug shape. The count in this cell has been wrong twice; the file's own header keeps it, so read that. The newest is AWK-61's `slug-has-no-stray-whitespace`, the only rule that sweeps all five stored slugs including `hall` and `conductor`, which no route reads. |
| `app/lib/search.ts` | AWK-41's ranking, grouping and per-kind cap. Pure and DOM-free **on purpose** — React Aria's own collection filter is switched off so these rules are the only ones running, and can be tested without a popover. Folds diacritics, so `dvorak` reaches `Dvořák`. |
| `app/lib/columns.ts` | AWK-67's column set for BOTH archive tables — a third sibling of `facets.ts` and `sorting.ts`, same bargain: the query string is the state, the rule is pure and DOM-free, the route composes it. Owns the per-table narrow default, the `?columns=date,programme` read/write, and **the rule that the row-header column can never be hidden** — it carries the row's only link, and React Aria's `Row` `href` is deliberately not adopted. A malformed value reads as NO OVERRIDE rather than an empty table. Its `NARROW` is the same 40rem `archive-table.css` splits on, and each file says the other has it. |
| `app/lib/images.ts` | **The only place the app builds a `/.netlify/images` URL** (ADR-0013, AWK-40), and the only place the eager/lazy tier is decided. `/.netlify/images` is Netlify-only, so this module is where the site's imagery couples to ADR-0002's host. It throws on a source outside the allowlist, because the alternative is a 400 nothing reports. |
| `app/components/archive-table.tsx` | The archive's ONE collection table, rendering the Performance history's 133-row index and all 159 composer pages' works. Was `concerts-table.tsx` alone until AWK-67 put the second table on it. `concerts-table.tsx` and `works-table.tsx` are now thin: columns, cell renderers, and whether it sorts. **`dependencies` is needed on `TableHeader`, `TableBody` AND `Row`** — the one on `Row` alone cannot work, because `TableBody` caches the `<Row>` element itself and a stale element never reads its own props. Adding a column back threw `Cell count must match column count` on the built page until `TableBody` got one. It only bites when the row objects are stable across renders, which is the live shape and the thing a naive test fixture misses. |
| `app/components/asset-image.tsx` | The site's ONE `<img>`, plus `imageGroup`'s three layouts. `sideBySide` lays out **N** images even though the sixth invariant fails a build where it links anything but two. |
| `app/lib/search-index.ts` | Loads `/search-index.js` by dynamic import, memoized on the promise, on first interaction with the header field. An import rather than a `fetch` is a **CSP decision** — see `public/_headers`. |
| `app/components/site-search.tsx` | The header ComboBox. Results are `<a href>`, which is why `onSelectionChange` is unused: React Aria fires it with **null** for link rows. |
| `scripts/contentful/` | Archive pipeline: parser, `reconcile_archive.py` (AWK-58's read-only report — the importer's write path was deleted, ADR-0015), `archive_orphans.py` (AWK-20's orphan sweep), `seed_participation.py` (AWK-36's participation pass — **dry run is its default**, unlike its siblings), `backfill_slugs.py` (AWK-39's slug pass — dry run also its default; it does the two **honorific** merges), `merge_composers.py` + `merge-composers.json` (AWK-23's arranger merge — **ran 2026-08-19**; dry run is its default and `--apply` also publishes, because a relink left as a draft while the delete lands leaves the CDA serving works whose composer no longer exists. **AWK-90 declared it spent on 2026-09-22**: the archive has grown past its `scopeGuard`, so a dry run aborts on four of the five thresholds and builds a plan of 0 creates, 0 relinks and 0 deletes. The numbers are NOT re-derived — they record the archive the migration ran against, `scopeGuard.note` says so, and the abort is the guard working), `backfill_seasons.py` + `season-orchestras.json` (AWK-59's season pass — dry run is its default; it rewrites the season **displayField**, and preserves each entry's publication state rather than choosing one), `correct_credits.py` + `credit-corrections.json` (AWK-88's pass — dry run is its default and `--apply` republishes; it clears `credits` on the only two Program items carrying a Credit with no soloist linked, and moves one staging note to `note`. It **empties** a populated field, which `transcribe_programs.py` never does, so each entry is pinned to its declared live values and aborts on drift. `parse_archive.py` now routes both shapes the same way — a blank to nothing, a `with …` line to `note` — and `credit-corrections.test.ts` asserts the declaration and the graph agree), `imslp_harvest.py` + `imslp-harvest.json` and `seed_period_and_forms.py` + `period-and-forms.json` (AWK-37's period/form/diacritics pass — dry run is its default and `--apply` publishes; the harvest is **derived and regenerable**, the declaration is **decided and never regenerated**, and the applier layers the second over the first so a hand correction survives a re-harvest, which is ADR-0007's third reason for keeping IMSLP out of the build. **AWK-66 added `--all-works`**, which widened the `genre` → `forms` mapping past the played Works and nothing else — no period, no diacritics, its own write ceiling — because that mapping is what made deleting `work.genre` safe. **AWK-80 retired it** on 2026-09-06: with the field gone it could only abort on its own guard. The same ticket found the delete had emptied the `genreForms` term for everyone, so every `workForms` row now names the whole form set rather than the half `genre` did not supply, and Tzigane is declared `[Rhapsody]`. **AWK-87 fixed the harvest itself** on 2026-09-22: `cllimit` budgets a whole REQUEST rather than each page in it, so a 20-title batch spent its 500 categories on the first three or four pages and every page behind them came back empty — silently, since an unsent category list is indistinguishable from an absent one, and which works were hit moved whenever the work list did. Both category stages now follow the legacy `query-continue` token the file's own `_continue_token` already read for every other stage, which is complete by construction rather than by picking a batch small enough for today's largest page. `worksWithHarvestedForms` went 33 → 115 with 87 works gaining a style or a form and **none losing one**, which also retracts AWK-65's and AWK-80's reading that the wiki had withdrawn categories: it had not), `transcribe_programs.py` + **three** declarations, `tilles-center-programs.json` (AWK-64's three Tilles Center LIYO programs — **ran 2026-08-31**), `lisfa-festival-programs.json` (AWK-82's three LISFA festival programs — **ran 2026-09-01**) and `mexico-tour-programs.json` (AWK-57's two BSO Mexico tour Concerts — **written 2026-09-06, NOT yet applied**; the live run is Alex's to make). Dry run is its default, `--apply` writes and `--publish` publishes, and its pre-flight resolves every reused id and re-checks every new slug against its composer's live works before writing anything. All three are **decided and never regenerated**, like `period-and-forms.json`: nothing derives them and there is no parser to re-run. For the first two the sources are image-only scans; AWK-57's are two public web pages and an RSS feed, so they *can* be re-read, and the file is still the only record of what was decided from them. **`--plan PATH` is required** — AWK-82 generalised the script and deliberately gave it no default, because every declaration uses deterministic ids, so running the wrong one is a re-run that reports `unchanged` for every entry and succeeds. A run that does nothing and says so cheerfully is the failure worth preventing. AWK-82 added `halls` and `orchestras` creation sections, made `season` optional (ADR-0006 gives a festival Concert none), and made `composers`/`conductors`/`soloists`/`works`/`workMovements` each optional, since absent now means none. **AWK-57 taught it the archive's RUN shape**: two Concerts may declare the same Program items, and `build_plan` now dedupes the plan by entry id so five shared items are five writes rather than ten — the guard count stays a count of entities. It also made `concert.dateNote` an optional passthrough, which only a run's second night carries, and `bso-graph.json` (committed parser output, guarded by `bso-graph.test.ts` since AWK-78). Also **three** schema declarations across **two** appliers: `archive-schema.json` + `migrate_schema.py` (AWK-30, appends **twelve** fields to **six** archive types as of AWK-81 — this cell said four, then five, and the `--dry-run` is what to count. Since AWK-73 it also **pins** one pre-existing field, `soloist.instrument`, under `pinnedFields`: compared on every run, never written, so the parser's `ENUM` has a committed copy for `instrument-enum.test.ts` to assert against. **AWK-62 added a third mode**: `helpText`, a map beside `addFields` on four type groups declaring the **six** help texts the space carries. It is the one thing the applier **corrects rather than reports** — the file owns help text outright, so a live text that differs is overwritten, and the run prints both before it writes. Help text lives on the editor interface rather than the content type, which is also why that write has no activation step. Its `gated` block holds the **five** steps that take a guarantee away from the space, one flag each; AWK-66's `--delete-work-genre` is the only one whose `blockedBy` the script can and does **check**, the other four being notes to a human), and `portfolio-schema.json` (AWK-31, creates `project` and `imageGroup`) plus `recording-schema.json` (AWK-32, creates `recording`), both applied by `migrate_portfolio.py` — the second via `--schema PATH`. |
| `docs/archive/recording-curation.md` | Per-video verdicts for the BSO channel (AWK-32). Three of fifteen uploads are seedable. ADR-0012 forbids scripting this; the file is a worksheet, not an input. |
| `docs/archive/program-19930726-liyo-dallas-brooks-hall.jpg` | Photographed printed program, Long Island Youth Orchestra at Dallas Brooks Hall, Melbourne, 1993-07-26. **A primary source for a concert no other source here holds** — not in the xlsx, not in `bso-graph.json`. **Transcribed 2026-08-30** under AWK-59 — the concert is `cnc-19930726`, and the source stays as the record of what the page came from. 57 entries: Dallas Brooks Hall, five choir `ensemble`s, the five choir/guest conductors, 12 composers, Willis Huang, 15 works, 17 program items and the Concert. Ten items are the visiting choirs' blocks and carry `satOut`, so the page renders the seven LIYO played. **This is the first published LIYO concert**, and it needed AWK-60's `programItem.conductor` — six conductors across six blocks do not fit one `concert.conductor`. |
| `docs/archive/program-*-liyo-tilles-center.pdf` | Three more scanned LIYO programs, added 2026-08-30, all at Tilles Center, Long Island University C.W. Post Center, Brookville: **1992-12-13** (30th anniversary, first concert of 1992-93 — Dreiwitz, Susan Deaver associate), **1993-05-02** (third program of the same season, same pair) and **1995-06-11** (32nd season, fourth concert of 1994/95 — Dreiwitz, Scott Stickley associate, with soloists Seth Abrams, Terrence Fay, Jessica Hull and Dickran Kazanjian). **All three transcribed 2026-08-31** under AWK-64 — the concerts are `cnc-19921213`, `cnc-19930502` and `cnc-19950611`, and the sources stay as the record of what the pages came from. **The space now holds five LIYO concerts.** Unlike AWK-59, the transcription is committed as a declaration plus applier — `tilles-center-programs.json` and `transcribe_programs.py` — so what was written is diffable rather than only narrated here. 35 entries: 2 composers (Piston, Ferdinand David), 2 conductors (Deaver, Stickley), 5 soloists, **6 works, not 17** — eleven of the seventeen program lines resolved to works the archive already held, and creating all seventeen would have duplicated them and failed `work-slug-unique-per-composer` on the Tchaikovsky excerpt AWK-59 had already made — 17 program items and the 3 concerts. Two items carry `programItem.conductor`, its second and third use. Two pages each, image-only scans with **no text layer**, so reading one means rendering it — or, better, extracting the embedded JPEG streams, since each page IS a JPEG and this machine has no `pdftoppm`. They corroborate CONTEXT.md's LIYO numbering from a second direction: Season 30 is 1992-93 and Season 32 is 1994-95. **Recompressed on the way in, from ~32 MB to 2.4 MB.** The scanner emitted them as *lossless* RGB bitmaps, which is the whole reason two pages cost 10 MB; re-encoding each page as JPEG at 2200px keeps the typewritten text sharp — verified by rendering, not assumed — at a twelfth the size. Do the same to any scan added here, and check legibility by eye rather than by file size. |
| `docs/archive/program-*-lisfa-*.pdf` | Three scanned **Long Island String Festival Association** programs, added 2026-09-01 and transcribed the same day under AWK-82: **1992-02-09** at Uniondale High School (36th Annual Concert, Junior High School Orchestra, Ming-Feng Hsin), **1993-02-07** at Oceanside Senior High School (37th, Senior High, Louis Bergonzi) and **1994-02-06** at A.G. Berner Junior High School, Massapequa (38th, Senior High, David Holland). The concerts are `cnc-19920209`, `cnc-19930207` and `cnc-19940206`. **LISFA is a third institution and NOT the All-County festival** — the space's three `All-Nassau …` Orchestras (abbreviated `All-County …`) and its `1989-01-08 — All County` concert belong to a different one, and two of those Orchestra records sit created-but-unused, which is exactly the trap: the first pass at AWK-82 proposed reusing them and Alex corrected it. 26 entries: 2 orchestras, 3 halls, 3 conductors, 1 composer (David Diamond), **7 works — all of them new**, which is the mirror image of AWK-64, where 11 of 17 program lines resolved to works already held. **Each concert holds only Alex's division's block**, so a one-work program is complete rather than truncated, `satOut` is empty, and the other two divisions plus the Suffolk County date each program also covers are recorded in the declaration's `alsoOnThePage` rather than in Contentful. **No Season on any of the three**, per ADR-0006's festival rule. Two pages each, image-only, and unlike the Tilles scans the pages are **not** single embedded JPEGs — there is no stream to extract, so rendering means PDFKit. **Recompressed on the way in, from ~26 MB to 2.2 MB**, the same lossless-bitmap problem as the Tilles scans; legibility was verified by rendering the junior high block and reading it back. |
| `app/tribune-standard/` | The 2011–2014 Tribune Standard site, a portfolio example at `/projects/tribune-standard/site/` (AWK-110); its old address `/Tribune-Standard/` redirects there. One shared frame (`layout.tsx`), the season and look pages (`collections.tsx`), the six other pages (`pages.tsx`), and their content in `data/`. `routes/tribune-standard.ts` is a **resource route**, so the build writes each page as a plain HTML document: no hydration, no design tokens, the original markup and class names. Not in the page manifest or the sweep. |
| `public/projects/tribune-standard/site/assets/` | That site's stylesheets, lightbox script and page furniture. Its photos are Contentful assets tagged `tribune-standard`, loaded through `/.netlify/images`. Videos are links because the CSP blocks frames. |
| `public/_redirects` | The redirects. Never add a catch-all — see the file's own header. |
| `netlify.toml`'s `[images]` | ADR-0013's allowlist, in a TOML **literal** string. Double quotes eat the `\.` escapes; `scripts/netlify-images.test.ts` runs the committed pattern against a URL the helper builds so neither can drift. |
| `scripts/curl-sweep.sh` | Post-cutover redirect sweep. ADR-0010's mitigation for having no request log. |
| `Wikipedia BSO Archive.xlsx` | The raw source the parser reads. |
| `app/tokens.css` | Design values. A spec artifact, per ADR-0004's AWK-22 amendment. |
| `docs/design/favicon.ai` | The 2015 favicon source, moved in under AWK-50. Both `public/favicon.ico` and `public/icon.svg` are **generated from it** — regenerate, never hand-edit. The artwork is live text in Clarendon LT Std, subset to `/A` and `/K`. |
| `scripts/follow-system.ts` | AWK-105's PostCSS step. `.dark` in any stylesheet is a **marker, not a class**: it becomes "the visitor chose dark" plus "the OS is dark and they chose nothing". Never add a `dark` class from JavaScript, and know that `preview/tokens.html` skips the build and still toggles the real class. |
| `.githooks/pre-commit` | Blocks a commit that is unformatted or fails lint. See ADR-0014. |

## Commands

`bun`, never `npm` or `yarn`. ADR-0014 covers the toolchain.

**`@react-aria/optimize-locales-plugin` is pinned to `en-US` in `vite.config.ts`,
and it is not optional tidying.** React Aria imports all 34 languages' strings
statically, so tree-shaking cannot drop them; without the plugin every page carries
~5.4 KB gzipped of languages this site never serves. Adding a language to the site
means adding it to that list too, or its screen-reader announcements stay English.
Note React Aria's React Router guide describes the **SSR** setup for this, which
does not apply to a site with no requests — the client-only Vite variant is ours.

| | |
| --- | --- |
| `bun run dev` | Dev server. |
| `bun run build` | Prerenders every route into `build/client`. |
| `bun run typecheck` | `react-router typegen && tsc`. Run this before believing an editor error. |
| `bun run test` | Vitest. Skips the built-output block if `build/client` is absent. |
| `bun run test:ci` | Builds first, so the built-output assertion cannot skip. |
| `bun run lint` / `lint:fix` | oxlint, 210 rules copied from `waterfall-ui`. |
| `bun run format` / `format:check` | oxfmt. **Markdown is excluded** — see ADR-0014. |

`scripts/curl-sweep.sh [host]` is not a `bun` script and is **not run at build
time**: it curls a live host, defaults to `awkale.me`, and only makes sense after
the apex cutover (AWK-46). Against the old site every redirect fails, correctly.

**A commit runs `format:check` and `lint` and fails on either.** The hook is
installed by `bun install` (the `prepare` script sets `core.hooksPath`), so it
arrives with the clone. It checks and never fixes; `--no-verify` skips it.

## Four things that will bite

**The pipeline's paths are positional.** `parse_archive.py` defaults to
`"Wikipedia BSO Archive.xlsx"` **relative to the working directory**, and writes
`bso-graph.json` beside itself. So run it from the repo root:

```bash
python3 scripts/contentful/parse_archive.py    # needs openpyxl
```

Moving the xlsx off the root, or running from inside `scripts/contentful/`,
silently breaks the default. Nothing else in either script reaches outside the
repo.

**The sheet is not an input, and the 26 are expected divergence.** (AWK-58,
[ADR-0015](docs/adr/0015-contentful-is-the-source-of-truth.md).) Contentful is the
source of truth for the archive; `Wikipedia BSO Archive.xlsx` has one commit and the
space has run ahead of it for months. `scripts/contentful/reconcile_archive.py` is
what remains of the old importer: it **reads** both sides, **cannot write**, and
names every difference — 26 arranger-contaminated Composers the sheet still carries
(AWK-23 cleaned them in the space only), the Hall and Work that are genuinely
absent, and the Composers the space *archived* that the sheet still holds. None of
that is a to-do, and there is no re-import to run. `parse_archive.py` stays a
faithful parse of the sheet, contamination included, on purpose.
`bso-graph.json` is **committed** as that baseline. Those figures are 2026-09-21's;
run the report rather than trusting this paragraph.

**`bso-graph.json` is parser output, not Contentful state.** As of the last audit
the two agree on every count except `hall` — the graph has 12, Contentful has 13.
Read [ADR-0006](docs/adr/0006-performance-history-content-model.md) and the open
Linear issues before trusting either source about concert programmes.

> This previously read *"live Contentful still disagrees with both the graph and
> the checklist on 8 concerts, because the `shares` fix is applied to the parser
> but the re-import has not run"*. **AWK-20 ran it on 2026-08-14** — the four
> merged pairs now carry identical programs on both dates (lengths 3, 6, 6, 2),
> and `2007-12-16` got its conductor and orchestra by hand. The graph and live
> `concert.program` agree.

**Counting entries through the CMA includes archived ones, and that will mislead
you.** AWK-20 archived 16 superseded `programItem`s rather than deleting them, so
`/entries?content_type=programItem` reports **823** while the live archive holds
**807**. The Delivery API hides them, so only the management side sees the gap.
Pass `sys.archivedAt[exists]=false` to get the real number — that filter is why
`archive_orphans.py` is idempotent instead of re-reporting its own past work
forever.

The audited total of **2,384** is the eleven *archive* types only. The space now
answers **2,387**, because AWK-32's three `recording` entries postdate that
figure. Neither number is wrong; they count different sets.

**A fresh clone shows seven route files erroring, and it is not a real failure.**
Every route imports `./+types/<name>`, which React Router *generates* into
`.react-router/types/` — gitignored, as its own convention intends. Until typegen
runs, an editor's TypeScript server reports `Cannot find module './+types/…'`
across all of `app/routes/`, plus a cascade of implicit-`any` errors on the loader
data those types would have described. Nothing is wrong with the code:

```bash
bun run typecheck    # react-router typegen && tsc
```

`bun run dev` and `bun run build` regenerate them too. Report these as a real
break only if they survive that command.

**`oxfmt` is not idempotent in one pass.** `app/components/site-header.tsx` and
`site-footer.tsx` — the two files with multi-line `className` strings — need a
second run to converge, because the first pass collapses the string and the second
sorts and rewraps it. So `bun run format` reporting nothing to do is not proof it
is settled: if `format:check` still fails, run `format` again before assuming a bug.
It is also why the pre-commit hook checks rather than fixes (ADR-0014).

## Build state

**There is a build, and it is clean.** Dependencies are installed, `bun run build`
and `bun run typecheck` both pass, and the repo carries `package.json`,
`bun.lock`, `netlify.toml`, `react-router.config.ts`, `vite.config.ts` and
self-hosted fonts. It is not yet connected to Netlify.

**There is a test suite too, as of ADR-0014**: **191 tests across twelve files** —
the built-output page assertion, the prerender enumerator's guards, `/contact/`'s
form attributes, `public/_redirects`, the three schema declarations, AWK-36's
participation plan, and AWK-39's four new files (the seven invariants, the env
assertion, the sweep's participation rules, and the RichText renderer).
`test`, `lint` and `format:check` all pass.

> This previously read *"31 tests across four files"*, then *"118 across eight"*.
> Both were true when written and went stale within a ticket or two. Corrected
> 2026-08-15 under AWK-39, which contributed 73. **Count with `bun run test`
> rather than trusting this number either** — that instruction is the durable part
> of this paragraph.
>
> It went stale again immediately, as predicted: the suite answered **196** by the
> time AWK-41 opened, not the 191 above. It is **224 across fifteen files** as of
> 2026-08-19 — AWK-41 added the search ranker's 14, the header field's 10 and the
> index loader's 4. Which is to say: count it, do not read it.
>
> Counted again the same day, after AWK-23: **321 across twenty files**, of which
> that ticket contributed 31 — 13 in `format.test.ts`, 14 in
> `merge-composers.test.ts` and 4 in `invariants.test.ts`. The gap between 224 and
> the 290 that preceded those is work this paragraph never recorded, which is the
> point it keeps making about itself.
>
> It was written as "304 across nineteen" and was wrong within the same ticket,
> because it was typed before the last two test files existed. Caught in review.
> **Run the command.**
>
> **646 across twenty-eight** as of 2026-09-01, AWK-82 contributing 34 in
> `lisfa-festival-programs.test.ts`. Recorded only because the gap from 321 was
> wide enough to mislead; it will be wrong again — it was already wrong twice
> inside this one ticket, written as 579 and then 581 before the review pass
> finished changing the file. That is the same mistake the paragraph above
> caught in review, made twice more by someone who had just read it.
> **Run the command.**

**Archive search ships, and its index is a JS module.** AWK-41 landed the client
half on 2026-08-18. `buildEnd` now writes `build/client/search-index.js` — an ES
module, `export default [...]`, **not** the `.json` the earlier comments here
promised, because `import()` of a `.json` URL needs import attributes and ADR-0011
chose an import over a `fetch` precisely to stay inside `script-src`. The last
build emitted **629 entries** (88.8 KB raw / 14.9 KB gzipped), fetched only when
someone touches the field. Remeasured 2026-08-31; it read 603 entries and 87.5 KB
at AWK-41, and the tickets between the two are not separated out.

> **`bun run dev` serves that index from a dev-only Vite plugin**, not from disk —
> the built file lives in `build/client`, which the dev server does not serve, so
> before that plugin existed the header search 404'd its index and silently found
> nothing in dev while working in production. Same `loadArchive()` behind both, so
> they cannot disagree. `apply: 'serve'` keeps it out of the build.
>
> Two traps for whoever edits this next. **Results are anchors**, so React Aria
> fires `onSelectionChange` with `null` and routing must come from the
> `RouterProvider` in `app/root.tsx` — delete that and every result still works, as
> a full page load, which nothing tests and nobody notices. And **React Aria's own
> collection filter is off** (`defaultFilter={() => true}`); turning it back on
> re-drops the diacritic matches `app/lib/search.ts` exists to keep.

Two gaps that older tickets still assume: there is **no CI** in this repo at all (no `.github/`), so
"joins the CI page assertion" means `scripts/assert-pages.test.ts` and nothing
automatic; and route components taking loader data are untestable as written,
because Vitest runs without the `reactRouter()` plugin.

> **Corrected 2026-09-12 (AWK-68).** The second half is wrong, and `vite.config.ts`
> already said so: *"Route components that take no loader data are testable; ones
> that do will need their props passed by hand."* Passing them by hand is all it
> takes. `app/routes/concert.test.tsx` and `app/routes/work.test.tsx` render both
> loader-data routes, casting a hand-built `{ loaderData }` to the component's own
> props and wrapping in `MemoryRouter` for the `<Link>`s. What stays untestable is
> only what exists *because* of the plugin — typegen's `./+types/*`, prerendering,
> the route manifest.

`app/data/sample.ts` is still placeholder, because **none of the decided
Contentful schema exists in the space** — `concert.attended`, `concert.satOut`,
`composer.slug`, `composer.period`, `work.forms` / `period` and the `project` type
are all absent from `master`. That is the real blocker, not the toolchain.

> **`app/data/sample.ts` is DELETED.** AWK-39 pointed the build at the Delivery
> API on 2026-08-15: `bun run build` sweeps Contentful once, enumerates **609
> paths** (6 static · 121 concerts · 322 works · 160 composers · 0 projects, from
> 370 qualifying pairs) and emits `build/client/search-index.json` from the same
> sweep. **The build now requires the three environment variables** — see
> `.env.example`. Its display helpers moved to `app/lib/format.ts`.
>
> Those figures are AWK-39's. The sweep answered **131 concerts · 358 works · 158
> composers · 0 projects, from 419 qualifying pairs — 653 paths** on 2026-09-01,
> after AWK-82. The arithmetic is worth knowing because it is the fastest check
> that a transcription landed whole: 6 static plus the three routed counts is the
> path total exactly, so 6 + 131 + 358 + 158 = 653. Count it, do not read it.
>
> The move from AWK-64's 127 · 346 · 156 · 635 is **+4 concerts, not +3**: three
> are AWK-82's LISFA festivals and the fourth is the hand-entered 1992-07-17 LIYO
> concert, which no committed declaration covers — that is AWK-77's job. Of the
> +12 works, seven are AWK-82's and five came in with that concert.
>
> **The sweep costs ~0.3 s cold and ~30 ms warm** against a ~7 s local build and
> Netlify's 900 s limit, so it is not a term worth optimising. It was the last
> unmeasured item in the build budget.
>
> One route is deliberately inert: **`app/routes/project.tsx` has no `loader`**,
> because with `ssr: false` React Router permits one only on a route matched by a
> prerender path, and `/projects/:slug` matches none while `project` holds zero
> entries. Exporting one is a hard build failure, not a warning. The route's own
> comment says exactly what AWK-43 must restore.

> **All of that schema now exists.** AWK-30 applied the ten fields ADRs 0005–0008
> decided, AWK-31 created ADR-0003's two portfolio types, and AWK-32 created
> ADR-0012's `recording`, all on 2026-08-14, and every affected content type is
> activated. The space holds **14 content types**, up from 11. There are two
> appliers over three declarations — `migrate_schema.py` reads
> `archive-schema.json`; `migrate_portfolio.py` reads `portfolio-schema.json` by
> default and `recording-schema.json` via `--schema PATH` — and each takes
> `--dry-run`, which is how to check the space rather than trusting this
> paragraph.
>
> **`recording` is the fourteenth type, and two accepted records call it the
> twelfth.** ADR-0012 said "twelfth" and AWK-31 claimed twelve and thirteen for
> `project`/`imageGroup`; both were written against an 11-type space. ADR-0012 is
> corrected. Do not trust an ordinal in this repo — count with `--dry-run`.
>
> Three AWK-31 details that are easy to get wrong from the ticket alone: `project`
> has **14 fields, not the 13 the ticket claims** (ADR-0003's table has fourteen
> rows and the ticket says to copy the record); `technologies`' allowed list was
> **never specified in any record**, so its eleven values were derived under
> AWK-31 and do not yet cover Agent A or Cision; and `body` permits
> `entry-hyperlink` to **any** entry type, because ADR-0003 restricts embedded
> *blocks* and a hyperlink is not one.

**Schema is not data.** Every field AWK-30 added is empty — it wrote no entry
data — and no CDA token is configured here, so `app/data/sample.ts` is still what
the routes read. A field that exists and is empty looks exactly like a field that
does not exist, to anything reading the Delivery API. Seeding is AWK-36 and
AWK-37; wiring the CDA is AWK-39.

> **Participation is now seeded.** AWK-36 ran on 2026-08-15: `concert.attended` on
> all 127 in-scope concerts (121 `true`, 6 `false`) and `satOut` on the 4 that sat
> a work out, all published. The space answers 121 / 6 / 122 unset, and that 122 is
> the 119 pre-tenure concerts plus the 3 undated ones. So the page set ADR-0006
> predicts — **121 concerts, 322 works, 147 composers = 590 routed pages** — is
> real data now, not a projection, and it is the second thing AWK-39 can read
> through the CDA after the three recordings.
>
> `app/data/sample.ts` is still what the routes read regardless: seeding filled
> the space, not the build. **AWK-37 is still outstanding** — `work.forms` and
> `period`, `composer.period` and the `genre` migration are all still empty.

> **AWK-37 ran on 2026-08-30.** `composer.period` is set and published on all
> **153** in-scope Composers — 108 read off IMSLP's era category, 45 assigned by
> hand. `work.forms` is set on **234** of the 338 in-scope Works, and
> `work.period` on 5. **13 Composers got their diacritics back**: Bartók, Chávez,
> Chopin, Delibes, Dvořák, Fauré, Glière, Grofé, Janáček, Rodrigo, Saint-Saëns,
> Smetana and Turina. Slugs fold to ASCII and did not move.
>
> All of it is **published**. 11 Works were briefly written-but-unpublished,
> blocked by the `work.slug` collision described further down; the constraint came
> off the same day and a re-run published them without rewriting anything.
>
> **`work.genre` is untouched and the field still exists.** ADR-0007 sequences the
> delete as a separate step, after this migration is verified — deleting it in the
> pass that reads it destroys the only source a re-run has.
>
> > **AWK-66 is that step, and it found the migration was NOT verifiable yet.**
> > AWK-37's scope is ADR-0006's played Works, deliberately, so it never reached
> > the pre-tenure substrate: measured live 2026-09-01, **659 Works, 430 holding a
> > `genre`, and 203 of those out of scope holding no `forms` at all**. For those
> > rows the retired field was the only record of their form, which is exactly
> > what ADR-0007 forbids deleting. `seed_period_and_forms.py --all-works` widens
> > the mapping to close it — forms only, period and diacritics stay scoped — and
> > `migrate_schema.py --delete-work-genre` then **counts** the gap and refuses
> > above zero rather than taking an operator's word for it.
> >
> > **Both ran on 2026-09-01 and `work.genre` is GONE.** 3 entries from the
> > in-scope pass and 203 from `--all-works`, then the field. The gate read 0
> > first, `work` holds 11 fields, and `bun run build` answered **642 paths
> > before and after** — the page count did not move, exactly as ADR-0007
> > predicted, because Period and Form are filters and neither is routed.
> >
> > The gate is still the number to read on any future field delete, and both
> > modes of the seed print it. Count it, do not read it here.
> >
> > Two other things AWK-66 turned up. A **sixth LIYO concert**, 1992-07-17, was
> > entered by hand in the web app, bringing 5 Works and 1 Composer into scope and
> > aborting the seed's scope guard at 351/157 against a declaration saying
> > 346/156 — the fourth re-baseline in four tickets. And `import_to_contentful.py`
> > (since retired as `reconcile_archive.py`, AWK-58) **still wrote `work.genre`**, so a re-import after the delete fails on an
> > unknown field. Recorded, not repaired; fix it before any future re-import.
> >
> > > **Repaired under AWK-78 on 2026-09-06.** `parse_archive.py` derives no
> > > genre and `import_to_contentful.py` (since retired) knew neither the type nor the link, so
> > > a regenerated `bso-graph.json` carries no `genre` anywhere and
> > > `bso-graph.test.ts` pins it. A dry run the same day planned no `genre`
> > > write. **A re-import is still not routine:** that dry run would also create
> > > 26 Composers, 1 Hall and 1 Work the sheet has and the space does not. Read
> > > its `create=` rows first.
>
> The remaining **104** Works carry no Form and that is a permitted state, not a
> gap: ADR-0007 lets Form stay incomplete while Period carries the browsing. They
> are listed in `docs/archive/form-curation.md`, which is a worksheet nothing
> reads.
>
> > **113** as of AWK-66, not 104 — the scope has moved four times since. Count
> > it with the pass, do not read it here.
>
> > **114**, and they are no longer only a worksheet, as of AWK-65 (2026-09-06).
> > All of them are seeded as blank rows in `workForms` in
> > `scripts/contentful/period-and-forms.json`, so curating one is typing a form
> > into a `"forms": []` that already carries the right id and title, not
> > authoring the object. `docs/archive/form-curation.md` is now a readable index
> > rather than the input. A row decided to keep no form takes `"settled": true`;
> > a bare blank means nobody has reached it. One row left the list by being
> > **answered** rather than curated — AWK-82's re-harvest gave Schoenberg's
> > *Kammersymphonie No. 1* `Symphony` — which is the first time that has
> > happened and will not be the last.
>
> **Seeding the data was not enough to render it.** `loadArchive()` read
> `work.fields.period ?? null` with no composer fallback, so 333 of 338 work pages
> showed an em dash with the answer sitting on the composer record. The
> inheritance ADR-0007 specifies is now resolved in the sweep, and all 338 pages
> carry a Period: Romantic 155 · Early 20th century 89 · Modern 61 · Classical 28
> · Baroque 4 · Jazz 1.

The one exception is `recording`, which holds **three published entries** —
AWK-32's curated BSO videos, all on `cnc-20221218`. They are the only real
content in the space outside the imported archive, so they are the first thing
AWK-39 can read through the CDA to prove the wiring end to end, and the only
data the sixth invariant (`programItem ∈ concert.program`) can be asserted
against. `project` and `imageGroup` are still empty (AWK-43).

**Two fields deliberately did not change, and both are traps.** `work.genre` is
still there — it goes only after AWK-37 migrates it into `forms`. `work.slug`
still carries `unique: true` — it comes off only after AWK-39's `(composer, slug)`
assertion exists, which ADR-0008 requires in that order. `migrate_schema.py`
keeps the second behind `--drop-work-slug-unique`, and that flag is **not** a
gate the script can enforce: it cannot see whether AWK-39 landed.

> **`unique: true` is off `work.slug` as of 2026-08-15.** AWK-39 landed the
> assertion first, per ADR-0008's ordering, then ran the gated flag. So
> `app/lib/invariants.ts` is now the ONLY thing standing between the space and 26
> space-wide colliding work slugs — the constraint will not catch them any more,
> and it is a one-way door. `work.genre` is unchanged and still AWK-37's.

> **That paragraph was written two weeks early, and AWK-37 found out the
> expensive way on 2026-08-30.** The assertion half of AWK-39 did land —
> `(composer, slug)` is in `app/lib/invariants.ts` — but `--drop-work-slug-unique`
> was NOT run, so `unique: true` sat on `work.slug` for a fortnight while this
> file said it was gone.
>
> The cost was not theoretical. Contentful validates `unique` **at publish time**,
> so the collisions sat in the space published and quiet, and any pass that
> REPUBLISHED a colliding work failed on it. AWK-37's seed hit it at its eighth
> entry and stopped, leaving 11 works written and unpublished.
>
> **The real numbers were 8 colliding slugs across 19 work entries, 13 in scope**
> — not 26. Count them, do not read them:
>
> ```
> piano-concerto-in-a-minor · sleigh-ride · symphony-in-c-major · symphony-no-2
> symphony-no-2-in-d-major · symphony-no-5-in-b-flat-major · trumpet-concerto
> violin-concerto-in-d-minor
> ```
>
> **The flag ran on 2026-08-30 and the constraint is now genuinely off** —
> `work.slug` carries zero validations, and the 11 works published. So the
> paragraph above is finally true, roughly a ticket later than it claimed.
>
> `app/lib/invariants.ts` is now the ONLY thing protecting the invariant, and the
> guard moved from publish time to BUILD time. An editor can now save two works
> with the same `(composer, slug)` in the web app and Contentful will accept it;
> the next build fails. ADR-0008 took that trade knowingly. Measured live before
> the flag ran: **647 works with a composer, 647 distinct `(composer, slug)`
> pairs, zero collisions.** The two works with no composer at all are AWK-38's.

**`soloist.instrument` is the same publish-time trap, and it caught AWK-69.** The
field is an **Array** whose `items` carry an `in` validation — 45 allowed values
as of 2026-09-06 — and like `unique`, Contentful enforces `in` **at publish
time, not at write time**. So a `PUT` of a value outside the list returns 200 and
the follow-up publish returns 422, leaving the entry written-but-unpublished with
the Delivery API still serving the old one. Exactly AWK-37's eleven works, in a
different field.

> That list is **mirrored in `scripts/contentful/parse_archive.py`'s `ENUM`** —
> same 45 values, same order — and since AWK-73 the mirror is guarded in two
> halves, only one of them automated. `archive-schema.json` carries the list
> under **`pinnedFields`**, the one block in that file describing a field the
> pipeline did not create. `instrument-enum.test.ts` asserts `ENUM` equals it,
> **sequence included**, and that every `ALIAS` value is in it while no `ALIAS`
> key is; that half runs in `bun run test`. The other half — the declaration
> against the **live** type — is `migrate_schema.py --dry-run`, which compares
> the pinned field, never writes it, spells out any `in` difference, and exits
> non-zero on drift. **No test reaches the space**, so a green suite says the
> repo agrees with itself, not that the space does; run the dry run before
> trusting a count in this paragraph. Extending the enum is three edits — the
> live type, the declaration, the parser — plus the count
> `archive-schema.test.ts` pins.
>
> Reading the field's own `validations` is not enough to see the list: on this
> Array they hold only `size: {max: 1}`, and the `in` lives under
> `items.validations` — which is how AWK-69 came to believe the field was
> unconstrained. Whatever compares the declaration descends into `items`.
>
> **A role missing from `ENUM` fails silently rather than loudly.**
> `get_performer` files any unrecognised credit segment into
> `programItem.character` and leaves the soloist's `instrument` empty — a
> duplicate fact in the wrong field, which nothing renders and no invariant
> checks. **AWK-69 cleared the last three on 2026-08-31**: `pi-20081213-2`
> (Piccolo), `pi-20051023-3` (Organ) and `pi-20120415-1` (Bass-Baritone), each
> written to its soloist's `instrument` first and republished, then added to both
> lists so a re-import stops recreating them. `character` then held `Isolde`,
> `Dancer`, `Filmmaker`, on 3 of 853 live program items — and **AWK-86 moved the
> last two on 2026-09-06**, so it now holds **`Isolde` alone, on 1 of 866**.
>
> One thing AWK-69 did **not** settle, and **AWK-75 did on 2026-09-06**:
> `instrument` is named *"Instrument / Voice / Role"* and already holds
> `Director` (18), `Narrator` (9) and `Soloist` (8), so the boundary between it
> and `character` looked softer than either field's name suggests. The rule is
> now in `CONTEXT.md`: `instrument` is the **Credited role**, of whatever kind;
> `character` is a **Character**, the named dramatic role of a one-credit item;
> and a cast is its verbatim `credits` strings. `Dancer` and `Filmmaker` were
> therefore Credited roles filed in the wrong field, and **AWK-86 moved them the
> same day**: `in` list extended and activated first (type v14, published v13,
> 43 → 45, the two after `Soloist` with the other functions), `sol-susan-hebach`
> and `sol-adam-grannick` written and published, then `character` cleared on
> `pi-20030213-2` and `pi-20140601-3` by a `PUT` with the key absent. Verified
> through the Delivery API: `fields.character[exists]` returns exactly one item,
> nothing draft-modified, and `migrate_schema.py --dry-run` reads the pinned
> field as matching at 45. The empty-instrument sweep went 49 → **47 of 320**;
> the 50 of 321 below had already become 49 of 320 by the morning of
> 2026-09-06, the one Soloist gone being the opera company AWK-76 re-filed as
> an Ensemble. The graph now routes both credits to the soloist, and
> `bso-graph.test.ts` pins that by id. The pair entity was rejected, not deferred. The archived `pi-20081213-2-2` still carries `Piccolo`; it is one of
> AWK-20's 16 superseded items, hidden from the Delivery API, and was left alone.
>
> **AWK-74 found three more on 2026-09-06**, in `credits` rather than `character`:
> `Bass Trombone` (Alex Arellano, `pi-20200223-4` — not the `pi-20081213-2` the
> ticket named), `Soprano Saxophone` and `Tenor Saxophone` (Michael Hernandez and
> Eric Barreto-Maymi, the MANA Quartet's `pi-20211212-4`). It added those three
> plus `Baritone Saxophone`, so the saxophone family is whole, 39 → 43 — type
> extended and activated FIRST this time, then the three soloists written and
> published. The list is ordered by family, not alphabet, which is what keeps
> `Baritone Saxophone` away from `Baritone` and `Bass Trombone` away from `Bass`
> in the dropdown. The bare `Saxophone` stays for a credit that names no member
> of the family; Thomas Giles keeps it, because his two credits disagree
> (`Saxophone` in 2018, `Baritone Saxophone` in 2021) and the field holds one
> value. The empty-instrument sweep went 53 → **50 of 321**, through the CDA.
>
> One tension this widened rather than settled: `get_performer` **accumulates**
> a person's instruments across credits while the field's `size` is `max: 1`.
> The parser already emits nine multi-instrument soloists the space cannot
> publish as written (counted in `bso-graph.json` on 2026-09-06 — James Busby
> carries three); with the new values Giles and Scott Bradley (`Bass
> Trombone, Tuba`) would become the tenth and eleventh on the next parser run —
> a projection, not a count: the graph was not regenerated, because no interpreter
> on this machine has `openpyxl`. Nothing re-imports, so nothing broke, but a
> re-import would need to choose.
>
> > **Regenerated since, twice** — AWK-76 and AWK-86, the latter on 2026-09-06
> > from a throwaway venv carrying `openpyxl`, so the graph is no longer a
> > projection. The projection was right: it emits **11** multi-instrument
> > soloists, Giles and Bradley the tenth and eleventh. The tension stands.

> This section previously read *"There is no build… no dependencies installed, so
> the `.tsx` files do not typecheck yet"*, which had been false since the AWK-22
> scaffolding was wired up. Corrected 2026-08-03. It is the same stale-record
> failure [AWK-24](https://linear.app/awkale/issue/AWK-24/decide-whether-the-new-site-carries-analytics)
> hit from the other direction, and worth a glance whenever this file makes a
> claim about the toolchain: the repo moves faster than its index.
