import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { renderSitemapFile } from '../../contracts/discovery.contract'
import { canonicalRoutes, generatedPathFamilies, owningFamilies } from '../../contracts/routes.contract'
import {
  longSocialCardTitleLength,
  shortSocialCardTitleLength,
  socialCardAlt,
  socialCardDimensions,
  socialCardDirectory,
  socialCardExtension,
  socialCardFaces,
  socialCardFooting,
  socialCardFontFamily,
  socialCardFrame,
  socialCardPalette,
  socialCardPathOf,
  socialCardTitleLines,
  socialCardTitleType,
  socialCardType
} from '../../contracts/social-card.contract'
import { pageTitleOf } from '../support/page-metadata'
import { readPalette } from '../support/palette'

/**
 * The Social card's own claims, measured before anything is drawn.
 *
 * A card is a picture, so the thing most likely to go wrong with it is the thing
 * hardest to see: it renders in the wrong face, or a colour the site does not use, or
 * a title runs off the frame, and none of that fails a build. Everything here is a
 * claim the card makes that can be checked without looking at it.
 */

const palette = await readPalette()

describe('The card the site draws', () => {
  /*
   * The transcription in the contract is the one copy of the Palette outside
   * `palette.css`, and it exists only because a template renders without a stylesheet
   * to resolve a token through. So it is held to the stylesheet rather than trusted:
   * change a colour there and the card either follows or fails here.
   */
  it('is drawn in the light Palette exactly as the stylesheet states it', () => {
    expect(socialCardPalette.ground).toBe(palette.site.light.surface)
    expect(socialCardPalette.ink).toBe(palette.site.light.ink)
    expect(socialCardPalette.inkMuted).toBe(palette.site.light['ink-muted'])
  })

  // The site's own face, vendored, and present: a missing file is a card silently drawn
  // in whatever the renderer falls back to, which is the failure it is hardest to see.
  it('is set in the vendored Noto Serif the site itself loads', () => {
    const require = createRequire(import.meta.url)

    expect(socialCardFaces.length).toBeGreaterThan(0)
    for (const face of socialCardFaces) {
      expect(face.family).toBe(socialCardFontFamily)
      expect(face.file.startsWith('@fontsource/noto-serif/'), face.file).toBe(true)
      expect(existsSync(require.resolve(face.file)), face.file).toBe(true)
    }

    // 400 only: the card separates its title from its notes by size and ink, never by
    // weight, so the 500 the design system also allows never reaches one.
    expect([...new Set(socialCardFaces.map(face => face.weight))]).toEqual([400])
  })

  it('draws at the size every platform crops a preview to', () => {
    expect(socialCardDimensions).toEqual({ width: 1200, height: 630 })
    expect(socialCardDimensions.width / socialCardDimensions.height).toBeCloseTo(1.91, 1)
    expect(socialCardExtension).toBe('png')
  })

  // The card's frame is the page's own grid, scaled: what the padding leaves is exactly
  // the margin, the gutter and the reading column the site lays every page out on.
  it('lays the page out on the page\'s own grid', () => {
    const { padding, margin, gutter, column } = socialCardFrame

    expect(margin + gutter + column).toBe(socialCardDimensions.width - padding * 2)
    expect(margin / column).toBeCloseTo(200 / 624, 2)
  })
})

/**
 * Whether a title fits.
 *
 * The renderer lays the line out itself and reports nothing back, so the contract
 * decides the size from a character count before it draws. That estimate is only worth
 * having if it is held to the corpus, which is what this does: every published title,
 * at the size the rule puts it in, inside the three lines the frame holds.
 *
 * The width per character is deliberately pessimistic — 0.55em against Noto Serif's
 * mixed-case average of about 0.5 — so a title that passes here has room to spare and
 * one that fails is genuinely close to the edge rather than a rounding away from it.
 */
const pessimisticCharacterWidth = 0.55
const titleLineBudget = 3

function estimatedLines(title: string, fontSize: number): number {
  // The line the title is set on crosses the whole frame, margin and column both.
  const frameWidth = socialCardFrame.margin + socialCardFrame.gutter + socialCardFrame.column

  return Math.ceil(title.length * pessimisticCharacterWidth * fontSize / frameWidth)
}

