import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
  missingRouteRobotsTag,
  renderRobotsFile,
  renderSitemapFile,
  resolveDiscoveryMode
} from '../../contracts/discovery.contract'
import { canonicalOrigin, canonicalRoutes } from '../../contracts/routes.contract'
import { metaContent, socialCard, socialCardAltPrefixOf, socialCardUrlOf, structuredDataGraph } from '../support/page-metadata'

/**
 * What only the generated artifact can answer: which discovery files a build wrote,
 * facts that span the whole corpus, and the bytes behind every Social card.
 * What a single document tells a crawler is proved against the response that carries
 * it, in the served matrix, since a document is only reached through its URL.
 */

const repositoryRoot = new URL('../../', import.meta.url)
const generatedDirectory = new URL('.output/public/', repositoryRoot)

// Generated output belongs to whichever build produced it, so the expectations come
// from the same resolver the build used rather than from a restated policy.
const mode = resolveDiscoveryMode(process.env)

/** The smallest ceiling any platform puts on a preview image: X's 5MB. */
const socialCardByteCeiling = 5 * 1024 * 1024

function generatedFile(route: string): URL {
  return new URL(route === '/' ? 'index.html' : `${route.slice(1)}.html`, generatedDirectory)
}

async function readRoute(route: string): Promise<string> {
  return readFile(generatedFile(route), 'utf8')
}

