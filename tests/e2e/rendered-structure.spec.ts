import { sidewaysOverflow, tokenColor } from '../support/layout'
import { contentsRail } from '../support/published-contents'
import { menuControlState, shellMenu } from '../support/shell-menu'
import {
  contentsRailSurface,
  evidenceViewports,
  foldedViewports,
  missingRouteSurface,
  narrowestViewport,
  primaryNavigationLabels,
  primaryNavigationNames,
  renderedSurfaces,
  widestViewport
} from '../support/page-architectures'
import {
  countTabbableElements,
  focusedDescription,
  stopsOutOfOrder,
  stopsWithoutIndicator,
  tabThrough
} from '../support/keyboard-traversal'
import { expect, test } from '../support/rendered-page'
import type { EvidenceViewport, RenderedSurface } from '../support/page-architectures'
import type { Page } from '@playwright/test'

/**
 * Whether each distinct page architecture is usable rather than merely correct: the
 * landmarks a screen reader navigates by, the order a keyboard visitor moves through,
 * whether they can see where they are, and whether the links they find actually lead
 * somewhere.
 *
 * Every question is asked of the served preview through a real browser, because all of
 * them are properties of the composed document rather than of any component. The
 * responsive half of the same gate — overflow, media fitting, and the captured
 * evidence — is asked in `responsive-evidence.spec.ts`.
 *
 * Landmarks and the keyboard are asked at all three agreed widths rather than at one.
 * The shell folds its navigation behind a Menu button below 600px, so 360px presents a
 * different set of controls in a different order from 768px and 1440px, and 768px sits
 * inside the folded single-column frame — a keyboard result from the widest width would
 * say nothing about either of the other two.
 */

async function expectPortfolioShellLandmarks(page: Page, viewport: EvidenceViewport): Promise<void> {
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(page.getByRole('contentinfo')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Contact and social links' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toHaveCount(1)

  // The shell owns the primary navigation at every width; what changes is whether it
  // presents it directly or behind the menu button. Asserting which one applies here
  // is what keeps 768px from being assumed to behave like either neighbour.
  if (viewport.collapsesNavigation) {
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeHidden()
    await expect(shellMenu(page).control).toBeVisible()
    return
  }

  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible()
  await expect(shellMenu(page).control).toBeHidden()
}

async function expectSelfContainedLandmarks(page: Page): Promise<void> {
  // The recorded deviation, asserted rather than assumed: the Missing route supplies
  // its own main-content landmark and its own header, and nothing else the shell owns,
  // so it is verified as its own architecture instead of inheriting a shell result.
  // The header is the site name alone — a way home, not a second navigation.
  const header = page.getByRole('banner')
  await expect(header.getByRole('link')).toHaveText(['Yash Dave'])
  await expect(header.getByRole('link')).toHaveAttribute('href', '/')

  await expect(page.getByRole('contentinfo')).toHaveCount(0)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toHaveCount(0)
  await expect(shellMenu(page).control).toHaveCount(0)
}

/**
 * The narrowest width anything on this site is asked to fit — narrower than the
 * narrowest agreed evidence width, because a visitor on the smallest phone still in use
 * is not an evidence decision.
 */
const narrowestSupportedWidth = 320

/**
 * That the ring around the control the keyboard has reached is the Accent.
 *
 * The traversals cannot say this. They compare how a control is painted before and
 * after focus, so a grey ring drawn by the framework satisfies every one of them. What
 * makes the ring this site's is its colour, and which declaration wins is settled in
 * the rendered cascade rather than in the stylesheet — the framework declares its own
 * primary token in an inline head style, which is why the prose-link colour is measured
 * in a browser too.
 *
 * The stops are counted from the top of the document, so the controls read are the ones
 * every visitor meets first, and they cover both kinds the one ring rule names: links
 * and buttons.
 */
async function expectAccentRing(page: Page, route: string, colorScheme: 'light' | 'dark', stops = 3): Promise<void> {
  await page.emulateMedia({ colorScheme })
  await page.setViewportSize({ width: widestViewport.width, height: widestViewport.height })
  await page.goto(route)
  await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /\bdark\b/ : /\blight\b/)

  const accent = await tokenColor(page, '--accent')
  const rings: string[] = []

  for (let stop = 0; stop < stops; stop++) {
    await page.keyboard.press('Tab')
    rings.push(await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!)
      return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
    }))
  }

  expect(rings).toEqual(Array.from({ length: stops }, () => `solid 2px ${accent}`))
}

