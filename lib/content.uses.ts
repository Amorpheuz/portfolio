/**
 * The tool lists of the Uses page, and the key lists of the Keyboard pages under it, as
 * the design system's DefinitionList: the name in a 176px column and the one line the
 * author wrote about it beside.
 *
 * The authored Markdown already says both — a bullet names the tool, a hyphen, then the
 * sentence — so the pairing is a rendering rule over the parsed body rather than a
 * second authoring of the same words, exactly as a Figure takes its caption from the
 * list item above it. Every link, every word and the Terminal entry's nested list of
 * shells reach the page as the author wrote them; all this decides is which column each
 * falls in.
 *
 * The rule is stated here, apart from the transformer that runs it
 * (`content.transformers.ts`), so the page that renders its output and the build that
 * produces it agree on the tags without either reaching for the other's dependencies.
 * Only the section is a tag the page has to map; the definition list is a plain `dl`,
 * which the page styles without a component.
 */

import { isElement } from './content.figures'
import type { BodyElement, BodyNode } from './content.figures'

/** A named section of the page; `app/components/UsesDocument.vue` maps it onto `MarginSection`. */
export const usesSectionTag = 'uses-section'

/** What the margin calls the words the page opens with. */
export const usesOpeningName = 'Setup'

/**
 * What separates a name from its description: a hyphen with a space on either side.
 *
 * It is matched against the item's own text and never inside a child, because a name
 * may legitimately contain one — "WSL - Ubuntu" is the authored text of a single link,
 * and splitting there would leave the tool named "WSL" and described as "Ubuntu".
 */
const separator = ' - '

function isTag(node: BodyNode, tag: string): node is BodyElement {
  return isElement(node) && node[0] === tag
}

/**
 * An element's children. `slice` on a tuple widens to a union of every member type, so
 * the one assertion is here rather than at each of the three places that read them.
 */
function childrenOf(element: BodyElement): BodyNode[] {
  return element.slice(2) as BodyNode[]
}

/** A heading's own words, which is what the section is named by. */
function headingWords(heading: BodyElement) {
  return childrenOf(heading).filter(child => typeof child === 'string').join('')
}

/**
 * A name's links read as plain links — the tool's ink, underlined only on hover —
 * because the name column is a list of titles rather than a sentence with links in it.
 * A link inside the description stays a prose link, underlined at rest.
 */
function asPlainLink(node: BodyNode): BodyNode {
  return isTag(node, 'a') ? ['a', { ...node[1], class: 'plain-link' }, ...childrenOf(node)] : node
}

/**
 * One entry split into its two columns.
 *
 * Everything before the separator is the name, the rest is the description, and a child
 * that is not text — a link, a code span, the nested list — travels with whichever side
 * of the separator it sat on.
 */
function splitEntry(item: BodyElement, section: string) {
  const children = childrenOf(item)
  const at = children.findIndex(child => typeof child === 'string' && child.includes(separator))

  if (at === -1) {
    throw new Error(
      `A ${section} entry on the Uses page names nothing: every entry reads "Name${separator}description".`
    )
  }

  const text = children[at] as string
  const cut = text.indexOf(separator)
  const name = text.slice(0, cut).trimEnd()
  // Only the leading space is trimmed: a description ending in one runs into whatever
  // the author put after it, which is often a link.
  const description = text.slice(cut + separator.length).trimStart()

  return {
    name: [...children.slice(0, at), ...(name ? [name] : [])].map(asPlainLink),
    description: [...(description ? [description] : []), ...children.slice(at + 1)]
  }
}

function definitionList(list: BodyElement, section: string): BodyNode {
  return ['dl', {}, ...childrenOf(list).map((item) => {
    const { name, description } = splitEntry(item as BodyElement, section)

    return ['div', {}, ['dt', {}, ...name], ['dd', {}, ...description]] as BodyNode
  })]
}

/**
 * The page's opening, as About's and Home's are: the title on its own, across the frame,
 * then the words the author wrote under it in the reading column, with "Setup" in the
 * margin beside them. The name is set as the sections' names are but is not a heading,
 * because it names the paragraphs rather than opening a section, so it reaches the page
 * as a plain `margin-name`. The title and the copy are separate cells of the opening
 * rather than of one grid, so the grid's row gap is only ever the name to the copy.
 */
function usesOpening(opening: BodyNode[]): BodyNode {
  const [first, ...rest] = opening
  const [title, copy] = first && isTag(first, 'h1') ? [[first], rest] : [[], opening]

  return ['section', { 'class': 'uses-opening page-opening', 'aria-label': 'Introduction' },
    ...title,
    ...(copy.length
      ? [['div', { class: 'uses-introduction margin-grid' },
          ['div', { class: 'margin-name' }, usesOpeningName],
          ['div', { class: 'uses-introduction-copy' }, ...copy]
        ] as BodyNode]
      : [])
  ]
}

/**
 * The page as the frame renders it: an opening, one section per tool list, and the
 * closing credit.
 *
 * A section runs from its name to the end of its list, so the words the author wrote
 * before the first section and after the last stay the page's own rather than being
 * swept into the section beside them.
 */
export function sectionUsesDefinitions(nodes: BodyNode[]): BodyNode[] {
  const page: BodyNode[] = []
  const opening: BodyNode[] = []
  const closing: BodyNode[] = []
  let section: BodyElement | undefined

  for (const node of nodes) {
    if (isTag(node, 'h2')) {
      const name = headingWords(node)

      // Words that followed a finished section are only the page's closing if nothing
      // follows them. Another section does, so they belong to neither, and carrying
      // them to the foot of the page would move the author's paragraph several
      // sections from where they wrote it.
      if (closing.length) {
        throw new Error(
          `The Uses page puts words between its sections, above ${name}: a section's own `
          + 'words go under its name, and the page\'s closing words go after its last section.'
        )
      }

      section = [usesSectionTag, { title: name, titleId: node[1].id }]
      page.push(section)
      continue
    }

    if (!section) {
      (page.length ? closing : opening).push(node)
      continue
    }

    if (isTag(node, 'ul')) {
      section.push(definitionList(node, String(section[1].title)))
      section = undefined
      continue
    }

    section.push(node)
  }

  return [
    ...(opening.length ? [usesOpening(opening)] : []),
    ...page,
    ...(closing.length ? [['div', { class: 'column-note' }, ...closing] as BodyNode] : [])
  ]
}
