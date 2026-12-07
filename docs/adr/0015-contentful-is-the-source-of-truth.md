---
status: accepted
---

# Contentful is the source of truth for the archive; the sheet is a reconciliation baseline

`Wikipedia BSO Archive.xlsx` is a frozen baseline, not an input. The Contentful space
is the archive. `parse_archive.py` turns the sheet into `bso-graph.json`, and
`scripts/contentful/reconcile_archive.py` **reads** both and reports how they differ. **Nothing
in this repo writes the graph into the space**: the importer's create, update and
publish code is deleted, not flag-gated, and so is its `import-state.json` resume file.

Decided 2026-09-21 and built under
[AWK-58](https://linear.app/awkale/issue/AWK-58). It supersedes the "re-import" that
[ADR-0005](0005-composer-identity-and-arrangements.md) left open and
[ADR-0006](0006-performance-history-content-model.md) assumed.

## Why

Two facts, neither of which was visible when the importer was written.

**The sheet has one commit, ever** — the move into this repo. It has never been edited
here, so the graph is a pure function of a frozen input. The space has run ahead of it
continuously: AWK-57, AWK-64 and AWK-82 hand-authored concerts from five institutions
the sheet will never hold, on top of AWK-23's composer merge, AWK-39's honorifics and
AWK-37's periods and forms. **A re-import can only push stale data into a space that is
ahead of it.** A live run on 2026-09-21 would have created 26 arranger-contaminated
Composers, 1 Hall and 1 Work, undoing part of AWK-23, and nothing in the repo said so.

**In practice the importer was a report.** It was used exactly twice in the month
before this decision, 2026-09-06 and 2026-09-21, both times as `--dry-run`.

## What this keeps

**The diff, classified.** `reconcile_archive.py` reports every difference in one of
three named buckets — **known divergence** (the sheet carries a form the space
deliberately corrected: an arranger inside `firstName`, using the verbs
`merge-composers.json` declares), **genuinely absent**, and **matched but archived**
(the graph's id resolves to an entry the space retired, which the old plan counted as
*unchanged*). Field disagreements on matched entries are split into expected
divergence (hashed vs hand-authored slugs, `Brooklyn` vs `Brooklyn, NY`) and signal
(the sheet's unaccented `Kodaly`, a name filed under its prefix). It always exits 0 on
divergence; it cannot write.

**`bso-graph.json`, committed.** It is the baseline the report compares against, and a
baseline that exists on one laptop is not one. Regenerate it with `parse_archive.py`;
never edit it by hand.

## What this rejects

**Teaching `parse_archive.py` the ADR-0005 rules** (the ticket's option 1). The graph's
defining property is that it is a faithful parse of the sheet, and the sheet really does
say `Modest (orch. by Ravel) Mussorgsky`. Cleaning it would make the graph a better
mirror of Contentful and a worse mirror of its source, and with the write path gone,
being a faithful mirror of the source is its entire job. `parse_archive.py` is unchanged.

**Guarding the importer** (option 2). A guard is a gate on a capability nobody needs.
Deleting the code is stronger than a sticker on it.

## Consequences

**There is no reproducible build of the space from source, and there will not be.** The
space is edited in the web app and by the declaration-plus-applier scripts in
`scripts/contentful/`, each of which says what it wrote. Git history keeps the importer
for anyone who needs to read how the first load was done.

**The 26 contaminated Composers are expected divergence, not a to-do.** The report names
them every run. Acting on any of them — fixing, deleting, or adding the genuinely absent
Hall and Work — is separate work and is Alex's to run.

`merge-composers.json`'s `scopeGuard` re-derivation is
[AWK-90](https://linear.app/awkale/issue/AWK-90), not this record.