async function open(page: Page, surface: RenderedSurface, viewport: EvidenceViewport): Promise<void> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  await page.goto(surface.route)
}

for (const surface of renderedSurfaces) {
  test.describe(surface.name, () => {
    test.use({ pageArchitecture: surface.architecture })

    for (const viewport of evidenceViewports) {
      test(`presents the landmark structure its architecture promises at ${viewport.name}`, async ({ page }) => {
        await open(page, surface, viewport)

        // Every architecture owns a main-content landmark and exactly one document
        // heading, whether or not the shell supplied them. Those are what a screen
        // reader needs to reach the content at all, so no architecture may skip them.
        await expect(page.locator('main#main-content')).toHaveCount(1)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)

        await (surface.architecture.portfolioShell
          ? expectPortfolioShellLandmarks(page, viewport)
          : expectSelfContainedLandmarks(page))
      })

      /**
       * Tab order and reading order are the same question asked twice. Pressing Tab as
       * many times as there are reachable elements must visit every one of them exactly
       * once, in document order — if focus jumped backwards or skipped an element, the
       * traversal runs out of stops early and the count no longer matches.
       */
      test(`takes the keyboard through every reachable element in reading order, always visibly, at ${viewport.name}`, async ({ page }) => {
        await open(page, surface, viewport)

        const reachable = await countTabbableElements(page)
        expect(reachable, `${surface.name} offers the keyboard something to reach`).toBeGreaterThan(0)

        const traversal = await tabThrough(page, reachable)

        expect(stopsOutOfOrder(traversal), 'stops that focus reached out of document order').toEqual([])
        expect(stopsWithoutIndicator(traversal), 'stops that focus reached without a visible indicator').toEqual([])
      })
    }

    /**
     * A heading level that jumps leaves a screen reader user with a section that
     * appears to belong to a parent that was never announced. The accessibility gate
     * deliberately runs the agreed standard and no more, and axe files this rule under
     * best practice rather than WCAG — but this issue names reading order as something
     * to verify in its own right, so it is checked here rather than by widening that
     * gate into the audit the specification defers.
     */
    test('nests its headings without skipping a level', async ({ page }) => {
      await open(page, surface, widestViewport)

      const levels = await page.locator('h1, h2, h3, h4, h5, h6')
        .evaluateAll(headings => headings.map(heading => Number(heading.tagName.slice(1))))

      expect(levels[0], 'the document opens on its own heading').toBe(1)
      for (const [index, level] of levels.entries()) {
        expect(level - (levels[index - 1] ?? level), `heading ${index + 1} of ${surface.name}`).toBeLessThanOrEqual(1)
      }
    })

    /**
     * Every link the rendered document offers to its own origin has to lead somewhere,
     * directly. A redirect here would mean an internal link pointing at a Legacy alias
     * rather than at the Canonical URL it should have been written with.
     */
    test('offers only internal links that reach their Canonical URL directly', async ({ page, request }) => {
      await open(page, surface, widestViewport)

      const internalPaths = new Set(await page.locator('a[href^="/"]')
        .evaluateAll(links => links.map(link => link.getAttribute('href')!)))

      // Every surface links somewhere within the site: a shell surface through the
      // primary navigation, and the Missing route through the two ways home it writes
      // itself. An empty set would mean the check found nothing rather than that there
      // was nothing to find.
      expect(internalPaths.size, `${surface.name} links somewhere within the site`).toBeGreaterThan(0)

      for (const path of internalPaths) {
        const response = await request.get(path, { maxRedirects: 0 })
        expect(response.status(), `${surface.name} links to ${path}`).toBe(200)
      }
    })
  })
}

