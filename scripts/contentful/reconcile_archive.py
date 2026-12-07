#!/usr/bin/env python3
"""Reconcile bso-graph.json against the live Contentful space. READ-ONLY. Stdlib only.

    export CONTENTFUL_CMA_TOKEN=cfpat-...        # or ~/.contentful-cma-token
    python3 scripts/contentful/reconcile_archive.py
    python3 scripts/contentful/reconcile_archive.py --json    # machine-readable
    python3 scripts/contentful/reconcile_archive.py --existing SNAPSHOT.json

This script REPORTS. It cannot write: it issues GET requests only, takes no flag
that changes the space, and the code that created, updated and published entries
was deleted in AWK-58 rather than gated (git has it; ADR-0015 has the story).
Contentful is the source of truth for the archive. The spreadsheet is a frozen
baseline this report compares the space against, never an input to it.

It still needs the CMA token, because drafts and ARCHIVED entries are invisible to
the Delivery API and both matter to the comparison.

Every graph entry lands in exactly one bucket, and every bucket is printed by name:

  matched            the graph's entry resolves to a live, unarchived entry
  known divergence   the sheet carries a form the space deliberately corrected:
                     today, a Composer whose firstName holds an arranger
                     ("Modest (orch. by Ravel)"), cleaned by AWK-23. The verbs
                     are read from merge-composers.json, not re-hardcoded here.
  matched-archived   the graph's entry resolves to something the space ARCHIVED
                     (AWK-39's Sullivan and Walton). Not "unchanged": the space
                     retired the record and the sheet still carries it.
  genuinely absent   in the graph, not in the space, and not explained.

Field differences on matched entries are the second half: EXPECTED divergence
(hashed vs hand-authored slugs, "Brooklyn" vs "Brooklyn, NY") is summarised as
counts, and SIGNAL (the sheet's unaccented "Kodaly", a name filed under a prefix)
is printed in full. Anything not recognised as expected is signal by default, so
a new kind of difference surfaces rather than hiding in a count.

The report always exits 0 on a divergence, however large: nothing watches it,
and a known count of two absent entries is not a failure. Missing credentials
or an unreachable API still exit non-zero, because there is nothing to report.

The classification rules are pure functions (classify, classify_conflict) so
reconcile_archive.test.ts can exercise them against a fixture, offline.
"""
import collections
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
SPACE = os.environ.get("CONTENTFUL_SPACE_ID", "3iiyvj5u5c9h")
ENV = os.environ.get("CONTENTFUL_ENVIRONMENT_ID", "master")
LOCALE = os.environ.get("CONTENTFUL_LOCALE", "en-US")
BASE = f"https://api.contentful.com/spaces/{SPACE}/environments/{ENV}"

ORDER = ["season", "orchestra", "hall", "conductor", "composer",
         "soloist", "ensemble", "work", "programItem", "concert"]

# concert.program is deliberately NOT compared: the old flat Work+Soloist array
# the sheet describes was migrated to ProgramItem links, so the two cannot agree.
SKIP_FIELDS = {("concert", "program")}

# field -> True if an array of links. Needed to read a graph id as a link.
LINK_FIELDS = {
    ("work", "composer"): False,
    ("programItem", "work"): False, ("programItem", "composer"): False,
    ("programItem", "soloists"): True,
    ("concert", "season"): False, ("concert", "hall"): False,
    ("concert", "conductor"): False, ("concert", "orchestra"): True,
    ("concert", "program"): True,
}

# ------------------------------------------------------------------ pure rules


def arrangement_verbs(declaration):
    """The verbs merge-composers.json declares, e.g. ["arr.", "orch.", ...].

    Every key of `arrangementTypes` except its prose `note`. Read from data so a
    fifth verb added there is recognised here with no edit to this file."""
    return [k for k in declaration["arrangementTypes"] if k != "note"]


def verb_pattern(verbs):
    """`(arr.`, `( orch.` ... -- the parenthesised marker the sheet writes inside
    a name. Anchored on the open paren so a bare surname never matches."""
    if not verbs:
        raise ValueError("no arrangement verbs declared: refusing to classify")
    return re.compile(r"\(\s*(?:" + "|".join(re.escape(v) for v in verbs) + ")", re.I)


def classify(ctype, record, live, verbs):
    """Graph record + the live entry it resolved to (or None) -> bucket name.

    `live` is None when nothing in the space matched, else a dict carrying
    `archivedAt` (None for a live entry). Pure: no network, no globals."""
    if live is not None:
        return "matched_archived" if live.get("archivedAt") else "matched"
    if ctype == "composer":
        pattern = verb_pattern(verbs)
        if any(pattern.search(str(record.get(k) or "")) for k in ("firstName", "lastName")):
            return "known_divergence"
    return "absent"