describe('The title the card carries', () => {
  it('fits the frame for every title the corpus publishes', () => {
    for (const route of canonicalRoutes) {
      const title = pageTitleOf(route)
      const { size } = socialCardTitleType(title)

      expect(estimatedLines(title, size), `${route}: "${title}" at ${size}px`)
        .toBeLessThanOrEqual(titleLineBudget)
    }
  })

  // The clamp is the floor under a title the size steps did not foresee, so it has to
  // be exactly what the frame holds: one line fewer leaves room unused, and one more
  // lets the title push the footing into the padding before the ellipsis is drawn.
  it('clamps the title at the most lines the frame holds above a footing', () => {
    const noteLine = socialCardType.note.size * socialCardType.note.lineHeight
    const room = socialCardDimensions.height - 2 * socialCardFrame.padding - 2 * noteLine - socialCardFrame.titleGap
    const { size, lineHeight } = socialCardType.longTitle

    expect(socialCardTitleLines * size * lineHeight).toBeLessThanOrEqual(room)
    expect((socialCardTitleLines + 1) * size * lineHeight).toBeGreaterThan(room)
  })

  it('sets a short title large, an ordinary one smaller, and a long one smaller still', () => {
    expect(socialCardTitleType('x'.repeat(shortSocialCardTitleLength))).toBe(socialCardType.shortTitle)
    expect(socialCardTitleType('x'.repeat(shortSocialCardTitleLength + 1))).toBe(socialCardType.title)
    expect(socialCardTitleType('x'.repeat(longSocialCardTitleLength))).toBe(socialCardType.title)
    expect(socialCardTitleType('x'.repeat(longSocialCardTitleLength + 1))).toBe(socialCardType.longTitle)

    expect(socialCardType.shortTitle.size).toBeGreaterThan(socialCardType.title.size)
    expect(socialCardType.longTitle.size).toBeLessThan(socialCardType.title.size)
  })

  // Every step has to be reached by something the corpus publishes, or the rule is
  // describing a corpus that no longer exists.
  it('is exercised by the corpus at every size', () => {
    const sizes = canonicalRoutes.map(route => socialCardTitleType(pageTitleOf(route)).size)

    expect(new Set(sizes).size).toBe(3)
  })

  /*
   * A short title is set large precisely so it fills the frame, so the size is only
   * right while it still fits on one line. The same pessimistic width the budget above
   * uses answers this too.
   */
  it('keeps a short title on the one line its size is chosen for', () => {
    for (const route of canonicalRoutes) {
      const title = pageTitleOf(route)

      if (socialCardTitleType(title) === socialCardType.shortTitle) {
        expect(estimatedLines(title, socialCardType.shortTitle.size), `${route}: "${title}"`).toBe(1)
      }
    }
  })
})

describe('What the card says beneath its title', () => {
  it('gives a post its date and a project the word it is one of', () => {
    expect(socialCardFooting({ title: 'I have a Portfolio now', date: '31 May 2020' })).toBe('31 May 2020')
    expect(socialCardFooting({ title: 'Commiticons', kind: 'Project' })).toBe('Project')
    expect(socialCardFooting({ title: 'About' })).toBeUndefined()
  })

  // The alternative text is the card read aloud: its own lines, in order, and nothing
  // invented for it.
  it('reads its own lines aloud as its alternative text', () => {
    expect(socialCardAlt({ title: 'Commiticons', kind: 'Project', origin: 'amorpheuz.dev' }))
      .toBe('amorpheuz.dev - Commiticons - Project')
    expect(socialCardAlt({ title: 'About', origin: 'amorpheuz.dev' })).toBe('amorpheuz.dev - About')
  })
})

describe('How a card is delivered', () => {
  // One family, and the policy that follows from how a card is addressed: it is named
  // after the page it belongs to rather than after the drawing, so a redrawn card
  // reuses the URL the old one had and no client may be left holding the old bytes.
  it('is one Generated path family that revalidates', () => {
    const owners = owningFamilies(socialCardPathOf('/about').slice(1))

    expect(owners.map(family => family.name)).toEqual(['Social card'])
    expect(owners[0]!.policy).toBe('revalidate')
    expect(owners[0]!.contentAddressed).toBe(false)
    expect(owners[0]!.rulePatterns).toEqual([])
  })

  it('is claimed by no other family', () => {
    const others = generatedPathFamilies.filter(family => family.name !== 'Social card')

    for (const family of others) {
      expect(family.owns(socialCardPathOf('/about').slice(1)), family.name).toBe(false)
    }
  })

  // A card is what a page is shared with, never a page: it is offered to crawlers
  // through the metadata of the route it belongs to and never advertised on its own.
  it('is never an Indexable resource', () => {
    expect(renderSitemapFile()).not.toContain(`/${socialCardDirectory}`)
  })

  /*
   * The reason the cards are republished under their routes' names at all. Cloudflare
   * answers an asset path holding a comma — which is what the renderer's own filenames
   * carry — with a 307 to its percent-encoded form, and a crawler that does not follow
   * one shows no preview. Every card's path is therefore already the form a client
   * would be redirected to.
   */
  it('is addressed without a character a client would have to escape', () => {
    for (const route of canonicalRoutes) {
      const path = socialCardPathOf(route)

      expect(encodeURI(path), path).toBe(path)
      expect(path, route).toMatch(/^\/_og\/[a-z0-9-]+\.png$/)
    }

    // One card each, so no page can quietly take another's.
    expect(new Set(canonicalRoutes.map(socialCardPathOf)).size).toBe(canonicalRoutes.length)
  })
})
