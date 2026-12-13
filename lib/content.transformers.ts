import { readFile } from 'node:fs/promises'
import { defineTransformer } from '@nuxt/content'
import { imageMeta } from 'image-meta'
import { committedDarkCounterpart } from './content.corpus'
import { figureNode, isFigure, pairBodyFigures } from './content.figures'
import type { BodyNode, IntrinsicSize } from './content.figures'
import type { DeliveredImages } from '../contracts/image-delivery.contract'
import { markNewTabLinks } from './content.links'
import { sectionUsesDefinitions } from './content.uses'
import { canonicalOrigin } from '../contracts/routes.contract'

/**
 * What the content pipeline does to a parsed document beyond reading it.
 *
 * Figures are built here, while the document is parsed, rather than in the frame that
 * renders them, because a figure states its image's intrinsic width and height so the
 * browser holds its space before the image arrives — and those are read from the
 * committed file, which only a build can do. Keeping the whole rule at build time also
 * means the prerendered page and the hydrated one render one tree rather than two.
 *
 * The definition lists of Uses and its Keyboard pages are built here for the second of
 * those reasons alone: the rule needs nothing a browser lacks, but running it once at
 * build time is what keeps the prerendered page and the hydrated one the same tree.
 *
 * Links that open a new tab are marked here too, and last, over whatever the other two
 * produced. It is here rather than in a rehype plugin because the parser builds the
 * Contents rail from a heading's words after its plugins run, and a heading holding a
 * link would then list the notice a reader never sees among its entries. Here the rail
 * is already written, so the notice reaches the link and nothing else.
 */

/** The documents whose lists are names and descriptions rather than prose. */
const isUsesDocument = (id: string) => id.endsWith('pages/uses.md') || id.startsWith('keyboards/')

const publicDirectory = new URL('../public/', import.meta.url)

/**
 * What `modules/image-delivery.ts` encoded for this build.
 *
 * It is read from disk rather than imported, because the module that writes it runs in
 * the Nuxt build and this runs in the content pipeline's own context. The module's
 * setup finishes before any of the build begins, so the file is always there by now —
 * and a missing one fails the build rather than quietly publishing every picture at its
 * committed size, which is the regression this whole ticket is about.
 */
const deliveryRecord = new URL('../.data/image-delivery/delivery.json', import.meta.url)

let delivered: DeliveredImages | undefined

async function offeredFor(src: string) {
  delivered ??= JSON.parse(await readFile(deliveryRecord, 'utf8')) as DeliveredImages

  return delivered[src]?.variants
}

/**
 * The image's own pixel dimensions, read from the file the site publishes, so what the
 * page reserves and what arrives cannot drift apart the way an authored pair would.
 *
 * A body image in this corpus is always a committed public file. A figure pointing
 * anywhere else has no size to state, so it says nothing rather than guessing one.
 */
async function intrinsicSize(src: string, measured: Map<string, IntrinsicSize>) {
  if (!src.startsWith('/')) {
    return undefined
  }

  const cached = measured.get(src)
  if (cached) {
    return cached
  }

  const bytes = await readFile(new URL(`.${src}`, publicDirectory))
  let size: IntrinsicSize

  // The reader throws on a truncated or corrupt file rather than returning no size, and
  // its message names the format, not the figure, so the figure is named here.
  try {
    const { width, height } = imageMeta(bytes)
    size = { width, height }
  } catch (error) {
    throw new Error(`The figure ${src} states no intrinsic size, so the page cannot hold its space.`, { cause: error })
  }

  measured.set(src, size)

  return size
}

/**
 * The picture a figure shows in dark mode, where one is committed. The two trade places
 * on a press, so they have to be one size or the text below would move.
 */
async function darkPictureOf(src: string, measured: Map<string, IntrinsicSize>) {
  const dark = src.startsWith('/') ? await committedDarkCounterpart(src) : undefined

  if (dark === undefined) {
    return undefined
  }

  const [light, counterpart] = [await intrinsicSize(src, measured), await intrinsicSize(dark, measured)]

  if (light?.width !== counterpart?.width || light?.height !== counterpart?.height) {
    throw new Error(`${dark} is not the size of ${src}, so switching Colour mode would move the page.`)
  }

  const variants = await offeredFor(dark)

  return { src: dark, ...variants === undefined ? {} : { variants } }
}

/** A body's images as figures, each stating its size and what the build offers for it. */
async function withFigures(nodes: BodyNode[]): Promise<BodyNode[]> {
  const measured = new Map<string, IntrinsicSize>()
  const value: BodyNode[] = []

  for (const node of pairBodyFigures(nodes)) {
    if (!isFigure(node)) {
      value.push(node)
      continue
    }

    const variants = await offeredFor(node[1].src)
    const dark = await darkPictureOf(node[1].src, measured)

    value.push(figureNode({
      ...node[1],
      ...await intrinsicSize(node[1].src, measured),
      ...variants === undefined ? {} : { variants },
      ...dark === undefined ? {} : { dark }
    }))
  }

  return value
}

/** The definition lists, with the document named in anything wrong with how it was written. */
function withDefinitionLists(id: string, nodes: BodyNode[]): BodyNode[] {
  try {
    return sectionUsesDefinitions(nodes)
  } catch (error) {
    throw new Error(`${id}: ${(error as Error).message}`, { cause: error })
  }
}

export default defineTransformer({
  name: 'published-content',
  extensions: ['.md'],
  async transform(file) {
    // A transformer is handed whatever the parser before it produced, so the body is
    // narrowed here rather than trusted: a file the Markdown parser did not reach — or
    // reached without compressing — passes through untouched instead of throwing.
    const body = (file as { body?: { value?: BodyNode[] } }).body

    if (!Array.isArray(body?.value)) {
      return file
    }

    const value = isUsesDocument(file.id) ? withDefinitionLists(file.id, body.value) : await withFigures(body.value)

    return { ...file, body: { ...body, value: markNewTabLinks(value, canonicalOrigin) } }
  }
})
