import { designRuleFindings, renderedImagery } from '../support/design-rules'
import {
  figureBearingSurface,
  narrowestViewport,
  picturelessSurfaces,
  renderedSurfaces,
  unrenderedPortrait,
  widestViewport
} from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'
import type { Page } from '@playwright/test'

/**
 * The site swept against the design system's rules about form, surface by surface.
 *
 * This is the check ticket 13 exists to leave behind. Every rule it holds was broken
 * somewhere when the sweep started, and none of it was visible in the source: the
 * framework's prose link faded its colour over 0.15s, a heading's anchor mark rose out
 * of a rounded panel, a key name was set in a sans-serif at 11px in capitals inside a
 * ring, emphasis was drawn in an italic and a bold the design does not have, and inline
 * code fell below the scale's floor wherever the text around it was 16px. Each was a
 * framework default that no page asked for and no stylesheet mentioned.
 *
 * So the questions are asked of the rendered page rather than of the code, at both
 * edges of the responsive range, once per Rendered surface — the same list the usability
 * gate photographs, for the same reason: the rules belong to a composition rather than
 * to a document, and a surface nobody visits is a surface where one lapses.
 *
 * One Colour mode. Only the Accent rule reads a colour at all, and it compares a
 * rendered colour against the same mode's own token, so it holds identically in either;
 * the dark mode was swept by hand while this was written and reported nothing. Contrast
 * belongs to `palette-output.test.ts`, which measures every Pairing in both.
 */

for (const viewport of [widestViewport, narrowestViewport]) {
  test.describe(`At ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const surface of renderedSurfaces) {
      test.describe(surface.name, () => {
        test.use({ pageArchitecture: surface.architecture })

        test('follows the design system\'s rules about form', async ({ page }) => {
          await page.goto(surface.route)

          expect(await designRuleFindings(page)).toEqual([])
        })
      })
    }
  })
}

/**
 * The imagery rule, which is about which surfaces carry a picture rather than about how
 * one is drawn.
 *
 * There is no portrait anywhere, Home and the indexes carry no pictures at all, and a
 * document's frontmatter image is its Social card rather than something its page shows.
 * A Published detail is the one architecture that renders pictures, and they are the
 * Figures its body authored.
 */
test.describe('Imagery', () => {
  test.use({ viewport: { width: widestViewport.width, height: widestViewport.height } })

  for (const surface of picturelessSurfaces) {
    test.describe(surface.name, () => {
      test.use({ pageArchitecture: surface.architecture })

      // The toggle is drawn as an inline SVG, so it is a picture by this reading and is
      // named as one; the rule is about pictures of things.
      test('carries no picture but the colour-mode toggle', async ({ page }) => {
        await page.goto(surface.route)

        expect(await renderedImagery(page)).toEqual(['svg'])
      })
    })
  }

  /*
   * The portrait is asked of every surface, not only the pictureless ones. It is the one
   * picture the design forbids outright, the profile record still carries it and the
   * file is still served — so the only thing keeping it off the site is that no page
   * renders it, which is a fact about all eight surfaces rather than about three.
   */
  for (const surface of renderedSurfaces) {
    test.describe(surface.name, () => {
      test.use({ pageArchitecture: surface.architecture })

      test('renders no portrait', async ({ page }) => {
        await page.goto(surface.route)

        expect(await renderedImagery(page)).not.toContain(`img ${unrenderedPortrait}`)
      })
    })
  }

  test.describe(figureBearingSurface.name, () => {
    test.use({ pageArchitecture: figureBearingSurface.architecture })

    test('draws only the Figures its body authored', async ({ page }) => {
      await page.goto(figureBearingSurface.route)

      const drawn = await renderedImagery(page)
      const figures = await page.locator('figure.published-figure').count()

      // One `picture` and one `img` per Figure, and one `svg` for the toggle. Counted
      // as a whole rather than filtered, so a stray icon is a finding here too.
      expect(figures).toBeGreaterThan(0)
      expect(drawn.filter(element => element === 'svg')).toEqual(['svg'])
      expect(drawn.filter(element => element.startsWith('picture'))).toHaveLength(figures)
      expect(drawn.filter(element => element.startsWith('img'))).toHaveLength(figures)
      expect(drawn).toHaveLength(figures * 2 + 1)
    })
  })
})

/**
 * Anchor jumps are instant for a reader who asked for less motion. The page scrolls
 * smoothly otherwise, which is the one movement the design keeps, because it is a
 * reader's own scroll rather than something the page does on its own.
 */
test.describe('Reduced motion', () => {
  test.use({ viewport: { width: widestViewport.width, height: widestViewport.height } })

  const scrollBehaviour = (page: Page) =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)

  test('jumps to a section without scrolling to it', async ({ page }) => {
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')

    // Both answers, from one page, because only the pair says the preference is what
    // decided it: a page that never scrolled smoothly would pass the second assertion
    // while honouring nothing.
    expect(await scrollBehaviour(page)).toBe('smooth')

    await page.emulateMedia({ reducedMotion: 'reduce' })

    expect(await scrollBehaviour(page)).toBe('auto')
  })
})
