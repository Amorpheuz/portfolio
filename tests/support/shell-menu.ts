import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The Portfolio shell's Menu, addressed the way a visitor meets it.
 *
 * Below 600px the navigation folds behind a Menu button, which is the browser's own
 * disclosure: a `summary` inside a `details`. Browsers expose a `summary` as a button
 * that is expanded or collapsed, but Playwright's role table has no entry for it, so
 * `getByRole('button')` cannot find one. The control is found as the banner's
 * `summary` instead, and what assistive technology is told about it is read from the
 * browser's own accessibility tree by `menuControlState`, rather than assumed from
 * markup. Four specs open the Menu, so how it is found and opened lives here.
 */

export interface ShellMenu {
  /** The Menu button. Hidden where the header has room for its links. */
  control: Locator
  /** The navigation the Menu opens. */
  navigation: Locator
}

export function shellMenu(page: Page): ShellMenu {
  return {
    control: page.getByRole('banner').locator('summary'),
    navigation: page.getByRole('navigation', { name: 'Mobile navigation' })
  }
}

/** Presses the Menu open, and does not return until its links are reachable. */
export async function openShellMenu(page: Page): Promise<ShellMenu> {
  const menu = shellMenu(page)

  await menu.control.click()
  await expect(menu.navigation).toBeVisible()

  return menu
}

export interface AccessibleState {
  role: string
  name: string
  expanded: boolean | undefined
}

/**
 * The Menu button as Chromium presents it to assistive technology: the role, the name
 * it is announced by, and whether it says it is expanded. Nothing on the page sets
 * these, which is the point: they are the browser's own account of a `summary`.
 */
export async function menuControlState(page: Page): Promise<AccessibleState> {
  const session = await page.context().newCDPSession(page)

  try {
    const { result } = await session.send('Runtime.evaluate', { expression: 'document.querySelector(\'header summary\')' })
    const { nodes } = await session.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
    const [node] = nodes

    return {
      role: String(node?.role?.value ?? ''),
      name: String(node?.name?.value ?? ''),
      expanded: node?.properties?.find(property => property.name === 'expanded')?.value.value as boolean | undefined
    }
  } finally {
    await session.detach()
  }
}
