import { readFile, readdir } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { figureFragments, publishedDetails } from '../support/figures'
import {
  collectionIndex,
  contentsRailSurface,
  figureBearingSurface,
  publishedDetail,
  renderedSurfaces
} from '../support/page-architectures'
import type { RenderedSurface } from '../support/page-architectures'

/**
 * Whether the Rendered surfaces the usability gate opens are representative of the
 * documents they stand for.
 *
 * The gate asks its questions once per Page architecture, which is only honest while
 * the route chosen to stand for an architecture exercises what that architecture
 * renders. A Published detail whose body carries no fenced code is still a valid
 * Published detail — so the gate passes, and reports nothing at all about the one part
 * of the reading frame the accessibility result is most likely to fail on.
 *
 * That is a property of the sampling rather than of the site, so it is measured here
 * against the generated documents instead of in the browser: the gate's own specs
 * cannot detect their own blind spot, and a route swapped for a quieter one would
 * otherwise look like an improvement.
 */

const repositoryRoot = new URL('../../', import.meta.url)
const generatedDirectory = new URL('.output/public/', repositoryRoot)

interface PublishedRoute {
  /** The Route namespace the document belongs to, which is also its output directory. */
  namespace: string
  slug: string
}

/**
 * Refuses anything that is not a document route rather than returning a plausible
 * namespace for it. `renderedSurfaces` also carries Home and the Missing route, and a
 * caller that reached here with one of those has made a mistake this should surface.
 */
function publishedRouteOf(route: string): PublishedRoute {
  const [, namespace, slug, ...rest] = route.split('/')

  if (namespace === undefined || slug === undefined || rest.length > 0) {
    throw new Error(`${route} is not a Published detail route`)
  }

  return { namespace, slug }
}

/**
 * The colour modes a token is actually painted in, which is not the same as the set of
 * palettes the highlighter emits.
 *
 * It emits three — `--shiki-light`, `--shiki-default`, and `--shiki-dark` — but the
 * rules it ships select `--shiki-default` only from `html .shiki span`, which the more
 * specific `html.light` and `html.dark` rules always beat: the framework resolves a
 * mode class onto the document in every case, and the accessibility gate waits for one
 * before it measures anything. So `--shiki-default` is a fallback no visitor sees.
 * Reading it would rank documents by a palette that is never on screen — which is the
 * same kind of blindness this file exists to prevent, one level down.
 *
 * Both painted modes are measured separately rather than unioned, because they are
 * separately themed: the two palettes barely overlap, and a mode covered by accident
 * is not covered.
 */
const paintedModes = ['light', 'dark'] as const

type PaintedMode = typeof paintedModes[number]
type DocumentHighlighting = ReadonlyMap<PaintedMode, ReadonlySet<string>>

function highlightTokenColors(html: string): DocumentHighlighting {
  return new Map(paintedModes.map((mode) => {
    const painted = new RegExp(`--shiki-${mode}:(#[0-9a-fA-F]{6})`, 'g')

    return [mode, new Set([...html.matchAll(painted)].map(([, color]) => color!.toUpperCase()))]
  }))
}

/**
 * Read once per Route namespace and shared, because every case below asks the same
 * question of the same directory and the answer cannot change during a run.
 */
const highlightingByNamespace = new Map<string, Promise<Map<string, DocumentHighlighting>>>()

function highlightingIn(namespace: string): Promise<Map<string, DocumentHighlighting>> {
  const pending = highlightingByNamespace.get(namespace) ?? readHighlighting(namespace)
  highlightingByNamespace.set(namespace, pending)

  return pending
}

async function readHighlighting(namespace: string): Promise<Map<string, DocumentHighlighting>> {
  const entries = await readdir(new URL(`${namespace}/`, generatedDirectory), { withFileTypes: true })
  const documents = entries.filter(entry => entry.isFile() && entry.name.endsWith('.html'))

  return new Map(await Promise.all(documents.map(async (document) => {
    const html = await readFile(new URL(`${namespace}/${document.name}`, generatedDirectory), 'utf8')

    return [document.name.replace(/\.html$/, ''), highlightTokenColors(html)] as const
  })))
}

/**
 * A sample naming a slug nothing generated is the same drift this file exists to catch,
 * so it fails as a missing document rather than as an unhelpful error inside an
 * assertion.
 */
async function highlightingOn(surface: RenderedSurface, mode: PaintedMode): Promise<ReadonlySet<string>> {
  const { namespace, slug } = publishedRouteOf(surface.route)
  const generated = await highlightingIn(namespace)

  expect([...generated.keys()], `${surface.route} is a generated document`).toContain(slug)

  return generated.get(slug)!.get(mode)!
}

const publishedDetailSurfaces: readonly RenderedSurface[]
  = renderedSurfaces.filter(surface => surface.architecture === publishedDetail)

/** Every sampled surface against every painted mode, which is the matrix below. */
const sampledPaintings = publishedDetailSurfaces.flatMap(surface =>
  paintedModes.map(mode => ({ surface, mode, name: surface.name })))

