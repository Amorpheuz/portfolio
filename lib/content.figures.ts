/**
 * Screenshots in a body as the design system's Figure: the image at the reading
 * column's width, outlined by the rule colour, and a caption reading "Figure N" then
 * the author's words in italic.
 *
 * The authored Markdown already says what each screenshot shows — a one-item list names
 * it and the image follows — so the caption is taken from there rather than written
 * again in a component the corpus would have to be rewritten into. Pairing the two is a
 * rendering rule: `pairBodyFigures` rewrites that pair into one figure node, and the
 * list item stops rendering on its own.
 *
 * The rule is stated here, apart from the transformer that runs it
 * (`content.transformers.ts`), because the frame renders what it produces and so needs
 * the same tag name: a module that also reached for the filesystem could not be read
 * from both sides.
 */

import type { ImageVariant } from '../contracts/image-delivery.contract'

/**
 * One node of the renderer's minimal body tree: a tag, its props, then its children.
 * A leaf is the text itself.
 */
export type BodyNode = string | BodyElement

/** The element arm of a body node: a tag, its props, then its children. */
export type BodyElement = [string, Record<string, unknown>, ...BodyNode[]]

/** The tag a figure is emitted as; `PublishedDetail.vue` maps it onto the component. */
export const figureTag = 'published-figure'

/**
 * What an image is captioned with: the author's own words and the figure's place among
 * the page's captioned figures.
 *
 * The two are one value because a figure is numbered exactly when it is captioned — an
 * image the author gave no words is not the first, second or third of anything a reader
 * could name — and keeping them apart would let a node say it was numbered but silent.
 */
export interface FigureCaption {
  words: string
  number: number
}

/** The image's own pixel dimensions, so the page holds its space while it loads. */
export interface IntrinsicSize {
  width: number
  height: number
}

/**
 * What a figure node carries, which is exactly what the component renders.
 *
 * `variants` is what a visitor downloads instead of `src` where the build found a
 * smaller way to send the same picture; `src` stays the committed file, which is both
 * the fallback for a browser that takes none of them and the thing the offer is
 * measured against. `image-delivery.contract.ts` owns every decision behind the list,
 * and it is absent rather than empty where there was nothing worth offering.
 *
 * `dark` is the picture dark mode shows instead, where one is committed beside `src`.
 * It has the same shape and the same words, so it states only what differs.
 */
export type FigureProps = Partial<IntrinsicSize> & {
  src: string
  alt?: string
  caption?: FigureCaption
  variants?: readonly ImageVariant[]
  dark?: { src: string, variants?: readonly ImageVariant[] }
}

export function isElement(node: BodyNode): node is BodyElement {
  return Array.isArray(node)
}

/** A figure as a body node, so only this module knows how one is spelled. */
export function figureNode(props: FigureProps): BodyNode {
  return [figureTag, props]
}

export function isFigure(node: BodyNode): node is [string, FigureProps] {
  return isElement(node) && node[0] === figureTag
}

/** The one child of an element, when that element is this tag and has exactly one. */
function onlyChildOf(node: BodyNode, tag: string): BodyNode | undefined {
  return isElement(node) && node[0] === tag && node.length === 3 ? node[2] : undefined
}

/**
 * The author's words from a one-item list, when that is all the list is.
 *
 * A list of several items is prose the document is making a point with, and an item
 * holding anything but text is carrying markup a caption has no room for — the design
 * system keeps a caption to the author's words, links included out.
 */
function captionWordsOf(node: BodyNode | undefined): string | undefined {
  const item = node === undefined ? undefined : onlyChildOf(node, 'ul')

  if (item === undefined || !isElement(item) || item[0] !== 'li' || item.length < 3) {
    return undefined
  }

  const words = item.slice(2)

  return words.every(word => typeof word === 'string') ? (words as string[]).join('') : undefined
}

/** The image of a paragraph that holds one, when the image is the whole of it. */
function loneImageOf(node: BodyNode): { src: string, alt?: string } | undefined {
  const image = onlyChildOf(node, 'p')

  if (image === undefined || !isElement(image) || image[0] !== 'img' || typeof image[1].src !== 'string') {
    return undefined
  }

  const { src, alt } = image[1] as { src: string, alt?: string }

  return { src, ...(alt === undefined ? {} : { alt }) }
}

/**
 * Every image in a body as a figure, captioned by the list item before it where the
 * author wrote one.
 *
 * Figures are numbered in page order, counting only the captioned ones: an image with
 * no words of its own — a demo recording, an older post's screenshot — says nothing a
 * number would point at, and its alt text is a description for a reader who cannot see
 * it rather than a caption for one who can.
 *
 * Only the body's own sequence is walked. A screenshot in this corpus is always a
 * paragraph of its own between other blocks, which is what makes "the list item before
 * it" a thing that can be said at all; `tests/contracts/content-corpus.test.ts` holds
 * the corpus to that.
 */
export function pairBodyFigures(nodes: readonly BodyNode[]): BodyNode[] {
  const paired: BodyNode[] = []
  let number = 0

  for (const node of nodes) {
    const image = loneImageOf(node)

    if (!image) {
      paired.push(node)
      continue
    }

    const words = captionWordsOf(paired.at(-1))

    // The list item is consumed by the figure it captions, so it no longer renders.
    if (words !== undefined) {
      paired.pop()
      number += 1
    }

    paired.push(figureNode({
      ...image,
      ...(words === undefined ? {} : { caption: { words, number } })
    }))
  }

  return paired
}
