/**
 * Which links open in a new tab, and how one that does is marked.
 *
 * A link leaves the site in a tab of its own when it goes to another origin, or when it
 * is a PDF: the browser opens that in its own viewer rather than as a page of the site,
 * so it leaves the site just as surely even from the site's own origin. The Published
 * resume is the one PDF the site links to today.
 *
 * Nothing on the page changes for a sighted reader. The design system's one-icon rule
 * leaves no room for an arrow beside the link, so the warning is words only assistive
 * technology reads: the link's accessible name is its own words and then the notice.
 * The name is set as a label rather than as hidden text inside the link, because any
 * element after a link's last letter breaks the kerning between that letter and the
 * punctuation after it, and nudges the rest of the line sideways.
 *
 * The rule is stated here, apart from both of its callers, because it has two: the
 * content transformer marks the links authored in Markdown while a document is parsed
 * (`content.transformers.ts`), and `DestinationLink` marks the ones the components
 * write. Keeping it free of the filesystem is what lets both import it.
 */

import { isElement } from './content.figures'
import type { BodyNode } from './content.figures'

/** What a link that opens a new tab carries, besides its destination. */
export const newTabTarget = '_blank'

/**
 * The page a new tab opens gets no handle on this one and is not told where the
 * reader came from.
 */
const newTabRel = ['noopener', 'noreferrer'] as const

/** What the reader hears after the link's own words; the leading space parts the two. */
export const newTabNotice = ' (opens in new tab)'

/**
 * A destination read against the site's origin. The rule also runs in the browser, so
 * this is the constructor rather than `URL.parse`, which older browsers lack.
 */
function parsed(href: string, origin: string): URL | undefined {
  try {
    return new URL(href, origin)
  } catch {
    return undefined
  }
}

/**
 * Whether a link opens in a new tab.
 *
 * `origin` is the site's own, and a destination is read against it rather than against
 * wherever the page happens to be served, so a preview or a local build decides every
 * link exactly as the deployed site does. A mail address, an anchor or a path is not
 * another origin, and neither is a page of the site written out in full.
 */
export function opensInNewTab(href: string, origin: string): boolean {
  const destination = parsed(href, origin)

  if (destination === undefined || (destination.protocol !== 'https:' && destination.protocol !== 'http:')) {
    return false
  }

  return destination.origin !== origin || destination.pathname.toLowerCase().endsWith('.pdf')
}

/**
 * A `rel` the parser or an author already set, with the two new-tab tokens added.
 *
 * The Markdown parser marks every absolute link `nofollow` and that stays as it was.
 * It is also why the tokens are written here rather than left to the link components,
 * which add `noopener noreferrer` to a new-tab link only when it carries no `rel` of
 * its own: the parser's `nofollow` would stand alone. The value is written as one
 * space-separated string, because a list reaches the page joined with commas, which no
 * browser reads as two tokens.
 */
function withNewTabRel(rel: unknown): string {
  const tokens = Array.isArray(rel) ? rel.map(String) : typeof rel === 'string' ? rel.split(/\s+/) : []

  return [...new Set([...tokens.filter(Boolean), ...newTabRel])].join(' ')
}

/**
 * The accessible name of a link that opens a new tab: the words it already goes by,
 * then the notice.
 *
 * The name begins with exactly the words on screen, so a reader who calls the link by
 * what they see still reaches it by voice. A name that already ends with the notice is
 * left as it is, so a link is never announced as opening a new tab twice.
 */
export function newTabLabel(words: string): string {
  const name = words.replaceAll(/\s+/g, ' ').trim()

  return name.endsWith(newTabNotice) ? name : `${name}${newTabNotice}`
}

/** Every word under a node, in order, whatever elements it sits inside. */
function wordsOf(nodes: readonly BodyNode[]): string {
  return nodes.map(node => isElement(node) ? wordsOf(node.slice(2) as BodyNode[]) : node).join('')
}

function markNode(node: BodyNode, origin: string): BodyNode {
  if (!isElement(node)) {
    return node
  }

  const [tag, props, ...children] = node
  const marked = children.map(child => markNode(child, origin))

  if (tag !== 'a' || typeof props.href !== 'string' || !opensInNewTab(props.href, origin)) {
    return [tag, props, ...marked]
  }

  // A label the author gave the link is what it is called, so the notice follows that.
  // The parser hands an attribute written in HTML over by its DOM name.
  const { ariaLabel, 'aria-label': label = ariaLabel, ...rest } = props
  const words = typeof label === 'string' ? label : wordsOf(marked)

  return [
    tag,
    { ...rest, 'target': newTabTarget, 'rel': withNewTabRel(props.rel), 'aria-label': newTabLabel(words) },
    ...marked
  ]
}

/**
 * Every link in a body that opens a new tab, marked as one: the target, the `rel` and
 * the accessible name, with its children untouched.
 *
 * A link is found wherever it sits — in a heading, a list, a definition list's name
 * column — and nothing else in the tree changes, so the pass can run after any other.
 * A heading's self-link is not in the body at all: the frame adds it while rendering,
 * and it is an anchor on the page besides.
 */
export function markNewTabLinks(nodes: readonly BodyNode[], origin: string): BodyNode[] {
  return nodes.map(node => markNode(node, origin))
}