test.describe('the Portfolio shell', () => {
  test('hands the keyboard straight to the content it skipped to', async ({ page }) => {
    await page.setViewportSize({ width: widestViewport.width, height: widestViewport.height })
    await page.goto('/')

    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skipLink, 'the skip link is the first thing a keyboard visitor meets').toBeFocused()

    // It is fixed and translated out of view until focused, so being reachable is only
    // half of it — a visitor has to be able to see the thing they are about to press.
    await expect(skipLink).toBeInViewport()

    await page.keyboard.press('Enter')
    expect(await focusedDescription(page)).toBe('main#main-content')
  })

  /**
   * The Menu is a disclosure, not a dialog: it opens below the header and pushes the
   * page down rather than covering it, so nothing behind it is hidden or trapped. It is
   * the browser's own disclosure, so what assistive technology hears about it — a
   * button, its name, whether it is expanded — is read from Chromium's accessibility
   * tree rather than from attributes the page might forget to keep in step.
   */
  test('collapses its navigation behind a Menu button the keyboard can open, use, and dismiss', async ({ page }) => {
    await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
    await page.goto('/posts')

    const { control, navigation } = shellMenu(page)
    const colorModeButton = page.getByRole('button', { name: /^Switch to (dark|light) mode$/ })
    expect(await menuControlState(page)).toEqual({ role: 'DisclosureTriangle', name: 'Menu', expanded: false })
    await expect(navigation).toBeHidden()
    const closedRow = [(await colorModeButton.boundingBox())!, (await control.boundingBox())!]

    await control.focus()
    await page.keyboard.press('Enter')

    expect(await menuControlState(page)).toEqual({ role: 'DisclosureTriangle', name: 'Close', expanded: true })
    await expect(navigation).toBeVisible()

    // Opening it changes the button's label and nothing else on the header's row: the
    // button is as wide as its wider label, so the colour-mode button beside it stays put.
    expect([(await colorModeButton.boundingBox())!, (await control.boundingBox())!]).toEqual(closedRow)

    // The same hierarchy, not a reduced one: a narrow visitor is offered every
    // destination a wide one is, Resume included.
    await expect(navigation.getByRole('link').allTextContents()).resolves.toEqual(primaryNavigationLabels)

    // The current section is marked, and in the open menu the mark is the Accent.
    const current = navigation.locator('[aria-current="page"]')
    await expect(current).toHaveText('Posts')
    const [currentColor, accentColor] = await current.evaluate((link) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--accent)'
      document.body.append(probe)
      const colors = [getComputedStyle(link).color, getComputedStyle(probe).color]
      probe.remove()
      return colors
    })
    expect(currentColor).toBe(accentColor)

    // Pushed, not overlaid: the page starts below the open menu.
    const menuBox = (await navigation.boundingBox())!
    expect((await page.locator('main#main-content').boundingBox())!.y).toBeGreaterThanOrEqual(menuBox.y + menuBox.height)

    // Dismissing has to return the keyboard where it came from, or a visitor who
    // changes their mind is stranded at the top of the document.
    await navigation.getByRole('link', { name: 'About' }).focus()
    await page.keyboard.press('Escape')
    await expect(navigation).toBeHidden()
    await expect(control).toBeFocused()
    expect(await menuControlState(page)).toMatchObject({ name: 'Menu', expanded: false })

    // And the destinations have to be reachable from the keyboard alone, not merely
    // present: reopening and pressing a link must navigate, and the menu closes behind it.
    await page.keyboard.press('Enter')
    await navigation.getByRole('link', { name: 'Projects' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/projects$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
    await expect(navigation).toBeHidden()
  })

  /**
   * The reason the Menu is a native disclosure: a phone visitor can reach every page
   * from the moment the header is painted, not from the moment the bundle has hydrated
   * it. Asked with scripts switched off, which is the page as it stands before then.
   */
  test('opens the Menu and follows its links before any script has run', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      viewport: { width: narrowestViewport.width, height: narrowestViewport.height }
    })
    const page = await context.newPage()
    await page.goto('/')

    const { control, navigation } = shellMenu(page)
    await control.click()
    await expect(navigation).toBeVisible()
    expect(await menuControlState(page)).toEqual({ role: 'DisclosureTriangle', name: 'Close', expanded: true })

    await navigation.getByRole('link', { name: 'About' }).click()
    await expect(page).toHaveURL(/\/about$/)
    await expect(navigation).toBeHidden()

    await context.close()
  })

  /**
   * The open Menu is its own rendered surface: no URL reaches it, and it adds five
   * stops to the keyboard's route through the page. It is traversed like any other.
   */
  test('takes the keyboard through the open Menu in reading order, always visibly', async ({ page }) => {
    await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
    await page.goto('/')

    // The visitor reaches the button the way a keyboard does, past the skip link, the
    // site name and the colour-mode button, and opens it where they stand.
    const ahead = await tabThrough(page, 4)
    expect(ahead.map(stop => stop.description)).toEqual([
      'a "Skip to main content"',
      'a "Yash Dave"',
      'button "Switch to dark mode"',
      'summary "Menu"'
    ])
    await shellMenu(page).control.focus()
    await page.keyboard.press('Enter')

    const reachable = await countTabbableElements(page)
    const traversal = await tabThrough(page, reachable - ahead.length)

    // A stop is described by its label where it has one, so the resume by its whole name.
    expect(traversal.slice(0, primaryNavigationNames.length).map(stop => stop.description),
      'the open Menu comes straight after its button').toEqual(primaryNavigationNames.map(name => `a "${name}"`))

    expect(stopsOutOfOrder(traversal), 'stops that focus reached out of document order').toEqual([])
    expect(stopsWithoutIndicator(traversal), 'stops that focus reached without a visible indicator').toEqual([])
  })

  test('closes the open Menu on Escape wherever focus has gone', async ({ page }) => {
    await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
    await page.goto('/uses')

    const { control, navigation } = shellMenu(page)
    await control.click()
    await page.locator('main a[href]').first().focus()
    await page.keyboard.press('Escape')

    await expect(navigation).toBeHidden()
    await expect(control).toBeFocused()
  })

  /**
   * The frame is 872px wide; below 920px it folds to one centred column of at most
   * 624px, and below 600px that column keeps a 20px gutter. The header, the page and
   * the footer all hold to it, and the header stays one row down to where it collapses.
   */
  for (const [width, frame] of [[1440, 872], [919, 624], [768, 624], [600, 624], [360, 624]] as const) {
    test(`holds the header, page and footer to a frame of at most ${frame}px at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/uses')

      // The page reserves a stable scrollbar gutter, so the frame is centred in the
      // width the body is given rather than in the viewport's.
      const available = await page.evaluate(() => document.body.getBoundingClientRect().width)
      for (const region of [page.getByRole('banner'), page.locator('main#main-content'), page.getByRole('contentinfo')]) {
        const box = (await region.boundingBox())!
        expect(box.width).toBeCloseTo(Math.min(frame, available - 40), 0)
        expect(box.x).toBeCloseTo((available - box.width) / 2, 0)
      }

      const bar = (await page.getByRole('banner').boundingBox())!
      expect(bar.height, 'the header keeps to one row').toBe(width < 600 ? 56 : 72)
    })
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`rings the control the keyboard has reached in the Accent in ${colorScheme} mode`, async ({ page }) => {
      await expectAccentRing(page, '/', colorScheme)
    })
  }

  test(`never scrolls sideways at ${narrowestSupportedWidth}px`, async ({ page }) => {
    await page.setViewportSize({ width: narrowestSupportedWidth, height: 800 })

    for (const surface of renderedSurfaces.filter(candidate => candidate.architecture.portfolioShell)) {
      await page.goto(surface.route)
      expect(await sidewaysOverflow(page), surface.name).toBeLessThanOrEqual(0)
    }
  })
})

/**
 * The frame a Published detail folds into where the margin has gone, and the Contents
 * rail that folds with it.
 *
 * 768px is the agreed width that lands inside that fold while the shell still shows its
 * navigation in full, so it is the one width where neither neighbour's result applies:
 * 1440px keeps the margin beside the text, and 360px collapses the navigation on top of
 * the same fold.
 */
test.describe('the folded reading frame', () => {
  test.use({ pageArchitecture: contentsRailSurface.architecture })

  const foldedViewport = foldedViewports.find(viewport => !viewport.collapsesNavigation)!

  test(`sets the margin above the text in one column at ${foldedViewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: foldedViewport.width, height: foldedViewport.height })
    await page.goto(contentsRailSurface.route)

    const margin = (await page.locator('.published-margin').boundingBox())!
    const body = (await page.locator('.published-body').boundingBox())!

    // One column means both start at the same edge and neither sits beside the other:
    // a two-column frame would leave the margin narrower and level with the text.
    expect(margin.x, 'the margin and the text share a column').toBeCloseTo(body.x, 0)
    expect(margin.width).toBeCloseTo(body.width, 0)
    expect(margin.y + margin.height, 'the margin ends before the text begins').toBeLessThanOrEqual(body.y)

    // And the rail inside it is a disclosure the reader opens, not a list beside them.
    await expect(contentsRail(page).toggle).toBeVisible()
    await expect(contentsRail(page).list).toBeHidden()
  })

  /**
   * The opened rail is a Rendered surface no URL reaches: its entries are rendered but
   * hidden, so the keyboard meets them only after the press that opens it — and they
   * have to arrive next, in the order they are read in, each one visibly.
   */
  test('takes the keyboard through the opened Contents rail in reading order, always visibly', async ({ page }) => {
    await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
    await page.goto(contentsRailSurface.route)

    const contents = contentsRail(page)
    await contents.toggle.focus()
    await page.keyboard.press('Enter')
    await expect(contents.toggle).toHaveAttribute('aria-expanded', 'true')

    const entries = await contents.entries.allTextContents()
    expect(entries.length, 'the opened rail offers the keyboard something to reach').toBeGreaterThan(0)

    const traversal = await tabThrough(page, entries.length)

    expect(traversal.map(stop => stop.description), 'the entries come straight after the button they opened')
      .toEqual(entries.map(entry => `a "${entry.trim().slice(0, 40)}"`))

    expect(stopsOutOfOrder(traversal), 'stops that focus reached out of document order').toEqual([])
    expect(stopsWithoutIndicator(traversal), 'stops that focus reached without a visible indicator').toEqual([])
  })
})

