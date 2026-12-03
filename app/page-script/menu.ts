/**
 * The Menu is the browser's own disclosure, so it opens, closes, swaps its label and
 * says whether it is expanded with no script at all. This adds the one thing `details`
 * does not do itself: Escape closes it, wherever focus has gone, and hands focus back
 * to its button.
 *
 * Following one of its links is a full page load, which arrives with the Menu closed.
 * Coming back is not always: a page restored from the back-forward cache returns
 * exactly as it was left, open Menu included, so it is closed again on the way back in.
 */
export function enhanceMenu(): void {
  const menu = document.querySelector<HTMLDetailsElement>('[data-menu]')

  if (!menu) {
    return
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false
      menu.querySelector('summary')?.focus()
    }
  })

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      menu.open = false
    }
  })
}