def strip_accents(s):
    return "".join(c for c in unicodedata.normalize("NFKD", str(s))
                   if not unicodedata.combining(c))


def norm(s):
    return re.sub(r"[^a-z0-9]+", " ", strip_accents(s).lower()).strip()


def classify_conflict(ctype, field, live_value, sheet_value):
    """One field where the live value was kept and the sheet disagrees.

    Returns (kind, reason): kind is "expected" or "signal". Expected is a short
    allowlist; everything else is signal, so an unforeseen difference is shown."""
    if field == "slug":
        return "expected", "slug: sheet's hashed form vs the hand-authored one (ADR-0008)"
    if field == "location" and isinstance(live_value, str) and isinstance(sheet_value, str):
        a, b = norm(live_value), norm(sheet_value)
        if a != b and (a.startswith(b) or b.startswith(a)):
            return "expected", "location: sheet is a prefix of the space's (Brooklyn vs Brooklyn, NY)"
    if isinstance(live_value, str) and isinstance(sheet_value, str):
        if live_value != sheet_value and strip_accents(live_value) == strip_accents(sheet_value):
            return "signal", "diacritics: the sheet dropped accents the space has"
    if field in ("firstName", "lastName", "sortName"):
        return "signal", "name: the sheet files the name differently"
    return "signal", "unrecognised difference"


def name_key(first, last):
    particles = {"van", "von", "de", "di", "du", "del", "della", "le", "la", "der", "den", "ten"}
    toks = [t for t in norm(f"{first or ''} {last or ''}").split() if t and t not in particles]
    return " ".join(sorted(toks))


SEASON_INSTITUTION = re.compile(r"^([A-Z]{2,})\b")


def season_institution(label):
    """Institution a season belongs to, from its label (AWK-59): an initialism
    prefix names it, an unprefixed `Season 29` is Brooklyn. `number` alone stopped
    identifying a season once the space held two institutions."""
    match = SEASON_INSTITUTION.match(label or "")
    return match.group(1) if match else "BSO"


def match_key(ctype, rec, composer_key_of=None, graph_composers=None):
    """Join key for a record that has no entry id in common with the space.

    `rec` is a flat dict (graph record or live fields already unwrapped)."""
    if ctype in ("composer", "conductor", "soloist"):
        return name_key(rec.get("firstName"), rec.get("lastName"))
    if ctype in ("orchestra", "hall", "ensemble"):
        return norm(rec.get("name") or "")
    if ctype == "season":
        return (season_institution(rec.get("label")), rec.get("number"))
    if ctype == "work":
        cid = rec.get("composer")
        if graph_composers is not None:       # graph side: composer is a graph id
            c = graph_composers.get(cid) if cid else None
            ck = name_key(c.get("firstName"), c.get("lastName")) if c else "anon"
        else:                                  # live side: composer is a link
            ck = composer_key_of.get(cid, "anon") if composer_key_of else "anon"
        return (ck, norm(rec.get("title") or ""))
    if ctype == "concert":
        return rec.get("date")
    return None


def resolve(ctype, gid, rec, live_by_id, live_by_key, claimed, graph_composers):
    """The live entry a graph record corresponds to, or None.

    Deterministic id first: it is the graph's own join. Then the match key, which
    is how the hand-curated entries (different ids) are found; an unarchived entry
    is preferred over an archived one, and an entry is claimed by at most one
    graph record so two same-keyed records cannot both land on it."""
    hit = live_by_id.get(gid)
    if hit is not None and ctype == hit["type"]:
        claimed.add(gid)
        return hit
    key = match_key(ctype, rec, graph_composers=graph_composers)
    if key is None:
        return None
    for cand in live_by_key.get((ctype, key), []):
        if cand["id"] not in claimed:
            claimed.add(cand["id"])
            return cand
    return None


