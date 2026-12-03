import type { Page } from '@playwright/test'

/**
 * The design system's rules about form, as questions a browser can answer.
 *
 * Most of what the design decides is a judgement — whether a page reads as a document,
 * whether one large line carries it — and no test holds those. What lives here is the
 * part that is a fact about a rendered element: the weights the type comes in, the
 * corners a shape may have, the sizes the scale contains, that nothing moves, and that
 * nothing is lifted off the page. Each is stated once, and every Rendered surface is
 * asked all of them, so a rule cannot hold on the page somebody checked and lapse on
 * the next one.
 *
 * They are measured rather than read out of the stylesheets on purpose. The framework
 * ships its own treatment for every element it renders, and this site overrides those
 * by name; what a class list says is therefore no evidence at all about what a visitor
 * sees, and several rules were kept only because an override happened to win a cascade
 * nobody had checked. The browser is the only reader that settles it.
 *
 * Contrast is deliberately absent: `palette-output.test.ts` measures every Pairing in
 * both Colour modes, and measuring it twice in two ways would mean two answers to
 * maintain. One colour rule is here, though, and it is here because that test cannot
 * reach it: where the Accent is spent is held there by a regex over `class="text-primary"`
 * in the generated HTML, which sees a class and not a colour. An element painted in the
 * Accent by a stylesheet rather than by that class is invisible to it, and this sweep's
 * whole premise is that a class list is no evidence. So the Accent is asked of the
 * rendered colour here, once.
 */

/**
 * The two weights the design has, as the browser reports them.
 *
 * `main.css` sets `font-synthesis-weight: none` and only these two cuts are declared,
 * so a page asking for 700 has always been *drawn* at 500 — which is exactly why this
 * is checked at all. A request the browser quietly rounds is invisible by looking, and
 * stays in the markup until a third cut is added and it suddenly means something.
 */
export const allowedFontWeights = ['400', '500']

/**
 * The type scale, in CSS pixels, desktop and phone together.
 *
 * Both sets are allowed at every width rather than one per breakpoint: a surface is
 * built from several rules, only some of which change at 920px, so which member of the
 * scale a given line lands on is the page's business. What the rule forbids is a size
 * that is not on the scale at all.
 */
export const typeScale = [44, 28, 24, 22, 20, 18, 16, 14]

/**
 * The smallest type the design allows, which is where code parts from the scale: it is
 * set as a ratio of the text around it rather than at a size of its own, so it lands
 * between the scale's steps by design and is held to the floor instead.
 */
export const smallestTypeSize = 14

/**
 * The width below which the floor lifts off a fenced block, which is the design's one
 * exception to it: a block never wraps, so on a phone the alternative to a smaller size
 * is a line a reader has to drag sideways to finish. It is stated as the breakpoint the
 * navigation collapses at, because that is the width the design calls a phone.
 *
 * It reaches a fenced block alone. Inline code sits in a sentence and wraps with it, so
 * nothing buys anything by shrinking it — and inline code is exactly where the floor
 * was being missed when this sweep started, at 13.44px inside a 16px description. An
 * exception written as "code on a phone" rather than "a block on a phone" would have
 * let that regression back in at the one width nobody looks at.
 */
export const phoneWidth = 600

/** The two corners the design has. Nothing is a pill and nothing is a card. */
export const allowedCornerRadii = [0, 2, 4]

/** One finding: which rule, which element, and what was measured. */
export interface DesignRuleFinding {
  rule: string
  element: string
  measured: string
}

/**
 * Every way one Rendered surface departs from the rules above, as the browser reports
 * it.
 *
 * Text rules are asked only of elements that carry text of their own. A paragraph's
 * computed size is inherited by every span inside it, so asking an ancestor as well
 * would report one line as several findings and bury the element that actually set it.
 */
