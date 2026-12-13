import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
  darkCounterpartOf,
  deliveryFormat,
  deliveryMediaType,
  deliverySizes,
  deliveryWidths,
  imageVariantDirectory,
  offeredVariants,
  readingColumnGutters,
  readingColumnWidth,
  srcsetOf,
  variantPathOf
} from '../../contracts/image-delivery.contract'

/**
 * The rules that decide what a visitor downloads for a picture, proved on their own.
 *
 * Every one of them is a pure function of numbers the build reads off the committed
 * files, so all of them can be held here rather than only at the far end of a
 * generate — and the ones that are traps rather than arithmetic, the variant wider than
 * its source and the re-encode heavier than the file it replaces, are traps this
 * repository has already fallen into once.
 */

const repositoryRoot = new URL('../../', import.meta.url)

describe('Delivery widths', () => {
  // The reading column is 624px and a retina display draws it at twice that, which is
  // the whole of what the page can use. A third width would be bytes nothing renders.
  it('offers the width the layout uses and twice it', () => {
    expect(deliveryWidths(1920)).toEqual([readingColumnWidth, readingColumnWidth * 2])
  })

  /**
   * Upscaling invents pixels: the variant is larger than the source in bytes and
   * carries no more detail than the photograph it was made from. So a width past the
   * source collapses onto the source's own width rather than being generated.
   */
  it('never offers a width past the source, collapsing the wider one onto it', () => {
    expect(deliveryWidths(800)).toEqual([readingColumnWidth, 800])
    expect(deliveryWidths(879)).toEqual([readingColumnWidth, 879])
  })

  // An image already narrower than the column is offered once, at its own width: the
  // two widths the layout would ask for are both past it, and they are the same file.
  it('offers one width for a source narrower than the column', () => {
    expect(deliveryWidths(480)).toEqual([480])
    expect(deliveryWidths(302)).toEqual([302])
  })

  it('offers the widths ascending, so the narrowest choice is always the first', () => {
    for (const source of [302, 473, 624, 800, 1248, 1920]) {
      const widths = deliveryWidths(source)

      expect(widths, `${source}`).toEqual(widths.toSorted((left, right) => left - right))
      expect(new Set(widths).size, `${source}`).toBe(widths.length)
      expect(Math.max(...widths), `${source}`).toBeLessThanOrEqual(source)
    }
  })
})

describe('Offered variants', () => {
  const encoded = [
    { width: 624, bytes: 11222 },
    { width: 1248, bytes: 28402 }
  ]

  it('offers every variant that saves bytes against the committed file', () => {
    expect(offeredVariants(77265, encoded)).toEqual(encoded)
  })

  /**
   * The failure this repository already shipped once: re-encoding a well-compressed PNG
   * at its own size produced 95,560 bytes against the 77,265 the repository holds. A
   * variant that loses is simply not offered, and the committed file is served.
   */
  it('offers nothing where the re-encode is heavier than the file it replaces', () => {
    expect(offeredVariants(77265, [{ width: 1920, bytes: 95560 }])).toEqual([])
  })

  /**
   * A wide variant that loses is dropped on its own, and the narrow one it was the
   * retina partner of stays: a standard display still stops paying for the source.
   */
  it('drops a losing wide variant without dropping the narrow one under it', () => {
    expect(offeredVariants(30000, [{ width: 624, bytes: 12000 }, { width: 1248, bytes: 34000 }]))
      .toEqual([{ width: 624, bytes: 12000 }])
  })

  /**
   * If the narrowest variant loses, nothing is offered at all — not even the wider ones
   * that happen to win. A `<source>` the browser matches is the end of its search, so
   * an offer whose smallest member is a retina width makes a phone download pixels it
   * cannot show, which is the thing this whole delivery exists to stop.
   */
  it('offers nothing once the narrowest variant loses, however the wider ones do', () => {
    expect(offeredVariants(20000, [{ width: 624, bytes: 21000 }, { width: 1248, bytes: 19000 }]))
      .toEqual([])
  })
})

describe('Variant addressing', () => {
  const digest = 'a1b2c3d4'

  it('names a variant after its source, its width and a digest of its own bytes', () => {
    expect(variantPathOf('/images/projects/furmiliar/furmiliar-general.png', 624, digest))
      .toBe(`/${imageVariantDirectory}/furmiliar-general-624.${digest}.${deliveryFormat}`)
  })

  /**
   * The digest is what makes the family cacheable forever, so it has to be the whole of
   * what tells two different pictures apart: two sources that share a filename share
   * every other part of the name.
   */
  it('separates two sources sharing a filename by their digests alone', () => {
    const one = variantPathOf('/images/projects/a/shot.png', 624, 'aaaaaaaa')
    const other = variantPathOf('/images/projects/b/shot.png', 624, 'bbbbbbbb')

    expect(one).not.toBe(other)
    expect(one.replace('aaaaaaaa', 'bbbbbbbb')).toBe(other)
  })

  // One path label under the directory, which is what lets one `_headers` pattern claim
  // the whole family without reaching anything below it.
  it('publishes every variant as a single label under the variant directory', () => {
    const path = variantPathOf('/images/imported/posts/manjaro/almost-done.gif', 480, digest)

    expect(path.split('/')).toHaveLength(3)
    expect(path.startsWith(`/${imageVariantDirectory}/`)).toBe(true)
  })
})

describe('Dark counterparts', () => {
  it('looks for one beside the picture, under its name with -dark', () => {
    expect(darkCounterpartOf('/images/projects/chavi-viz/board.png')).toBe('/images/projects/chavi-viz/board-dark.png')
    expect(darkCounterpartOf('/images/v1.2/board.png')).toBe('/images/v1.2/board-dark.png')
  })
})

describe('What the markup offers', () => {
  it('describes each variant by the width it actually is', () => {
    expect(srcsetOf([
      { path: '/_img/shot-624.aaaaaaaa.webp', width: 624 },
      { path: '/_img/shot-1248.bbbbbbbb.webp', width: 1248 }
    ])).toBe('/_img/shot-624.aaaaaaaa.webp 624w, /_img/shot-1248.bbbbbbbb.webp 1248w')
  })

  /**
   * `sizes` is what turns those widths into a choice. It has to be the column's own
   * measurements rather than an approximation of them: a `sizes` that overstates the
   * column hands a phone the retina file, which is the saving spent again.
   *
   * The column is 624px wide, and below the width at which 624px plus its two 20px
   * gutters no longer fit, it is whatever the viewport leaves. `main.css` is read here
   * rather than transcribed, so a column that moves fails this instead of quietly
   * delivering for a width the page stopped using.
   */
  it('states the reading column’s own measurements, as the stylesheet declares them', async () => {
    const stylesheet = await readFile(new URL('app/assets/css/main.css', repositoryRoot), 'utf8')

    expect(stylesheet).toContain(`--column-text: ${readingColumnWidth}px;`)
    expect(stylesheet).toContain(`min(var(--column-text), 100% - ${readingColumnGutters}px)`)

    expect(deliverySizes).toBe(
      `(max-width: ${readingColumnWidth + readingColumnGutters}px) `
      + `calc(100vw - ${readingColumnGutters}px), ${readingColumnWidth}px`
    )
  })

  it('offers one modern format, and states the media type a browser selects it by', () => {
    expect(deliveryMediaType).toBe(`image/${deliveryFormat}`)
  })
})
