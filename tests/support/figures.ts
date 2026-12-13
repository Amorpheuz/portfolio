import { readFile } from 'node:fs/promises'
import { generatedDirectory, generatedDocuments } from './generated-tree'

/**
 * The generated documents that carry Figures, and how one is found inside them.
 *
 * Two seams read the same figures for different reasons — one asks what each says
 * (its caption, its number, the size it reserves), the other what each offers (its
 * variants and their widths) — so what they share is only the finding: which documents
 * to look in, and where one figure ends. Both would otherwise carry the same regex,
 * and a markup change would have to be noticed twice.
 */

/** One generated Published detail: a project or a post, and the document written for it. */
export interface PublishedDetail {
  path: string
  html: string
}

/**
 * Every Published detail a build wrote. Only these carry figures: the indexes have no
 * thumbnails and the editorial pages render no pictures.
 */
export async function publishedDetails(): Promise<PublishedDetail[]> {
  return Promise.all((await generatedDocuments())
    .filter(path => /^(projects|posts)\/[^/]+\.html$/.test(path))
    .map(async path => ({ path, html: await readFile(new URL(path, generatedDirectory), 'utf8') })))
}

/** The markup inside each Figure of one document, in page order. */
export function figureFragments(html: string): string[] {
  return [...html.matchAll(/<figure class="published-figure"[^>]*>(.*?)<\/figure>/gs)]
    .map(([, figure]) => figure!)
}

/**
 * The markup of each picture inside one Figure: one, or two where the picture has a dark
 * counterpart, light first.
 */
export function pictureFragments(figure: string): string[] {
  return [...figure.matchAll(/<picture[^>]*>(.*?)<\/picture>/gs)].map(([, picture]) => picture!)
}

/** One document with its figures removed, for asking what is *not* inside one. */
export function outsideFigures(html: string): string {
  return html.replaceAll(/<figure class="published-figure"[^>]*>.*?<\/figure>/gs, '')
}
