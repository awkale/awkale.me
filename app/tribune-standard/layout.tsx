/**
 * The frame every page of the old Tribune Standard site shares.
 *
 * These pages are NOT part of this site's design: they keep the 2011-2014 markup,
 * class names and stylesheet so they look as they did, and they ship as whole
 * HTML documents with no React on the client. Nothing here reads app/tokens.css.
 */
import type { ReactNode } from 'react'

import credits from './data/credits.json'
import seasons from './data/seasons.json'

export type PageFrame = {
  /** The served file, relative to the site's root: `press.html`, `ss2012/look01.html`. */
  file: string
  title: string
  keywords: string
  /** Index into data/credits.json: the footer names a different crew each season. */
  credits: number
  head?: ReactNode
  children: ReactNode
}

const NAV = [
  ['ourstory.html', 'OUR STORY'],
  ['stores.html', 'STORES'],
  ['collaborations.html', 'COLLABORATIONS'],
  ['press.html', 'PRESS'],
  ['contact.html', 'CONTACT'],
] as const

const DESCRIPTION = 'Tribune Standard strikes a balance between utilitarian design and crafted flourishes. '

const FACEBOOK = 'http://www.facebook.com/home.php#!/tribunestandard?utm_source=website&utm_medium=link&utm_campaign=fb'

/**
 * The addresses stay entity-encoded in the served HTML, as the original had them,
 * to slow down address harvesters. React would write them out in the clear.
 */
export function mailLink(user: 'info' | 'press' | 'sales', label: string, title?: string): { __html: string } {
  const encoded = [...`mailto:${user}@tribunestandard.com`].map((c) => `&#${c.codePointAt(0)};`).join('')
  const titleAttribute = title ? ` title="${title}"` : ''

  return { __html: `<a href="${encoded}"${titleAttribute}>${label}</a>` }
}

/** `../` from a page inside a season or `collections/`, nothing from the root. */
export function rootOf(file: string): string {
  return file.includes('/') ? '../' : ''
}

function Collections({ root }: { root: string }) {
  return (
    <ul>
      {seasons.map((season) => (
        <li key={season.slug}>
          <a href={`${root}collections/${season.slug}.html`} title={season.name}>
            {season.name}
          </a>
        </li>
      ))}
    </ul>
  )
}

function Header({ file, root }: { file: string; root: string }) {
  return (
    <header>
      {/* The contact page sat one line lower than the rest. */}
      {file === 'contact.html' && <br />}
      <hr />
      <h6>We live in a new world. We are looking at things differently, thinking about everything in a new way.</h6>
      <hr />
      <div className="span-14 prepend-5 append-5 last logo">
        <a href={`${root}index.html`} title="Tribune Standard Homepage">
          <img src={`${root}assets/images/logoheader.png`} alt="Tribune Standard" />
        </a>
      </div>
      <hr />
      <nav className="span-24 last">
        <ul>
          <li>
            {/* Only opens its menu on hover, as the original did. */}
            {/* oxlint-disable-next-line jsx-a11y/anchor-is-valid */}
            <a href="#" title="COLLECTIONS">
              COLLECTIONS
            </a>
            <Collections root={root} />
          </li>
          {NAV.map(([page, label]) => (
            <li key={page}>
              {page === file ? (
                label
              ) : (
                <a href={`${root}${page}`} title={label}>
                  {label}
                </a>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <hr className="thick" />
    </header>
  )
}

function Footer({ root, creditSet }: { root: string; creditSet: number }) {
  return (
    <>
      <hr className="thick" />
      <footer className="span-24 footer last">
        <div className="span-18">
          <ul className="dropdown dropdown-horizontal">
            <li>
              <a href={`${root}index.html`} title="HOMEPAGE">
                HOME
              </a>
            </li>
            <li>
              {/* Only opens its menu on hover, as the original did. */}
              {/* oxlint-disable-next-line jsx-a11y/anchor-is-valid */}
              <a href="#" title="COLLECTIONS">
                COLLECTIONS
              </a>
              <Collections root={root} />
            </li>
            {NAV.map(([page, label]) => (
              <li key={page}>
                <a href={`${root}${page}`} title={label}>
                  {label}
                </a>
              </li>
            ))}
            <li className="dir">
              {/* Only opens its menu on hover, as the original did. */}
              {/* oxlint-disable-next-line jsx-a11y/anchor-is-valid */}
              <a href="#" title="CREDITS">
                CREDITS
              </a>
              <ul>
                {credits[creditSet]!.map((credit) => (
                  <li key={`${credit.text}${'link' in credit ? credit.link?.href : ''}`}>
                    {credit.text}
                    {'link' in credit && credit.link && (
                      <>
                        {credit.text && ' '}
                        <a href={credit.link.href} title={credit.link.title} target="_blank" rel="noreferrer">
                          {credit.link.label}
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </li>
            <li>
              <a target="_blank" rel="noreferrer" href={FACEBOOK} title="Tribune Standard Facebook">
                <img src={`${root}assets/images/f_logo.png`} alt="Facebook" />
              </a>
            </li>
          </ul>
        </div>
        <div className="span-6 credit last">
          <span dangerouslySetInnerHTML={mailLink('info', 'info {at} tribunestandard.com')} />
          <br />
          Site created by{' '}
          <a target="_blank" rel="noreferrer" href="http://awkale.me/" title="Alex Kale">
            Alex Kale
          </a>
          <br />
        </div>
      </footer>
    </>
  )
}

export function Page({ file, title, keywords, credits: creditSet, head, children }: PageFrame) {
  const root = rootOf(file)

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>{title}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta name="keywords" content={keywords} />
        <link rel="icon" href={`${root}assets/images/favicon.ico`} type="image/x-icon" />
        <link rel="stylesheet" href={`${root}assets/css/blueprint/screen.css`} media="screen, projection" />
        <link rel="stylesheet" href={`${root}assets/css/blueprint/print.css`} media="print" />
        <link rel="stylesheet" href={`${root}assets/css/tribunestandard.css`} media="screen" />
        {head}
      </head>
      <body>
        <div className="container">
          <Header file={file} root={root} />
          {children}
          <Footer root={root} creditSet={creditSet} />
        </div>
      </body>
    </html>
  )
}