def reconcile(graph, live_entries, declaration):
    """The whole comparison, pure. `live_entries` is a list of
    {type, id, archivedAt, fields} with fields already unwrapped to one locale."""
    verbs = arrangement_verbs(declaration)
    T = graph["types"]
    graph_composers = T.get("composer", {})

    live_by_id = {e["id"]: e for e in live_entries}
    composer_key_of = {e["id"]: name_key(e["fields"].get("firstName"), e["fields"].get("lastName"))
                       for e in live_entries if e["type"] == "composer"}
    live_by_key = collections.defaultdict(list)
    for e in sorted(live_entries, key=lambda e: (bool(e["archivedAt"]), e["id"])):
        k = match_key(e["type"], e["fields"], composer_key_of=composer_key_of)
        if k is not None:
            live_by_key[(e["type"], k)].append(e)

    buckets = {ct: {"matched": [], "known_divergence": [], "matched_archived": [], "absent": []}
               for ct in ORDER}
    resolved = {}                      # graph id -> live entry
    claimed = set()
    for ct in ORDER:
        for gid, rec in T.get(ct, {}).items():
            live = resolve(ct, gid, rec, live_by_id, live_by_key, claimed, graph_composers)
            if live is not None:
                resolved[gid] = live
            bucket = classify(ct, rec, live, verbs)
            buckets[ct][bucket].append({"id": gid, "label": label_of(ct, rec, gid),
                                        "liveId": live["id"] if live else None,
                                        "archivedAt": live["archivedAt"] if live else None})

    def graph_label(gid):
        for ct in ORDER:
            rec = T.get(ct, {}).get(gid)
            if rec:
                return label_of(ct, rec, gid)
        return gid

    def live_label(eid):
        e = live_by_id.get(eid)
        return label_of(e["type"], e["fields"], eid) if e else eid

    expected, signal, fillable = [], [], collections.Counter()
    for ct in ORDER:
        for item in buckets[ct]["matched"]:
            rec, live = T[ct][item["id"]], resolved[item["id"]]
            for k, v in rec.items():
                if v is None or v == [] or (ct, k) in SKIP_FIELDS:
                    continue
                cur = live["fields"].get(k)
                if cur in (None, "", [], {}):
                    fillable[(ct, k)] += 1
                    continue
                sheet = v
                if (ct, k) in LINK_FIELDS:
                    ids = v if isinstance(v, list) else [v]
                    sheet = [graph_label(x) for x in ids]
                    sheet = sheet if LINK_FIELDS[(ct, k)] else sheet[0]
                    cur = describe(cur, live_label)
                if cur != sheet:
                    kind, reason = classify_conflict(ct, k, cur, sheet)
                    row = {"type": ct, "field": k, "id": live["id"], "live": cur,
                           "sheet": sheet, "reason": reason}
                    (expected if kind == "expected" else signal).append(row)
    return {"buckets": buckets, "expected": expected, "signal": signal,
            "fillable": {f"{ct}.{k}": n for (ct, k), n in sorted(fillable.items())}}


def describe(v, live_label):
    if isinstance(v, dict) and "sys" in v:
        return live_label(v["sys"]["id"])
    if isinstance(v, list):
        return [describe(x, live_label) for x in v]
    return v


def label_of(ctype, rec, eid):
    for k in ("title", "name", "label", "abbreviation", "fullName"):
        if rec.get(k):
            return str(rec[k])
    if ctype in ("composer", "conductor", "soloist"):
        parts = [rec.get("firstName"), rec.get("lastName")]
        joined = " ".join(p for p in parts if p)
        if joined:
            return joined
    return rec.get("lastName") or rec.get("date") or eid


# ------------------------------------------------------------------ reading


def read_token():
    """CONTENTFUL_CMA_TOKEN, else --token-file PATH, else ~/.contentful-cma-token.
    A file keeps the token out of shell history and out of this (public) repo."""
    if os.environ.get("CONTENTFUL_CMA_TOKEN"):
        return os.environ["CONTENTFUL_CMA_TOKEN"].strip()
    if "--token-file" in sys.argv:
        return Path(sys.argv[sys.argv.index("--token-file") + 1]).read_text().strip()
    default = Path.home() / ".contentful-cma-token"
    return default.read_text().strip() if default.exists() else None


def get(token, path):
    """GET one CMA page, rate-limited to ~6 req/s, retrying 429 and 5xx. The only
    HTTP verb in this file."""
    url = BASE + path
    for attempt in range(8):
        time.sleep(0.16)
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"}, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(min(float(e.headers.get("X-Contentful-RateLimit-Reset") or 2 ** attempt) + 0.5, 30))
                continue
            if e.code >= 500:
                time.sleep(2 ** attempt)
                continue
            raise RuntimeError(f"GET {url} -> {e.code}: {e.read().decode()[:400]}") from None
        except urllib.error.URLError:
            time.sleep(2 ** attempt)
    raise RuntimeError(f"GET {url}: giving up after retries")


def unwrap(fields):
    return {k: (v.get(LOCALE) if isinstance(v, dict) and LOCALE in v else v)
            for k, v in (fields or {}).items()}


def fetch_live(token):
    """Every entry of every archive type, ARCHIVED ONES INCLUDED -- the CMA
    returns them, and `sys.archivedAt` is how the report tells them apart."""
    out = []
    for ct in ORDER:
        skip = 0
        while True:
            r = get(token, f"/entries?content_type={ct}&limit=100&skip={skip}")
            for it in r["items"]:
                out.append({"type": ct, "id": it["sys"]["id"],
                            "archivedAt": it["sys"].get("archivedAt"),
                            "fields": unwrap(it["fields"])})
            skip += 100
            if skip >= r["total"]:
                break
        print(f"  {ct:12s} read", file=sys.stderr)
    return out


