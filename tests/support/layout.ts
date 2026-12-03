import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * What a spec needs to ask where something is on the page, and what colour it was
 * painted in.
 *
 * Both questions are asked by every spec that checks the design rather than the
 * content, and both have one right answer: a box that failed to measure is a missing
 * element rather than a layout result, and a token resolves to whatever the page
 * resolves it to in the mode it is in. They live here so the answer cannot differ
 * between the spec that measures Home and the spec that measures the Missing route.
 */

/** Layout arithmetic in CSS pixels, which are fractional; a pixel either way is the same place. */
export const subpixelTolerance = 1

/**
 * How far the reading column starts from the frame's left edge on the full frame: the
 * 200px hanging margin and the 48px gutter. Below 920px the margin folds and the
 * column starts at the frame itself, so a spec that measures a folded page adds
 * nothing.
 */
export const readingColumnOffset = 200 + 48

export async function box(locator: Locator) {
  const measured = await locator.boundingBox()
  expect(measured, 'the element is rendered').not.toBeNull()
  return measured!
}

/** The colour a theme token resolves to on the page as it stands, read from a probe the page paints. */
export async function tokenColor(page: Page, token: string): Promise<string> {
  return await page.evaluate((name) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${name})`
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, token)
}

/**
 * How far a document's content reaches past the width it was given, which is what a
 * visitor scrolling sideways is finding.
 *
 * `scrollWidth` and `clientWidth` are integers, so there is no subpixel tolerance to
 * allow here: a pixel of overflow is a pixel a visitor can scroll to.
 */
export async function sidewaysOverflow(page: Page): Promise<number> {
  return await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth)
}
