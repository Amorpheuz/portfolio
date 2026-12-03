import { readFile } from 'node:fs/promises'
import { imageMeta } from 'image-meta'
import { beforeAll, describe, expect, it } from 'vitest'
import { figureFragments, outsideFigures, publishedDetails } from '../support/figures'
import { generatedDirectory } from '../support/generated-tree'

/**
 * Every screenshot the corpus publishes, read out of the built pages.
 *
 * The pairing rule itself is proved over one representative body in
 * `tests/contracts/published-figures.test.ts`. What only the artifact can answer is
 * whether the rule reached the whole corpus: that no image was left standing loose
 * beside a list item naming it, and that each one states the size the page holds for it.
 */

interface RenderedFigure {
  caption?: string
  number?: number
  width?: string
  height?: string
  src?: string
}

function renderedIn(figure: string): RenderedFigure {
  return {
    caption: /<span class="published-figure-text"[^>]*>(.*?)<\/span>/s.exec(figure)?.[1],
    number: Number(/<span class="published-figure-number"[^>]*>Figure (\d+)<\/span>/s.exec(figure)?.[1]) || undefined,
    width: /<img[^>]*\swidth="(\d+)"/.exec(figure)?.[1],
    height: /<img[^>]*\sheight="(\d+)"/.exec(figure)?.[1],
    src: /<img[^>]*\ssrc="([^"]*)"/.exec(figure)?.[1]
  }
}

describe('Generated figures', () => {
  let details: { path: string, html: string, figures: RenderedFigure[] }[]

  beforeAll(async () => {
    details = (await publishedDetails())
      .map(detail => ({ ...detail, figures: figureFragments(detail.html).map(renderedIn) }))
  })

  /**
   * The corpus is the reason the rule exists, so a build that stopped applying it to
   * some of it should fail here rather than quietly publish two presentations. The
   * count is the corpus's own: nineteen screenshots across six projects and four posts.
   *
   * This is also what guards the rule's one limit. The pairing reads a body's own
   * sequence, so an image written inside a list item, a table or a quotation would not
   * become a figure — and the frame styles nothing outside one. An author who writes
   * that image fails here, with the page named, rather than publishing a picture the
   * design never described.
   */
  it('renders every published screenshot as a figure and leaves none standing loose', () => {
    for (const { path, html } of details) {
      expect(outsideFigures(html), path).not.toMatch(/<img\s/)
    }

    expect(details.flatMap(detail => detail.figures)).toHaveLength(19)
  })

  /**
   * The size a figure states is the committed file's own, measured off the file rather
   * than trusted. It stays the committed file's now that a page offers narrower
   * variants beside it: those are a different number of pixels in the same shape, and
   * what the browser reserves before any of them arrives has to be a shape rather than
   * a guess at which one it will pick.
   */
  it('states each screenshot’s own size, so the page holds its space while it loads', async () => {
    for (const { path, figures } of details) {
      for (const figure of figures) {
        const committed = imageMeta(await readFile(new URL(figure.src!.slice(1), generatedDirectory)))

        expect([Number(figure.width), Number(figure.height)], `${path} ${figure.caption}`)
          .toEqual([committed.width, committed.height])
      }
    }
  })

  // A number counts the figures a reader can name. An image with no words of its own
  // carries neither, so the count never runs ahead of the captions on the page.
  it('numbers the captioned figures of each page from one, and leaves the rest unnumbered', () => {
    for (const { path, figures } of details) {
      const captioned = figures.filter(figure => figure.caption !== undefined)

      expect(captioned.map(figure => figure.number), path)
        .toEqual(captioned.map((_, index) => index + 1))

      for (const figure of figures.filter(figure => figure.caption === undefined)) {
        expect(figure.number, path).toBeUndefined()
      }
    }
  })

  /**
   * The pair the rule reads is "a list item naming a screenshot, then the screenshot".
   * Once it has been read, the words belong to the figure: a page that still showed
   * them as a bullet above the image would be saying everything twice.
   */
  it('renders a caption’s words only as its caption', () => {
    for (const { path, html, figures } of details) {
      for (const caption of figures.map(figure => figure.caption).filter(caption => caption !== undefined)) {
        expect([...html.matchAll(/<li[^>]*>(?:<!--\[-->)?(.*?)(?:<!--\]-->)?<\/li>/gs)]
          .map(([, item]) => item), `${path}: ${caption}`)
          .not.toContain(caption)
      }
    }
  })
})
