import { useState } from 'react'
import { Button } from 'react-aria-components'

import { toggleTheme } from '../lib/mode'

/**
 * The header's theme toggle: one button that offers the theme you are not seeing
 * (AWK-105). It stays a button, not a switch: its name states the action.
 *
 * BOTH directions are rendered and mode-toggle.css shows one. The prerendered
 * HTML is the same for every visitor, so React cannot know which applies, while
 * CSS knows at first paint and keeps up with the OS without a listener. The
 * hidden one is `display: none`, which also drops it from the accessible name.
 *
 * The icon is the theme a click will apply: moon in light, sun in dark.
 */
export function ModeToggle() {
  const [announcement, setAnnouncement] = useState({ text: '', press: 0 })

  const press = () => {
    const text = toggleTheme() === 'dark' ? 'Dark theme on' : 'Light theme on'
    setAnnouncement((last) => ({ text, press: last.press + 1 }))
  }

  return (
    <>
      <Button className="mode-toggle" onPress={press}>
        <span className="mode-toggle-to-dark">
          <Icon>
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
          </Icon>
          <span className="sr-only">Switch to dark theme</span>
        </span>
        <span className="mode-toggle-to-light">
          <Icon>
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
          </Icon>
          <span className="sr-only">Switch to light theme</span>
        </span>
      </Button>

      {/* In the page before it has anything to say, or the first change is not announced.
          The key makes each press a new node, so repeated words are spoken again. */}
      <span role="status" className="sr-only">
        <span key={announcement.press}>{announcement.text}</span>
      </span>
    </>
  )
}

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}
