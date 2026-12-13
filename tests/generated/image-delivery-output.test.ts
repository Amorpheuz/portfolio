import { readFile, stat } from 'node:fs/promises'
import { imageMeta } from 'image-meta'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  deliveryMediaType,
  deliverySizes,
  deliveryWidths,
  imageVariantDirectory
} from '../../contracts/image-delivery.contract'
import { gifAnimation, webpAnimation } from '../support/animation'
import { figureFragments, pictureFragments, publishedDetails } from '../support/figures'
import { generatedDirectory, generatedFiles } from '../support/generated-tree'

/**
 * What a visitor actually downloads, measured on the tree a build wrote.
 *
 * The contract test proves the rules; this proves they reached the corpus, and it is
 * where the two claims live that only bytes can settle: that nothing published is
 * heavier or wider than the file it stands in front of, and that six animated
 * recordings still play. A pipeline that flattened one of them would report the largest
 * saving in this whole ticket, so the saving is never on its own the evidence.
 */

interface OfferedFigure {
  /** The committed file, which is both the fallback and what the offer is measured against. */
  source: string
  /** Each offered variant as the `srcset` describes it: a path and the width it claims. */
  offered: { path: string, claimedWidth: number }[]
  sizes?: string
  type?: string
}

function offeredIn(figure: string): OfferedFigure {
  const srcset = /<source[^>]*\ssrcset="([^"]*)"/.exec(figure)?.[1]

  return {
    source: /<img[^>]*\ssrc="([^"]*)"/.exec(figure)![1]!,
    type: /<source[^>]*\stype="([^"]*)"/.exec(figure)?.[1],
    sizes: /<source[^>]*\ssizes="([^"]*)"/.exec(figure)?.[1],
    offered: (srcset ?? '').split(', ').filter(Boolean).map((candidate) => {
      const [path, width] = candidate.split(' ')

      return { path: path!, claimedWidth: Number(width!.replace('w', '')) }
    })
  }
}

const bytesOf = async (path: string) => (await stat(new URL(path.slice(1), generatedDirectory))).size
const readGenerated = (path: string) => readFile(new URL(path.slice(1), generatedDirectory))

