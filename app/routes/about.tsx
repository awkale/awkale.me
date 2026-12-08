import { Link } from 'react-router'

/**
 * /about/ — who the site belongs to. Drafted from the
 * "Alex — portfolio summary" brief.
 *
 * A static page with no loader, like /contact/. Written in the FIRST PERSON on
 * purpose: the brief's pronouns are a placeholder, and first person needs none.
 *
 * Deliberately absent, per the brief's guardrails and until Alex clears them:
 * metrics (none were supplied), coworker names, dv01-internal proposals, the
 * dv01 MCP submission (Alex's role is unconfirmed), and any family detail.
 * Voice: sentence case, active voice, sentences under 25 words.
 */
export default function About() {
  return (
    <main className="px-[var(--gutter)] py-[var(--space-section)]">
      <div className="mx-auto max-w-[var(--width-wide)]">
        <div className="max-w-[var(--width-content)]">
          <h1 className="font-display text-2xl font-semibold tracking-tight">About</h1>

          <div className="mt-4 flex max-w-[60ch] flex-col gap-4 text-base leading-relaxed">
            <p>
              I lead UX at dv01, a structured finance data platform within Fitch Solutions. I manage a small product
              design team and own the design system.
            </p>
            <p>I care about making complex financial data clear, and about building quality into how teams work.</p>
          </div>

          <h2 className="mt-8 font-display text-xl font-semibold tracking-tight">Where I work</h2>
          <div className="mt-2 flex max-w-[60ch] flex-col gap-4 text-base leading-relaxed">
            <p>
              My work sits where design meets front-end architecture. That covers micro-frontend composition, CSS
              isolation, token governance and accessible component patterns.
            </p>
            <p>
              Lately I am looking at how AI-assisted development and design systems fit together. The aim is to keep
              quality steady as engineering moves faster than a small UX team can review.
            </p>
          </div>

          <h2 className="mt-8 font-display text-xl font-semibold tracking-tight">How I work</h2>
          <ul className="mt-2 flex max-w-[60ch] list-disc flex-col gap-2 pl-5 text-base leading-relaxed">
            <li>I build quality into tools and process, so it scales past the UX team.</li>
            <li>I compare options before committing, and I write down why I chose one.</li>
            <li>I prefer a defensible number to an impressive one.</li>
          </ul>

          <h2 className="mt-8 font-display text-xl font-semibold tracking-tight">Outside work</h2>
          <div className="mt-2 flex max-w-[60ch] flex-col gap-4 text-base leading-relaxed">
            <p>
              I play cello in the Brooklyn Symphony Orchestra, and I live in Brooklyn. The{' '}
              <Link to="/concerts/">Performance history</Link> indexes the concerts I have played.
            </p>
          </div>

          <p className="mt-8 max-w-[60ch] text-base leading-relaxed">
            See my <Link to="/projects/">projects</Link>, or <Link to="/contact/">get in touch</Link>.
          </p>
        </div>
      </div>
    </main>
  )
}
