import { box, readingColumnOffset, subpixelTolerance, tokenColor } from '../support/layout'
import { missingRouteSurface } from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'

/**
 * The Missing route as the design system's Build handoff lays it out: the site name as
 * its only header, "Page not found" as the page's one large line, "Error 404" in the
 * margin, and the message and the way home in the reading column.
 *
 * What the response itself promises — the genuine 404, the fixed title, the crawler
 * protection and the absence of competing metadata — is asserted in
 * `public-routes.spec.ts`, and its landmarks and keyboard order in
 * `rendered-structure.spec.ts`. This file is about what the page looks like, which is
 * the half of it the rebuild changed.
 */

test.use({ pageArchitecture: missingRouteSurface.architecture })

test('opens on the site name and says what happened once', async ({ page }) => {
  await page.goto(missingRouteSurface.route)

  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'Yash Dave' })).toHaveAttribute('href', '/')

  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  await expect(main.getByText('Error 404')).toBeVisible()
  await expect(main.getByText('That URL does not point to a page, project, post, or document on this site.')).toBeVisible()
  await expect(main.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/')
})

// The design keeps the page to type: no status badge, no card and no buttons.
test('carries no image, badge or button', async ({ page }) => {
  await page.goto(missingRouteSurface.route)

  await expect(page.getByRole('img')).toHaveCount(0)
  await expect(page.getByRole('button')).toHaveCount(0)
})

test('sets the one line across the frame with the code in the margin at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(missingRouteSurface.route)

  const main = page.getByRole('main')
  const frame = await box(main)
  const column = frame.x + readingColumnOffset

  const title = main.getByRole('heading', { level: 1 })
  const titleBox = await box(title)
  expect(titleBox.x).toBeCloseTo(frame.x, 0)
  expect(titleBox.width).toBeCloseTo(frame.width, 0)
  await expect(title).toHaveCSS('font-size', '44px')

  const status = await box(main.getByText('Error 404'))
  expect(status.x, 'the code names the page from the margin').toBeCloseTo(frame.x, 0)
  expect(status.y, 'the code sits under the title, not beside it').toBeGreaterThanOrEqual(titleBox.y + titleBox.height - subpixelTolerance)

  for (const line of [main.getByText('That URL does not'), main.getByRole('link', { name: 'Back to Home' })]) {
    expect((await box(line)).x, 'the reading column').toBeCloseTo(column, 0)
  }
})

test('folds the margin away at 768px, setting the code above the message', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto(missingRouteSurface.route)

  const main = page.getByRole('main')
  const frame = await box(main)
  await expect(main.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '28px')

  const status = await box(main.getByText('Error 404'))
  const message = await box(main.getByText('That URL does not'))

  expect(status.x).toBeCloseTo(frame.x, 0)
  expect(message.x).toBeCloseTo(frame.x, 0)
  expect(message.y).toBeGreaterThanOrEqual(status.y + status.height - subpixelTolerance)
  expect((await box(main.getByRole('link', { name: 'Back to Home' }))).x).toBeCloseTo(frame.x, 0)
})

/**
 * The way home stands the design system's `space-32` under the message at every width,
 * the distance the full frame has always set, so folding the margin changes where it
 * sits but not how far it stands off the message.
 */
for (const width of [1280, 768, 390]) {
  test(`stands the way home space-32 under the message at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(missingRouteSurface.route)

    const main = page.getByRole('main')
    const message = await box(main.getByText('That URL does not'))
    const back = await box(main.getByRole('link', { name: 'Back to Home' }))
    expect(back.y - (message.y + message.height), 'space-32 from the message to the way home').toBeCloseTo(32, 0)
  })
}

// Both ways home are pressed rather than tabbed to on a phone, so both are targets.
test('gives each way home a 44px target below 600px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(missingRouteSurface.route)

  for (const name of ['Yash Dave', 'Back to Home']) {
    expect((await box(page.getByRole('link', { name }))).height, name).toBeGreaterThanOrEqual(44)
  }
})

/**
 * The Missing route is outside the shell, so it is also outside every other surface's
 * proof that the palette reaches the page. It carries no colour-mode button of its own
 * — the choice a visitor made elsewhere, or their system setting, is what decides.
 */
for (const scheme of ['light', 'dark'] as const) {
  test(`paints the ${scheme} palette on the page it fills`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto(missingRouteSurface.route)

    await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`))

    const painted = await page.locator('body').evaluate((element) => {
      const style = getComputedStyle(element)
      return { background: style.backgroundColor, foreground: style.color }
    })

    expect(painted.background).toBe(await tokenColor(page, '--surface'))
    expect(painted.foreground).toBe(await tokenColor(page, '--ink'))

    // The page's own type, not only the ground it sits on: the line is the darkest
    // ink of the mode and the code the quietest, in the mode the visitor arrived in.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('color', await tokenColor(page, '--ink'))
    await expect(page.getByText('Error 404')).toHaveCSS('color', await tokenColor(page, '--ink-subtle'))
  })
}