export async function designRuleFindings(page: Page): Promise<DesignRuleFinding[]> {
  return page.evaluate(({ allowedFontWeights, typeScale, smallestTypeSize, phoneWidth, allowedCornerRadii }) => {
    /*
     * The Accent as this page actually paints it, taken from a probe rather than from
     * the contract, so the comparison below is between two colours the browser
     * resolved. Read once: it is the same in every element on the page.
     */
    const probe = document.createElement('span')
    probe.style.color = 'var(--accent)'
    document.body.append(probe)
    const accent = getComputedStyle(probe).color
    probe.remove()

    const onAPhone = window.innerWidth < phoneWidth

    const findings: { rule: string, element: string, measured: string }[] = []

    const describe = (element: Element): string => {
      const classes = typeof element.className === 'string' ? element.className.trim() : ''
      const words = (element.textContent ?? '').trim().slice(0, 32)

      return [
        element.tagName.toLowerCase(),
        classes === '' ? '' : `.${classes.split(/\s+/).slice(0, 3).join('.')}`,
        words === '' ? '' : ` "${words}"`
      ].join('')
    }

    /**
     * Whether a `box-shadow` value draws anything a reader can see.
     *
     * A framework component that composes its shadow from custom properties reports one
     * even when every layer has been turned off: the property is still set, and every
     * layer in it is zero-sized or fully transparent. The rule is about a page that
     * looks lifted off its ground, so it asks what is painted rather than what is
     * declared.
     */
    const paintsAShadow = (value: string): boolean =>
      value !== 'none' && value.split(/,(?![^(]*\))/).some(layer =>
        !/rgba\([^)]*,\s*0\)/.test(layer) && /\b[1-9]\d*px/.test(layer))

    for (const element of document.body.querySelectorAll('*')) {
      const style = getComputedStyle(element)
      const found = (rule: string, measured: string) => findings.push({ rule, element: describe(element), measured })

      // Nothing on the site transitions or animates, whatever a framework component
      // carries by default. A property of `none` is a declared transition of nothing,
      // which is how an override retires one rather than a thing that moves.
      if (style.transitionDuration !== '0s' && style.transitionProperty !== 'none') {
        found('motion', `transition ${style.transitionProperty} over ${style.transitionDuration}`)
      }

      if (style.animationName !== 'none') {
        found('motion', `animation ${style.animationName}`)
      }

      // Flat: the page has one ground, and nothing is lifted off it or tinted across it.
      if (paintsAShadow(style.boxShadow)) {
        found('flat', `box-shadow ${style.boxShadow}`)
      }

      if (style.backgroundImage.includes('gradient')) {
        found('flat', `background ${style.backgroundImage}`)
      }

      for (const corner of [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomLeftRadius,
        style.borderBottomRightRadius
      ]) {
        if (!allowedCornerRadii.includes(Number.parseFloat(corner))) {
          found('corners', `radius ${corner}`)
        }
      }

      /*
       * Whether this element draws text itself, rather than inheriting a treatment it
       * passes to a child that draws it. A paragraph holding a link draws both its own
       * words and the link's, so both are asked; a wrapper holding only the link is
       * asked nothing, because reporting it would name an element a reader cannot see
       * and bury the one that set the type.
       */
      const setsItsOwnText = [...element.childNodes]
        .some(node => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '')

      if (!setsItsOwnText) {
        continue
      }

      if (!allowedFontWeights.includes(style.fontWeight)) {
        found('weights', `font-weight ${style.fontWeight}`)
      }

      // The one italic on the site is a figure's caption text, which says so by name.
      if (style.fontStyle !== 'normal' && !element.classList.contains('published-figure-text')) {
        found('italic', `font-style ${style.fontStyle}`)
      }

      // A word the author did not write in capitals is a label decorated rather than a
      // label, which the content rules allow nowhere.
      if (style.textTransform === 'uppercase') {
        found('labels', 'text-transform uppercase')
      }

      // The Accent is spent on link text and nowhere else. A list marker, the current
      // contents entry and the focus ring are the design's other three, and none of
      // them is an element's own text colour, so this asks only about text.
      if (style.color === accent && element.closest('a') === null) {
        found('accent', `text painted ${style.color}`)
      }

      const size = Number.parseFloat(style.fontSize)
      const isCode = /mono/i.test(style.fontFamily)

      if (isCode && size < smallestTypeSize && !(onAPhone && element.closest('pre'))) {
        found('scale', `code at ${style.fontSize}`)
      }

      if (!isCode && !typeScale.includes(size)) {
        found('scale', `font-size ${style.fontSize}`)
      }

      // One serif for text and one monospace for code. A third family is a framework
      // component drawing in a stack this site never chose.
      if (!/noto serif|mono/i.test(style.fontFamily)) {
        found('one family', `font-family ${style.fontFamily}`)
      }
    }

    return findings
  }, { allowedFontWeights, typeScale, smallestTypeSize, phoneWidth, allowedCornerRadii })
}

/**
 * Every picture one Rendered surface draws, named by what a reader would call it.
 *
 * The colour-mode toggle is drawn as an inline SVG, so it is a picture by this reading
 * and is named as one; the imagery rule is about pictures of things, and the surfaces
 * it forbids them on carry the toggle like every other page.
 */
export async function renderedImagery(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.body.querySelectorAll('img, picture, svg, [style*="background-image"]')]
    .map((element) => {
      const source = element instanceof HTMLImageElement ? element.currentSrc || element.src : ''

      return `${element.tagName.toLowerCase()}${source === '' ? '' : ` ${new URL(source).pathname}`}`
    }))
}

/*
 * A note on the two readers above: neither is given the design's rules as data. What
 * counts as a violation is decided here, in the sweep, and what the page reports is
 * only what it measured — so a rule can be tightened without touching a page, and a
 * page cannot answer a question it was never asked.
 */
