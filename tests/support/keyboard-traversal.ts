import type { Page } from '@playwright/test'

/**
 * What a keyboard visitor actually experiences on one rendered page: where the Tab key
 * takes them, in what order, and whether they can see where they are.
 *
 * The traversal is driven rather than inferred. Reading a page's `tabindex` attributes
 * would describe what the markup intends; pressing Tab describes what the browser does
 * with the composed result of the shell, the framework's own focus management, and
 * whatever a content module rendered inside it — which is the only thing a visitor
 * meets.
 */

export interface TabStop {
  /** Position of the focused element in document order; the reading-order evidence. */
  position: number
  /** Enough of the element to name it in a failure, without asserting its markup. */
  description: string
  /** Whether the browser paints a focus indicator the visitor can actually see. */
  focusVisible: boolean
}

/**
 * The elements a visitor can reach with Tab, as the browser counts them. `tabIndex >= 0`
 * excludes the programmatic targets the shell uses — the main-content landmark takes
 * focus from the skip link but is not a stop on the way there.
 *
 * A radio group is one stop, at its checked radio, and the arrow keys move inside it. So a
 * radio left unchecked beside a checked one is not a stop of its own.
 */
export async function countTabbableElements(page: Page): Promise<number> {
  return await page.evaluate(() => Array
    .from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]'))
    .filter(element => element.tabIndex >= 0 && element.checkVisibility() && !element.matches(':disabled'))
    .filter(element => !(element instanceof HTMLInputElement && element.type === 'radio' && !element.checked
      && document.querySelector(`input[type="radio"][name="${CSS.escape(element.name)}"]:checked`)))
    .length)
}

/**
 * How a control and its immediate surroundings are painted.
 *
 * A focus indicator is not reliably drawn on the focused element: the themed cards draw
 * theirs on the wrapper the link overlays, and a prose link wrapping inline code moves
 * the outline onto the `code` element inside it. Naming any one of those places would
 * make the check an assertion about the theme rather than about the visitor, so the
 * signature covers the control's own box, a few ancestors, and a few descendants, and
 * focus visibility is decided by whether that picture changes at all when focus lands.
 *
 * It has to be one self-contained function because it is evaluated in the page, once
 * with focus present and once with it removed.
 */
function paintedSignature(position: number): string {
  const element = position < 0
    ? document.activeElement
    : document.querySelectorAll('*')[position]

  if (!element) {
    return ''
  }

  const scope: Element[] = []
  for (let ancestor: Element | null = element; ancestor && scope.length < 4; ancestor = ancestor.parentElement) {
    scope.push(ancestor)
  }
  scope.push(...Array.from(element.querySelectorAll('*')).slice(0, 5))

  return scope
    .map(node => [undefined, '::before', '::after']
      .map((pseudo) => {
        const style = getComputedStyle(node, pseudo)
        return [style.outline, style.boxShadow, style.backgroundColor, style.color, style.textDecoration].join('|')
      })
      .join(';'))
    .join('||')
}

/**
 * Where focus currently is, and enough of it to name in a failure. A control is named
 * by the text it shows, not all the text it holds: the Menu button keeps both its
 * labels and hides the one not in force.
 */
function describeFocus(): { position: number, description: string } {
  const active = document.activeElement as HTMLElement | null

  if (!active || active === document.body) {
    return { position: -1, description: 'the document body' }
  }

  return {
    position: Array.prototype.indexOf.call(document.querySelectorAll('*'), active),
    description: `${active.tagName.toLowerCase()} "${(active.getAttribute('aria-label') ?? active.innerText ?? '').trim().slice(0, 40)}"`
  }
}

/**
 * Presses Tab the given number of times and reports each stop.
 *
 * Transitions are switched off first. Every appearance the check reads is sampled the
 * instant focus moves, and a control whose indicator fades in over 150ms would
 * otherwise be measured mid-fade — a timing artefact rather than a finding.
 */
export async function tabThrough(page: Page, stops: number): Promise<TabStop[]> {
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; animation: none !important; }'
  })

  const focused: { position: number, description: string, signature: string }[] = []

  for (let step = 0; step < stops; step++) {
    await page.keyboard.press('Tab')

    focused.push({
      ...await page.evaluate(describeFocus),
      signature: await page.evaluate(paintedSignature, -1)
    })
  }

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

  const traversal: TabStop[] = []
  for (const stop of focused) {
    const resting = stop.position < 0 ? '' : await page.evaluate(paintedSignature, stop.position)

    traversal.push({
      position: stop.position,
      description: stop.description,
      focusVisible: stop.signature !== '' && stop.signature !== resting
    })
  }

  return traversal
}

/**
 * The stops focus reached out of document order, named for a failure message.
 *
 * Tab order and reading order are the same question asked twice: pressing Tab as many
 * times as there are reachable controls must visit each of them once, forwards. A stop
 * at or behind the position of the one before it is focus going backwards or standing
 * still, which is the only shape that failure takes.
 */
export function stopsOutOfOrder(traversal: readonly TabStop[]): string[] {
  return traversal
    .filter((stop, index) => {
      const previous = traversal[index - 1]
      return previous !== undefined && stop.position <= previous.position
    })
    .map(stop => stop.description)
}

/** The stops focus reached without the visitor being shown where it went. */
export function stopsWithoutIndicator(traversal: readonly TabStop[]): string[] {
  return traversal.filter(stop => !stop.focusVisible).map(stop => stop.description)
}

/** The element that currently holds focus, named the way the shell addresses it. */
export async function focusedDescription(page: Page): Promise<string> {
  return await page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null
    return active ? `${active.tagName.toLowerCase()}#${active.id}` : 'none'
  })
}