test.describe('the Missing route', () => {
  test.use({ pageArchitecture: missingRouteSurface.architecture })

  /**
   * The narrowest width anything is asked to fit. The shell's own surfaces are measured
   * together above; this one is asked separately because it is the architecture the
   * shell does not compose, and only its own allowance lets the 404 it answers through.
   */
  test(`never scrolls sideways at ${narrowestSupportedWidth}px`, async ({ page }) => {
    await page.setViewportSize({ width: narrowestSupportedWidth, height: 800 })
    await page.goto(missingRouteSurface.route)

    expect(await sidewaysOverflow(page), missingRouteSurface.name).toBeLessThanOrEqual(0)
  })

  /* The ring is the shell's rule, and this architecture is the one the shell composes
   * nothing of: it writes its own header and its own way home, so the rule reaching it
   * is a question its own surface has to answer. */
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`rings the control the keyboard has reached in the Accent in ${colorScheme} mode`, async ({ page }) => {
      await expectAccentRing(page, missingRouteSurface.route, colorScheme, 2)
    })
  }

  /**
   * The ways out of a self-contained error surface, in the order the keyboard meets
   * them: the site name in the header, then "Back to Home" under the message. With no
   * navigation or footer to fall back on, a keyboard visitor who cannot reach and
   * follow one of these has nowhere to go.
   */
  test('offers the keyboard a way back into the site', async ({ page }) => {
    await page.goto(missingRouteSurface.route)

    await page.keyboard.press('Tab')
    await expect(page.getByRole('banner').getByRole('link')).toBeFocused()

    await page.keyboard.press('Tab')
    const backToHome = page.getByRole('link', { name: 'Back to Home' })
    await expect(backToHome).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Yash Dave' })).toBeVisible()
  })
})