describe('Generated discovery contract', () => {
  it('emits the robots policy of the build that produced it', async () => {
    const robots = await readFile(new URL('robots.txt', generatedDirectory), 'utf8')

    expect(robots).toBe(renderRobotsFile(mode))
  })

  // A preview advertises nothing, so the file itself is absent rather than merely
  // unlinked from the robots policy.
  it.runIf(mode === 'production')('emits exactly one 21-resource sitemap', async () => {
    const sitemap = await readFile(new URL('sitemap.xml', generatedDirectory), 'utf8')

    expect(sitemap).toBe(renderSitemapFile())
    expect([...sitemap.matchAll(/<loc>/g)]).toHaveLength(21)
    expect(sitemap).toContain(`<loc>${canonicalOrigin}/resume.pdf</loc>`)
    expect(sitemap).not.toContain('/resume.md')
  })

  it.runIf(mode === 'preview')('carries no sitemap outside production', async () => {
    await expect(readFile(new URL('sitemap.xml', generatedDirectory), 'utf8')).rejects.toThrow()
  })

  it('gives every canonical route a distinct description rather than one shared summary', async () => {
    const descriptions = await Promise.all(canonicalRoutes
      .map(async route => metaContent(await readRoute(route), 'name', 'description')[0]))

    expect(new Set(descriptions).size).toBe(canonicalRoutes.length)
  })

  /**
   * Every canonical route carries a card of its own, and the bytes behind each one are
   * a real 1200×630 PNG rather than a URL nothing wrote to.
   *
   * A card is named after the page it belongs to, so its URL is derived here rather
   * than transcribed. What is held is everything a crawler acts on: that the URL is the
   * absolute one the page's own name gives it, that both social surfaces state the same
   * one, that the size the metadata promises is the size of the file, that the
   * alternative text is the card read aloud, and that nothing in the URL has to be
   * escaped to be fetched.
   */
  it('gives every canonical route a 1200x630 card of its own', async () => {
    const cards = new Set<string>()

    for (const route of canonicalRoutes) {
      const html = await readRoute(route)
      const [card] = metaContent(html, 'property', 'og:image')

      expect(metaContent(html, 'property', 'og:image'), route).toHaveLength(1)
      expect(card, route).toBe(socialCardUrlOf(route))
      expect(metaContent(html, 'name', 'twitter:image'), route).toEqual([card])
      expect(metaContent(html, 'property', 'og:image:type'), route).toEqual([socialCard.mediaType])
      expect(metaContent(html, 'property', 'og:image:width'), route).toEqual([`${socialCard.width}`])
      expect(metaContent(html, 'property', 'og:image:height'), route).toEqual([`${socialCard.height}`])

      // The card read aloud: the origin, the title, and then whatever the card's own
      // footing says — a project's word for itself, a post's date, and nothing at all
      // on a page that carries neither.
      const [alt] = metaContent(html, 'property', 'og:image:alt')
      expect(alt!.startsWith(socialCardAltPrefixOf(route)), `${route} reads "${alt}"`).toBe(true)
      expect(metaContent(html, 'name', 'twitter:image:alt'), route).toEqual([alt])

      const footing = alt!.slice(socialCardAltPrefixOf(route).length)
      if (route.startsWith('/projects/')) {
        expect(footing, route).toBe(' - Project')
      } else if (route.startsWith('/posts/')) {
        expect(footing, route).toMatch(/^ - \d{1,2} \w+ \d{4}$/)
      } else {
        expect(footing, route).toBe('')
      }

      const bytes = await readFile(new URL(card!.slice(`${canonicalOrigin}/`.length), generatedDirectory))
      expect(bytes.subarray(1, 4).toString('ascii'), route).toBe('PNG')
      expect(bytes.readUInt32BE(16), route).toBe(socialCard.width)
      expect(bytes.readUInt32BE(20), route).toBe(socialCard.height)

      // Inside every platform's ceiling, which is 5MB at the lowest. The format was
      // chosen for compatibility rather than for bytes, so this is the one size claim
      // a card has to meet — and a card that stopped meeting it would mean the drawing
      // had changed into something other than type on a flat ground.
      expect(bytes.byteLength, `${route} is ${Math.round(bytes.byteLength / 1024)}KB`)
        .toBeLessThan(socialCardByteCeiling)

      cards.add(card!)
    }

    // A card carries its own page's title, so no two routes may share one.
    expect(cards.size).toBe(canonicalRoutes.length)

    // Nothing in a card's URL needs escaping to be fetched. Cloudflare answers an asset
    // path holding a comma with a 307 to its encoded form, and a crawler that does not
    // follow one shows no preview at all.
    for (const card of cards) {
      expect(encodeURI(card), card).toBe(card)
      expect(card).not.toMatch(/[,+%]/)
    }
  })

  /*
   * A project's frontmatter image is its first body screenshot: 1920×927, which is not
   * the 1.91:1 a card wants, and platforms crop it wherever they like. It stays an
   * authored fact about the document and still reaches the structured data, but it is
   * no longer what anyone sees when the page is shared.
   */
  it('never offers a project screenshot as its preview', async () => {
    const withImage = await readRoute('/projects/furmiliar')
    const screenshot = `${canonicalOrigin}/images/projects/furmiliar/furmiliar-general.png`

    expect(metaContent(withImage, 'property', 'og:image')).not.toContain(screenshot)
    expect(metaContent(withImage, 'name', 'twitter:image')).not.toContain(screenshot)

    const [documentNode] = structuredDataGraph(withImage)['@graph'].filter(node => '@type' in node && node['@type'] === 'CreativeWork')
    expect(documentNode?.image).toEqual({
      '@type': 'ImageObject',
      'url': screenshot,
      'caption': 'View of Searching for cat breeds'
    })
  })

  // Absent optional values are omitted rather than invented: a document with no
  // authored image carries no image node at all.
  it('omits absent optional structured values and the legacy keyword metadata', async () => {
    const withoutModification = await readRoute('/posts/i-have-a-portfolio-now')
    const withoutImage = await readRoute('/projects/onion-rooting')
    const [, article] = structuredDataGraph(withoutModification)['@graph']
    const [, project] = structuredDataGraph(withoutImage)['@graph']

    expect(article).not.toHaveProperty('dateModified')
    expect(article).toHaveProperty('datePublished')
    expect(project).not.toHaveProperty('image')
    expect(project).not.toHaveProperty('headline')

    for (const route of canonicalRoutes) {
      expect(metaContent(await readRoute(route), 'name', 'keywords'), route).toEqual([])
    }
  })

  // A `_headers` rule matches the request path, and a genuine miss matches nothing, so
  // the served shell has to carry its own protection.
  it('protects the Missing route shell without giving it competing metadata', async () => {
    const notFound = await readFile(new URL('404.html', generatedDirectory), 'utf8')

    expect(notFound).toContain(missingRouteRobotsTag)
    expect([...notFound.matchAll(/<meta name="robots"/g)]).toHaveLength(1)
    expect(notFound).not.toContain('rel="canonical"')
    expect(notFound).not.toContain('property="og:')
    expect(notFound).not.toContain('name="twitter:')
    expect(notFound).not.toContain('application/ld+json')
  })
})
