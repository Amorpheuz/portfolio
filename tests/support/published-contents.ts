import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The Contents rail of a Published detail, addressed the way a visitor meets it.
 *
 * Below 920px the rail folds into a disclosure: its entries are rendered but hidden,
 * so neither the keyboard nor an accessibility checker can reach one until the reader
 * presses the button. That makes the opened rail a Rendered surface of its own, and
 * three specs open it — the accessibility gate, the keyboard traversal, and the
 * evidence pass. What they share is how it is opened and what it is called, so that
 * lives here rather than being spelled, with its id, once per spec.
 */

/** The list's own id, which is also what the disclosure's button names. */
export const contentsListId = 'published-contents-list'

export interface ContentsRail {
  /** The navigation landmark, at either width. */
  rail: Locator
  /** The button the folded rail presents; absent where the margin has room for a list. */
  toggle: Locator
  list: Locator
  entries: Locator
}

export function contentsRail(page: Page): ContentsRail {
  const rail = page.getByRole('navigation', { name: 'Contents' })
  const list = page.locator(`#${contentsListId}`)

  return { rail, toggle: page.getByRole('button', { name: 'Contents' }), list, entries: list.getByRole('link') }
}

/** Presses the folded rail open, and does not return until its entries are reachable. */
export async function openContentsRail(page: Page): Promise<ContentsRail> {
  const contents = contentsRail(page)

  await contents.toggle.click()
  await expect(contents.list).toBeVisible()

  return contents
}
