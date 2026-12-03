import { renderedSurfaces } from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'
import type { Page } from '@playwright/test'

/**
 * That each page fetches the faces its text needs and no others, as a browser decides.
 *
 * The typeface contract proves every face names its range; whether a browser then
 * leaves a face alone is the browser's call, made per character during fallback. A
 * character no serif draws, such as the footer's heart, sends the browser through the
 * whole stack, fetching any face whose range claims it. The emoji rule keeps emoji built
 * with a zero-width joiner off every page, so the typeface contract, not this test,
 * holds each face off the joiners. Only a rendered page can say which files its text
 * pulls in.
 *
 * Every page is in English, so every file it fetches should be a Latin subset. That is
 * asked without naming any other script, so it holds unchanged when the design system's
 * Gujarati partner is added.
 */

const fontFile = /\.woff2$/
const latinSubset = /-latin(-ext)?-\d+-(normal|italic)\.[^/]+\.woff2$/
const firstTextFile = /noto-serif-latin-400-normal\.[^/]+\.woff2$/

/** Every font file the page fetches from here on, as it is requested. */
function watchFonts(page: Page): string[] {
  const requested: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font' || fontFile.test(request.url())) {
      requested.push(new URL(request.url()).pathname)
    }
  })
  return requested
}

for (const surface of renderedSurfaces) {
  test.describe(surface.name, () => {
    test.use({ pageArchitecture: surface.architecture })

    test('sets its text in Noto Serif and fetches only Latin faces', async ({ page }) => {
      const requested = watchFonts(page)
      await page.goto(surface.route)
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"?Noto Serif"?,/)
      expect(requested.filter(path => firstTextFile.test(path))).not.toEqual([])
      expect(requested.filter(path => !latinSubset.test(path))).toEqual([])
    })
  })
}