describe('Generated image delivery', () => {
  let figures: OfferedFigure[]
  let emitted: Set<string>

  beforeAll(async () => {
    figures = (await publishedDetails()).flatMap(({ html }) => figureFragments(html).flatMap(pictureFragments).map(offeredIn))
    emitted = new Set(await generatedFiles())
  })

  /**
   * The whole corpus, offered. Twenty screenshots and recordings across six projects
   * and four posts, and the dark counterpart of one of them, each one in the modern format with the committed file behind it —
   * so a browser that takes neither the format nor the element still shows the picture.
   */
  it('offers every published picture in the modern format, over its committed file', () => {
    expect(figures).toHaveLength(21)

    for (const figure of figures) {
      // The fallback is unconditional: the committed file, at the path the author
      // wrote, published. It is what a browser taking neither the format nor the
      // element falls back to, so nothing about it depends on the offer.
      expect(figure.source.startsWith('/images/'), figure.source).toBe(true)
      expect(emitted.has(figure.source.slice(1)), figure.source).toBe(true)

      // The offer is conditional, because a picture whose every re-encode came out
      // heavier is served as its committed file alone. Wherever there is one, it is
      // the one format, measured against the column's own width.
      if (figure.offered.length > 0) {
        expect(figure.type, figure.source).toBe(deliveryMediaType)
        expect(figure.sizes, figure.source).toBe(deliverySizes)
      }
    }

    // Every picture in today's corpus does win at its narrowest width, so every one of
    // them carries an offer. That is a fact about the corpus rather than a rule, and it
    // is pinned here so a picture that stopped winning is reported rather than quietly
    // served whole — which is a decision worth being told about, not a failure.
    expect(figures.filter(figure => figure.offered.length === 0).map(figure => figure.source))
      .toEqual([])
  })

  /**
   * Both directions, so that "offered" and "emitted" are the same set of files.
   *
   * The reverse is the one worth stating: a variant nothing points at would be weighed
   * by none of the measurements below, and would sit in an immutably cached directory
   * having been checked by nothing. The build prunes to exactly what it offers, and
   * this is what holds it to that.
   */
  it('publishes every variant it offers and offers every variant it publishes', () => {
    const published = new Set<string>()

    for (const { source, offered } of figures) {
      for (const { path } of offered) {
        expect(path.startsWith(`/${imageVariantDirectory}/`), `${source} offers ${path}`).toBe(true)
        expect(emitted.has(path.slice(1)), `${source} offers ${path}`).toBe(true)

        published.add(path.slice(1))
      }
    }

    expect([...emitted].filter(path => path.startsWith(`${imageVariantDirectory}/`)).toSorted())
      .toEqual([...published].toSorted())
  })

  /**
   * The widths the layout uses, and no width the source cannot fill.
   *
   * Upscaling is the quiet failure here: it produces a heavier file carrying no more
   * detail, and nothing about the page would look wrong. So each offer is checked
   * against the widths its own source entitles it to, and each variant is measured to
   * be the width it claims rather than trusted to be.
   *
   * The widths offered are the *opening* of that list rather than all of it, because a
   * variant that came out heavier than the committed file is dropped and the narrower
   * ones under it stay. Demanding the whole list would be demanding that every
   * re-encode win, which is the one thing this delivery promises not to assume.
   */
  it('offers each picture at the widths its layout uses, and none wider than its source', async () => {
    for (const { source, offered } of figures) {
      const sourceWidth = imageMeta(await readGenerated(source)).width
      const claimed = offered.map(variant => variant.claimedWidth)

      expect(claimed, source).toEqual(deliveryWidths(sourceWidth).slice(0, claimed.length))

      for (const { path, claimedWidth } of offered) {
        expect(imageMeta(await readGenerated(path)).width, path).toBe(claimedWidth)
        expect(claimedWidth, path).toBeLessThanOrEqual(sourceWidth)
      }
    }
  })

  /**
   * The measurement that stops this being a regression dressed as an optimisation.
   *
   * Re-encoding a well-compressed source can make it bigger — ticket 07 shipped that
   * briefly, at 95,560 bytes against the 77,265 the repository holds — and a variant
   * that loses is not supposed to be published at all. Every offered file is weighed
   * against the committed one it stands in front of.
   */
  it('publishes no variant heavier than the file it replaces', async () => {
    for (const { source, offered } of figures) {
      const committed = await bytesOf(source)

      for (const { path } of offered) {
        expect(await bytesOf(path), `${path} against ${source}`).toBeLessThan(committed)
      }
    }
  })

  /**
   * The claim a saving argues against.
   *
   * Flattening an animation to its first frame is both the largest saving available in
   * this corpus and a broken page, so what is served is played rather than weighed:
   * every variant of an animated source has to run for exactly as long as the source
   * does. Frame counts are held separately and loosely, because the encoder merges
   * consecutive identical frames and adds their delays together — a 252-frame recording
   * is written as 242 frames that play identically. What that tolerance must never
   * admit is a single frame, which is why the floor is held as well as the ratio.
   */
  it('keeps every animated recording animated, playing for exactly as long', async () => {
    const animated = figures.filter(figure => figure.source.endsWith('.gif'))

    // The six recordings the corpus publishes, which are 6.5MB of the 7.3MB it commits.
    expect(new Set(animated.map(figure => figure.source)).size).toBe(6)

    for (const { source, offered } of animated) {
      const played = gifAnimation(await readGenerated(source))

      expect(played.frames, source).toBeGreaterThan(1)

      for (const { path } of offered) {
        const variant = webpAnimation(await readGenerated(path))

        expect(variant.durationMs, `${path} plays for a different length than ${source}`)
          .toBe(played.durationMs)
        expect(variant.frames, `${path} holds too few of ${source}'s frames`)
          .toBeGreaterThanOrEqual(Math.floor(played.frames * 0.95))
      }
    }
  })

  /**
   * What the change is worth, per page, for the display most visitors read it on.
   *
   * A standard display takes the narrowest variant offered, so that is what is counted
   * against the committed files the page would otherwise have served. The floor is
   * deliberately coarse — the point is that the win is a multiple rather than a
   * rounding, and a number tight enough to pin would fail on a content edit.
   */
  it('sends a standard display a fraction of what the committed files weigh', async () => {
    let committed = 0
    let delivered = 0

    for (const { source, offered } of figures) {
      committed += await bytesOf(source)
      delivered += await bytesOf(offered[0]!.path)
    }

    expect(delivered).toBeLessThan(committed / 2)
  })
})
