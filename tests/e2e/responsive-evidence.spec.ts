import { evidenceName, fileEvidence } from '../support/evidence'
import { sidewaysOverflow } from '../support/layout'
import { openFnLayer } from '../support/keyboard-layers'
import { openContentsRail } from '../support/published-contents'
import { openShellMenu } from '../support/shell-menu'
import { contentsRailSurface, evidenceViewports, foldedViewports, keyboardSurface, narrowestViewport, renderedSurfaces } from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'

/**
 * How every distinct page architecture behaves at the agreed widths, and the pictures
 * of it that the owner reviews.
 *
 * Both halves are here because they are the same pass over the same matrix: a surface
 * is opened at a width, measured, and photographed. What each half fails on is
 * different, though — the measurements gate the build, while the evidence is captured
 * whether or not the build is passing. That separation is the point of keeping the
 * screenshots in their own tests: the ticket that clears an accessibility failure needs
 * to see the pages, and a gate that withheld the pictures until it was already green
 * would be useless exactly when it matters.
 *
 * Nothing here is compared against a stored image. The specification is explicit that
 * screenshots are for owner review rather than pixel comparison with the Legacy
 * deployment, so they are attached to the run and never committed.
 */

/**
 * A subpixel tolerance, for box measurements only.
 *
 * `getBoundingClientRect` returns fractional CSS pixels, so an image can sit a
 * hundredth of a pixel past its frame through ordinary layout arithmetic — invisible,
 * and not what this is looking for. It is deliberately *not* applied to the overflow
 * check: `scrollWidth` and `clientWidth` are integers, so a tolerance there would only
 * excuse a real one-pixel overflow that a visitor can scroll to.
 */
const subpixelTolerance = 1

interface MediaProblem {
  source: string
  problem: string
}

for (const surface of renderedSurfaces) {
  test.describe(surface.name, () => {
    test.use({ pageArchitecture: surface.architecture })

    for (const viewport of evidenceViewports) {
      test(`fits the viewport without unintended overflow at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(surface.route)

        const documentWidths = await page.evaluate(() => ({
          available: document.documentElement.clientWidth,
          content: document.documentElement.scrollWidth
        }))

        expect(documentWidths.content, `${surface.name} at ${viewport.name}`)
          .toBeLessThanOrEqual(documentWidths.available)
      })

      test(`renders every image loaded and inside its frame at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(surface.route)

        // Lazily loaded media never enters the layout until it is scrolled to, and an
        // image that was never asked for cannot be reported as missing.
        await page.evaluate(async () => {
          window.scrollTo(0, document.body.scrollHeight)
          await new Promise(resolve => requestAnimationFrame(resolve))
          window.scrollTo(0, 0)
        })
        await page.waitForLoadState('networkidle')

        const problems = await page.evaluate((tolerance) => {
          const found: MediaProblem[] = []

          for (const image of Array.from(document.querySelectorAll('img'))) {
            if (!image.checkVisibility()) {
              continue
            }

            const source = image.currentSrc || image.getAttribute('src') || '(no source)'
            const box = image.getBoundingClientRect()
            const frame = image.parentElement!.getBoundingClientRect()

            if (!image.complete || image.naturalWidth === 0) {
              found.push({ source, problem: 'did not load' })
            }

            if (box.width > document.documentElement.clientWidth + tolerance) {
              found.push({ source, problem: `is ${Math.round(box.width)}px wide in a ${document.documentElement.clientWidth}px viewport` })
            }

            if (box.right > frame.right + tolerance || box.left < frame.left - tolerance) {
              found.push({ source, problem: 'spills out of the element that frames it' })
            }
          }

          return found
        }, subpixelTolerance) as MediaProblem[]

        expect(problems, `${surface.name} at ${viewport.name}`).toEqual([])
      })

      test(`is photographed for owner review at ${viewport.name}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(surface.route)
        await page.waitForLoadState('networkidle')

        const file = `${evidenceName(surface.name, viewport.name)}.png`
        await fileEvidence(testInfo, 'screenshots', file, 'image/png', async path => await page.screenshot({ path, fullPage: true }))
      })
    }
  })
}

/**
 * The three surfaces the route list cannot reach: measured and photographed like any
 * other.
 *
 * Each exists only after a press. A keyboard's Fn Layer takes the place of its first one
 * at every width. The Menu once the shell has collapsed, and the Contents rail once the
 * margin has folded, add to the page rather than covering it. So each of those two is the widest thing on a narrow page at the moment it opens, which is exactly
 * where a sideways scroll appears, and at two of the three agreed widths a third of
 * what a visitor can put on screen would otherwise be missing from the evidence.
 */
test.describe('the surfaces a press reveals', () => {
  test.describe('the open Menu', () => {
    test(`fits the viewport without unintended overflow at ${narrowestViewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
      await page.goto('/')

      await openShellMenu(page)

      expect(await sidewaysOverflow(page), `the open Menu at ${narrowestViewport.name}`).toBeLessThanOrEqual(0)
    })

    test(`is photographed for owner review at ${narrowestViewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: narrowestViewport.width, height: narrowestViewport.height })
      await page.goto('/')

      await openShellMenu(page)

      const file = `${evidenceName('open menu', narrowestViewport.name)}.png`
      await fileEvidence(testInfo, 'screenshots', file, 'image/png', async path => await page.screenshot({ path, fullPage: true }))
    })
  })

  test.describe('the opened Contents rail', () => {
    test.use({ pageArchitecture: contentsRailSurface.architecture })

    // Both widths the margin folds at: the rail is the same disclosure at each, but the
    // shell around it is not, and what is measured and photographed is the page.
    for (const viewport of foldedViewports) {
      test(`fits the viewport without unintended overflow at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(contentsRailSurface.route)
        await openContentsRail(page)

        expect(await sidewaysOverflow(page), `the opened Contents rail at ${viewport.name}`).toBeLessThanOrEqual(0)
      })

      test(`is photographed for owner review at ${viewport.name}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(contentsRailSurface.route)
        await openContentsRail(page)
        await page.waitForLoadState('networkidle')

        const file = `${evidenceName('opened contents rail', viewport.name)}.png`
        await fileEvidence(testInfo, 'screenshots', file, 'image/png', async path => await page.screenshot({ path, fullPage: true }))
      })
    }
  })

  test.describe('the Fn Layer of a keyboard', () => {
    test.use({ pageArchitecture: keyboardSurface.architecture })

    for (const viewport of evidenceViewports) {
      test(`fits the viewport without unintended overflow at ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(keyboardSurface.route)
        await openFnLayer(page)

        expect(await sidewaysOverflow(page), `the Fn Layer at ${viewport.name}`).toBeLessThanOrEqual(0)
      })

      test(`is photographed for owner review at ${viewport.name}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(keyboardSurface.route)
        await openFnLayer(page)
        await page.waitForLoadState('networkidle')

        const file = `${evidenceName('keyboard fn layer', viewport.name)}.png`
        await fileEvidence(testInfo, 'screenshots', file, 'image/png', async path => await page.screenshot({ path, fullPage: true }))
      })
    }
  })
})
