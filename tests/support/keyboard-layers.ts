import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * A Keyboard page's keymap, addressed the way a visitor meets it. The Layer it does not
 * open with is hidden until its tab is pressed, so every spec that asks about that Layer
 * presses the tab from here.
 */
export function keymapOf(page: Page): Locator {
  return page.getByRole('region', { name: 'Keymap', exact: true })
}

/** Presses the Fn tab, and does not return until its Layer is the chosen one. */
export async function openFnLayer(page: Page): Promise<Locator> {
  const keymap = keymapOf(page)

  await keymap.locator('.chavi-tab', { hasText: 'Fn' }).click()
  await expect(keymap.getByRole('radio', { name: 'Fn' })).toBeChecked()

  return keymap
}