describe('The usability gate\'s Published detail samples', () => {
  it('keeps one sample per Route namespace, as the agreed evidence set settled', () => {
    expect(publishedDetailSurfaces.map(surface => publishedRouteOf(surface.route).namespace).toSorted())
      .toEqual(['posts', 'projects'])
  })

  it.each(sampledPaintings)('carries highlighted code on $name in $mode mode', async ({ surface, mode }) => {
    expect([...await highlightingOn(surface, mode)], surface.route).not.toEqual([])
  })

  // Not a fixed count: the corpus is authored, and a number here would either go stale
  // or quietly license a worse sample that still met it. What has to hold is that no
  // document the gate skipped would have shown it more than the one it opened.
  it.each(sampledPaintings)('exercises as much of its namespace\'s highlighting as any document on $name in $mode mode', async ({ surface, mode }) => {
    const { namespace } = publishedRouteOf(surface.route)
    const sampled = await highlightingOn(surface, mode)

    const richer = [...await highlightingIn(namespace)]
      .filter(([, painted]) => painted.get(mode)!.size > sampled.size)
      .map(([slug, painted]) => `/${namespace}/${slug} exercises ${painted.get(mode)!.size}`)

    expect(richer, `${surface.route} exercises ${sampled.size} in ${mode} mode`).toEqual([])
  })
})

const collectionIndexSurfaces: readonly RenderedSurface[]
  = renderedSurfaces.filter(surface => surface.architecture === collectionIndex)

/** A Collection index generates as one document named for its route. */
function indexDocumentOf(surface: RenderedSurface): URL {
  return new URL(`${surface.route.replace(/^\//, '')}.html`, generatedDirectory)
}

/**
 * Whether the gate's two Collection index surfaces are still worth opening twice.
 *
 * They were, unarguably, while Projects was an image-capable grid of cards and Posts a
 * dated list. The redesign retired the grid and both are now the same composition, so
 * the pair is only evidence while the rows themselves differ: a project row names its
 * document with an `h3`, a post row is a plain link. That is a different heading
 * structure, which is exactly the kind of thing the accessibility half of the gate
 * measures — and if the two ever rendered the same shape, the second surface would be
 * a duplicate run reported as coverage.
 */
describe('The usability gate\'s Collection index samples', () => {
  it('opens both Route namespaces, as the agreed evidence set settled', () => {
    expect(collectionIndexSurfaces.map(surface => surface.route).toSorted())
      .toEqual(['/posts', '/projects'])
  })

  it('samples two row shapes rather than one shape twice', async () => {
    const namesRowsWithHeadings = await Promise.all(collectionIndexSurfaces.map(async (surface) => {
      const html = await readFile(indexDocumentOf(surface), 'utf8')
      // The rows, not the document: the shell's own markup would otherwise answer for
      // them, and the question is what the index renders inside its main landmark.
      const rows = html.match(/<main[\s>][\s\S]*<\/main>/)

      expect(rows, `${surface.route} has a main landmark`).not.toBeNull()

      return [surface.route, /<h3[\s>]/.test(rows![0])] as const
    }))

    expect(Object.fromEntries(namesRowsWithHeadings)).toEqual({ '/projects': true, '/posts': false })
  })
})

/**
 * The entries one generated Contents rail offers.
 *
 * The rail is found by the id its disclosure button names, so what is counted is the
 * list a reader can read or open rather than any ordered list the body happens to
 * author. A document with fewer than two headings offers no rail at all, and counts zero.
 */
function contentsEntries(html: string): number {
  const list = html.match(/<ol id="published-contents-list"[\s\S]*?<\/ol>/)

  return list ? [...list[0].matchAll(/<li[\s>]/g)].length : 0
}

/**
 * Whether the Published detail samples still carry the two compositions the redesign
 * added to the reading frame: the Figure and the Contents rail.
 *
 * The argument is the one above, one composition along. A Figure is a picture with a
 * number and a caption, a Contents rail is a second navigation inside the document that
 * folds into a disclosure with the margin, and a document that authors neither renders
 * neither.
 * So a sample chosen for its code alone would let the gate report on a reading frame
 * nobody reads: no picture to fit inside its frame, and no entries for the keyboard to
 * reach. Asked here rather than in the browser for the same reason as the highlighting —
 * the browser specs cannot see the documents they were not pointed at.
 */
describe('The usability gate\'s reading-frame samples', () => {
  /** The generated document one sampled surface stands for. */
  async function documentOf(surface: RenderedSurface): Promise<string> {
    const { namespace, slug } = publishedRouteOf(surface.route)
    const generated = await publishedDetails()
    const document = generated.find(detail => detail.path === `${namespace}/${slug}.html`)

    expect(document, `${surface.route} is a generated document`).toBeDefined()

    return document!.html
  }

  it('opens a Published detail that offers a Contents rail in each Route namespace', async () => {
    const offered = await Promise.all(publishedDetailSurfaces.map(async surface =>
      [surface.route, contentsEntries(await documentOf(surface)) > 0] as const))

    expect(Object.fromEntries(offered))
      .toEqual(Object.fromEntries(publishedDetailSurfaces.map(surface => [surface.route, true])))
  })

  /*
   * Not a fixed length, for the reason the highlighting case gives: what has to hold is
   * that no document the gate skipped would have offered the keyboard more stops, or a
   * longer list for the folded disclosure to hold, than the one it opens.
   */
  it('opens the longest Contents rail the corpus authors', async () => {
    const opened = contentsEntries(await documentOf(contentsRailSurface))

    const longer = (await publishedDetails())
      .map(detail => [detail.path, contentsEntries(detail.html)] as const)
      .filter(([, entries]) => entries > opened)
      .map(([path, entries]) => `${path} offers ${entries}`)

    expect(longer, `${contentsRailSurface.route} offers ${opened}`).toEqual([])
  })

  it('opens a Published detail that renders a Figure', async () => {
    expect(figureFragments(await documentOf(figureBearingSurface)), figureBearingSurface.route).not.toEqual([])
  })
})
