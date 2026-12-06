# Fonts

Self-hosted, per ADR-0004. Not loaded from a third party: the site being replaced
pulled `harfang-pro` from Adobe Fonts via a blocking Typekit script, which cost
an extra DNS and TLS handshake on every page and made the typography depend on a
live subscription. **That subscription has lapsed** — access appears to persist,
which is the worst shape of dependency: it works today, will stop at an unknown
date, and fails silently with no deploy on our side.

**That subscription has lapsed** per the above; the kit still serves, which is the
worst shape of dependency. See the Adobe Fonts section below.

## Adobe Fonts (Futura PT and Harfang Pro)

Loaded from kit `tkq1har` by `<link rel="stylesheet" href="https://use.typekit.net/tkq1har.css">`
in `app/root.tsx`, with a preconnect. Not self-hosted: Adobe Fonts access does not
confer self-hosting rights, and Alex chose the kit over buying licences from
Coppers & Brasses and Monotype/ParaType. The kit serves **Futura PT** (400, 700) as
`futura-pt-1` and **Harfang Pro** (400, 400 italic, 700, 700 italic) as `harfang-pro-1`.
Futura PT is ParaType's face, not Monotype's Futura.

- **Roles.** Futura PT is `--face-display` and `--face-sans`: headings, the masthead,
  nav and controls. Harfang Pro is `--face-serif` and the page's body font.
- **CSP.** `public/_headers` allows `https://use.typekit.net` and `https://p.typekit.net`
  in `style-src` and the former in `font-src`, and nothing else. The old `tkq1har.js`
  script is not loaded, so `script-src` is unchanged.
- **Risk, as before.** The kit's last publish was 2017, and the Adobe subscription behind
  it has lapsed. If it stops serving, the stacks fall back to Futura/Century Gothic
  (sans) and Georgia (serif), and nothing breaks. Check the kit's domain list in the
  Adobe Fonts web project if the faces ever fail on a new host.
- **Weights.** Futura PT has only 400 and 700, so 500 renders as 400 and 600/800 as 700.
- **Diacritics.** The kit serves Adobe's default subset; check that `ř`, `ë` and `ó`
  render once ADR-0007's restored names are in the data.

## Self-hosted (SIL OFL 1.1)

| File | Family | Source | Licence |
| --- | --- | --- | --- |
| `jetbrains-mono-latin-var.woff2` | JetBrains Mono | Google Fonts | OFL 1.1 |

## These are latin-subset builds

The file is the `U+0000-00FF` subset of the variable font — the slice Google Fonts
serves for basic latin. Small (31 KB) and enough for the site today.

**One thing to check before launch.** The archive currently holds exactly one
non-ASCII string across 1,228 composer / work / hall / soloist / conductor
records, because diacritics were never captured: it stores `Dvorak`,
`Saint-Saens`, `Bartok`, `Faure`, `Petroushka`. ADR-0007's IMSLP pass restores
them (`Dvořák`, `Saint-Saëns`, `Bartók`, `Fauré`), and ADR-0008 stores slugs
separately so a name can be corrected without moving a URL.

`ř`, `á`, `ó` and `ë` are **outside** `U+0000-00FF`. So when that pass runs,
re-cut these subsets to cover latin-extended or the restored names will render
in a fallback face. Nothing breaks before then, and nothing about it is visible
in the current data — which is exactly why it is written down here.

## Re-cutting

The originals are variable fonts; these are Google's pre-subset slices. To widen
coverage, pull the `latin-ext` subset alongside `latin` from the same CSS
endpoint and add a second `@font-face` with the matching `unicode-range`, rather
than replacing these — that keeps the common case small.
