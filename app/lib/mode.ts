/**
 * Colour theme: follow the OS, with one optional override.
 *
 * The stored value is `light`, `dark` or NOTHING, and nothing means "follow the
 * OS". Nothing is written until the visitor clicks the header toggle, and a click
 * that lands back on the OS theme removes the value again (AWK-105).
 *
 * CSS does the following by itself: `prefers-color-scheme` picks the colours, and
 * `<html data-theme>` overrides it (see scripts/follow-system.ts). So JavaScript has
 * one job before first paint, stamping the override, and one after, changing it.
 * An OS change needs no listener and never touches storage.
 *
 * ADR-0002's `ssr: false` + `prerender` means every visitor gets the same HTML.
 * React must therefore NEVER render `data-theme` onto <html>: the script and
 * `toggleTheme` own it, and a rendered one would be a hydration mismatch.
 */

export type Theme = 'light' | 'dark'

export const MODE_KEY = 'awk-mode'

/**
 * Inlined into <head> of every prerendered page. Must stay small and BLOCKING (no
 * async, defer or module), or a stored override flashes the OS theme first.
 *
 * Only the two real values count. Anything else, including the "system" that the
 * old three-way control stored, is no override.
 */
export const themeScript = `
(function(){
  try {
    var m = localStorage.getItem("${MODE_KEY}");
    if (m === "light" || m === "dark") document.documentElement.setAttribute("data-theme", m);
  } catch (e) {}
})();
`.trim()

const systemTheme = (): Theme => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

/**
 * Switches to the theme the visitor is not seeing, and returns it.
 *
 * "Seeing" is the override on <html> if there is one, else the OS. Reading the
 * page rather than storage keeps the button honest when storage is blocked.
 */
export function toggleTheme(): Theme {
  const root = document.documentElement
  const system = systemTheme()
  const target: Theme = (root.dataset.theme ?? system) === 'dark' ? 'light' : 'dark'
  const override = target === system ? null : target

  if (override) root.dataset.theme = override
  else delete root.dataset.theme

  try {
    if (override) localStorage.setItem(MODE_KEY, override)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }

  return target
}