def read_snapshot(path):
    """--existing FILE: {type: [{"id", "archivedAt"?, "fields": {name: value}}]}.
    Lets the rules run, and be tested, without a token or a network."""
    snap = json.loads(Path(path).read_text())
    return [{"type": ct, "id": e["id"], "archivedAt": e.get("archivedAt"),
             "fields": unwrap(e["fields"]) if any(isinstance(v, dict) and LOCALE in v for v in e["fields"].values())
             else e["fields"]}
            for ct, items in snap.items() for e in items]


# ------------------------------------------------------------------ report

BUCKET_TITLES = [
    ("known_divergence", "KNOWN DIVERGENCE -- the sheet carries a form the space deliberately corrected (AWK-23)"),
    ("absent", "GENUINELY ABSENT -- in the sheet, not in the space, and not explained"),
    ("matched_archived", "MATCHED BUT ARCHIVED -- the space retired the record the sheet still carries"),
]


def print_report(result, graph):
    b = result["buckets"]
    print(f"\nspace {SPACE} / env {ENV}    READ-ONLY reconciliation\n")
    print(f"  {'type':12s} {'graph':>6s} {'matched':>8s} {'known':>6s} {'archived':>9s} {'absent':>7s}")
    for ct in ORDER:
        n = sum(len(v) for v in b[ct].values())
        if n:
            print(f"  {ct:12s} {n:6d} {len(b[ct]['matched']):8d} {len(b[ct]['known_divergence']):6d} "
                  f"{len(b[ct]['matched_archived']):9d} {len(b[ct]['absent']):7d}")
    for bucket, title in BUCKET_TITLES:
        rows = [(ct, r) for ct in ORDER for r in b[ct][bucket]]
        print(f"\n--- {title}: {len(rows)}")
        for ct, r in rows:
            extra = f"   archived {r['archivedAt'][:10]} as {r['liveId']}" if bucket == "matched_archived" else ""
            print(f"  {ct:10s} {r['label']}   [{r['id']}]{extra}")

    sig = result["signal"]
    print(f"\n--- CONFLICT SIGNAL ({len(sig)}) -- the space was kept and the sheet disagrees in a way worth reading")
    for r in sorted(sig, key=lambda r: (r["reason"], r["type"], r["id"])):
        print(f"  {r['type']}.{r['field']}  {r['id']}   <{r['reason']}>\n      space: {r['live']!r}\n      sheet: {r['sheet']!r}")
    exp = collections.Counter((r["type"], r["field"], r["reason"]) for r in result["expected"])
    print(f"\n--- CONFLICTS, EXPECTED ({len(result['expected'])}) -- summarised, not listed")
    for (ct, field, reason), n in sorted(exp.items()):
        print(f"  {n:4d}  {ct}.{field}  {reason}")
    if result["fillable"]:
        print("\n--- sheet has a value where the space is empty (nothing is written; the space may simply be ahead)")
        for k, n in result["fillable"].items():
            print(f"  {n:4d}  {k}")
    total = sum(len(v) for ct in ORDER for v in b[ct].values())
    print(f"\n{total} graph entries accounted for; each is in exactly one bucket. Wrote nothing.")


def main():
    args, takes_value, i = sys.argv[1:], {"--existing", "--token-file", "--graph"}, 0
    while i < len(args):
        if args[i] == "--json":
            i += 1
        elif args[i] in takes_value and i + 1 < len(args):
            i += 2
        else:
            sys.exit(f"unrecognised argument {args[i]!r}. This script is read-only and takes only "
                     f"--json, --existing FILE, --graph FILE and --token-file PATH.")
    graph_path = Path(sys.argv[sys.argv.index("--graph") + 1]) if "--graph" in sys.argv else HERE / "bso-graph.json"
    graph = json.loads(graph_path.read_text())
    declaration = json.loads((HERE / "merge-composers.json").read_text())

    if "--existing" in sys.argv:
        live = read_snapshot(sys.argv[sys.argv.index("--existing") + 1])
    else:
        token = read_token()
        if not token:
            sys.exit("CONTENTFUL_CMA_TOKEN is not set (and no ~/.contentful-cma-token). "
                     "The CMA is needed because the CDA cannot see archived entries.")
        print("reading the space...", file=sys.stderr)
        live = fetch_live(token)

    result = reconcile(graph, live, declaration)
    if "--json" in sys.argv:
        print(json.dumps(result, indent=1, ensure_ascii=False))
    else:
        print_report(result, graph)


if __name__ == "__main__":
    main()
