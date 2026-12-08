/** One turn of the accent wheel. hue-cycle.css declares the same duration. */
export const ACCENT_PERIOD_MS = 80_000

/**
 * Inline in <head>. Ties the wheel to the clock, so a reload, a new tab or the next
 * page shows the colour the last one did instead of starting again at orange.
 */
export const accentScript = `document.documentElement.style.setProperty('--accent-delay','-'+(Date.now()%${ACCENT_PERIOD_MS})+'ms')`
