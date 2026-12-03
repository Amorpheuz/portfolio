import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { generatedDirectory, generatedDocuments, generatedStylesheets } from '../support/generated-tree'
import { colorTokens, contrastRatio, declarationsIn, readPalette } from '../support/palette'
import { stockHighlightThemes } from '../../contracts/highlighting.contract'
import type { ColorMode, ThemeToken } from '../support/palette'

/**
 * Whether every highlighted token the corpus actually produces is legible on the ground
 * the code block puts under it.
 *
 * This is asked of the generated output, of every document, because neither of the
 * other two places it could be asked can answer it. The palette contract measures the
 * site's own inks against the site's own grounds, and the inks over a code block are
 * neither — they belong to two published VS Code themes. The browser gate does measure
 * rendered code, but it samples one Published detail per Route namespace, and the
 * checker it runs skips any node whose visible text is entirely punctuation, which
 * exempts a large share of the tokens in any code block. A remedy judged by that gate
 * alone would look complete while most of the corpus went unread.
 *
 * So the ground is verified here against every colour every generated document paints,
 * and the browser gate is left to confirm in a real page what this establishes across
 * the whole corpus.
 *
 * Nothing here restates a theme's colours. What is asserted is that whichever colours
 * the published themes emit clear the floor on the ground this repository chose — which
 * stays true of a theme upgrade that recolours a token, and fails on one that darkens
 * a token past what the ground can carry.
 */

/** WCAG 2.1 AA for body text, the level the acceptance contract is written against. */
const bodyTextFloor = 4.5

/**
 * WCAG 2.1 AA for a non-text mark, which is what the rule down a highlighted line is.
 * The body-text floor is a text criterion and does not reach a border, so holding the
 * rule to it would be inventing a requirement; holding it to nothing would leave
 * “visible in both modes” a claim rather than a measurement.
 */
const nonTextFloor = 3

const palette = await readPalette()

/**
 * The two modes a token is painted in. The highlighter emits a third palette under
 * `--shiki-default`, selected only from `html .shiki span` — which the more specific
 * `html.light` and `html.dark` rules always beat, since the framework resolves a mode
 * class onto every document. Measuring it would rank a palette no visitor sees.
 */
const paintedModes = ['light', 'dark'] as const satisfies readonly ColorMode[]

interface HighlightedDocument {
  /** Output-relative path, so a failure names the document a reader can open. */
  path: string
  /** Every distinct colour the document paints, per mode. */
  painted: Record<ColorMode, string[]>
  /** The class list of every element the highlighter marked as a themed block. */
  blocks: string[]
}

const themedBlock = /<[a-z]+ class="([^"]*\bshiki-themes\b[^"]*)"/g

function readDocument(path: string, html: string): HighlightedDocument {
  const painted = Object.fromEntries(paintedModes.map((mode) => {
    const declared = new RegExp(`--shiki-${mode}:(#[0-9a-fA-F]{6})`, 'g')

    return [mode, [...new Set([...html.matchAll(declared)].map(([, color]) => color!.toLowerCase()))].toSorted()]
  })) as HighlightedDocument['painted']

  return {
    path,
    painted,
    blocks: [...html.matchAll(themedBlock)].map(([, classes]) => classes!)
  }
}

/** The theme names one block declares, which follow `shiki-themes` in its class list. */
function themesNamedBy(classes: string): string[] {
  const names = classes.split(/\s+/)

  return names.slice(names.indexOf('shiki-themes') + 1)
}

const documents = await Promise.all((await generatedDocuments()).map(async path =>
  readDocument(path, await readFile(new URL(path, generatedDirectory), 'utf8'))))

/**
 * The documents that carry highlighted code, which is what the assertions below are
 * about. A document without any is not a failure — most routes have no code on them.
 */
const highlighted = documents.filter(document => document.blocks.length > 0)

/**
 * Every stylesheet the build emitted, which is where a rule either exists or does not.
 *
 * A class list alone cannot answer that. A variant class naming a value Tailwind could
 * not compile lands in the document intact and paints nothing at all, so a marking made
 * of an arbitrary value can be present in every class list and invisible on every page.
 * The marking is therefore read from the rules the build wrote, matched back to the
 * classes the block carries.
 */
const stylesheets = await generatedStylesheets()

/**
 * A compiled rule reaching the marked lines inside any block carrying its class. The
 * class is read as escaped characters rather than as a run of ordinary ones, because a
 * class built from an arbitrary value carries escaped brackets and parentheses of its
 * own — and a pattern that stopped at the first of them would skip the one rule here
 * most able to be wrong.
 */
const markedLineRule = /:is\(\.((?:[^\s\\]|\\.)+) \*\)\.line\.highlight\s*\{([^}]*)\}/g

/**
 * What a marked line inside these blocks ends up declaring.
 *
 * Only rules whose class a block actually carries are read. The bundle also compiles the
 * framework's own tint, because the recipe naming it is still there to be scanned — it
 * simply reaches nothing once `tailwind-merge` has dropped it from the class list, and a
 * reader that took every `.line.highlight` rule in the bundle would report a Ground no
 * visitor is ever shown.
 *
 * Among the rules that do reach it, two declaring the same property is refused rather
 * than resolved. They are descendant variants of one shape and so carry identical
 * specificity, which leaves document order to decide — and document order is the one
 * thing reading files off disk cannot recover. Guessing it would put an unmeasured
 * cascade underneath every assertion below; failing on it says so out loud, and today
 * nothing collides.
 */
function markingOf(blocks: readonly string[]): Map<string, string> {
  const carried = new Set(blocks.flatMap(classes => classes.split(/\s+/)))
  const marking = new Map<string, string>()

  for (const [, selector, body] of stylesheets.join('\n').matchAll(markedLineRule)) {
    if (!carried.has(selector!.replaceAll('\\', ''))) {
      continue
    }
    for (const [property, value] of declarationsIn(body!)) {
      const standing = marking.get(property)
      if (standing !== undefined && standing !== value) {
        throw new Error(`Two rules the block carries both set ${property} on a marked line, `
          + `"${standing}" and "${value}", so which one paints is decided by an order this cannot read`)
      }
      marking.set(property, value)
    }
  }

  return marking
}

/**
 * The theme token a compiled colour resolves through.
 *
 * Every colour in the marking is required to be one, and not because it reads better: a
 * token is what the palette contract measures, so a marking stated as a token is one the
 * rest of these measurements already reach. A literal colour would sit outside all of
 * them, which is worth failing on rather than passing over.
 */
function tokenBehind(value: string | undefined): ThemeToken {
  const named = value?.match(/^var\(--ui-([a-z-]+)\)/)?.[1]
  const token = colorTokens.find(candidate => candidate === named)

  if (!token) {
    throw new Error(`"${value}" is not one of the theme tokens this palette measures`)
  }

  return token
}

const marking = markingOf(highlighted.flatMap(document => document.blocks))

/**
 * What the block pads an ordinary line by, which a marked line has to end up matching.
 * Read from the compiled rule for the `px-` utility the blocks themselves carry, so the
 * answer is the build's rather than a length restated here. The leading `}` or `,`
 * keeps a longer class ending in the same name, such as a breakpoint variant, from
 * answering in its place.
 */
const blockPadding = (() => {
  const utilities = new Set(highlighted.flatMap(document => document.blocks)
    .flatMap(classes => classes.split(/\s+/).filter(name => name.startsWith('px-'))))

  if (utilities.size !== 1) {
    throw new Error(`The code blocks carry ${utilities.size} inline padding utilities rather than one: ${[...utilities].join(', ')}`)
  }

  // The class as the stylesheet spells it, with its brackets escaped, then as a pattern.
  const [utility] = utilities
  const selector = utility!.replace(/[^\w-]/g, character => `\\${character}`)
  const pattern = selector.replace(/[\\()[\]{}.*+?^$|]/g, character => `\\${character}`)
  const declared = stylesheets.join('\n').match(new RegExp(`[},]\\.${pattern}\\{padding-inline:([^;}]+)`))?.[1]

  if (!declared) {
    throw new Error(`No compiled \`${utility}\` rule states the padding the code block puts on an ordinary line`)
  }

  return declared
})()

describe('Generated syntax highlighting', () => {
  it('carries highlighted code in the generated output at all', () => {
    // Without this, every assertion below would pass on an empty set — which is exactly
    // how a build that stopped highlighting would look.
    expect(highlighted.map(document => document.path)).not.toEqual([])
  })

  it('highlights with the published themes the highlighting contract names, and no others', () => {
    // Read as the exact set each block declares rather than as an absence of the
    // framework's theme by name: a build that picked up some third theme, called
    // neither of those things, would satisfy a check written the other way round.
    const named = new Set(highlighted.flatMap(document => document.blocks).flatMap(themesNamedBy))

    expect([...named].toSorted()).toEqual([...stockHighlightThemes].toSorted())
  })

  it('sets every block on the code Ground rather than on the shared muted Ground', () => {
    // The whole remedy is that the block stopped inheriting `bg-muted`, so a class list
    // that still carries it — or that never gained the replacement, because the merge
    // dropped it — is the failure this file exists to prevent.
    const wrong = highlighted.filter(document =>
      document.blocks.some(classes => !/\bbg-code\b/.test(classes) || /\bbg-muted\b/.test(classes)))

    expect(wrong.map(document => document.path)).toEqual([])
  })
})

/**
 * How a highlighted line is marked, which this repository had to answer for itself.
 *
 * The framework marks one by tinting it — the `pre` recipe carries
 * `**:[.line.highlight]:bg-accented/50!` — which composites a second Ground under the
 * published themes' Inks. That Ground cannot be made to work here. The tint drops
 * Light+'s darkest Ink to 4.18:1, and no lighter tint saves it: the code Ground clears
 * that Ink by only 4.60:1, so any darkening at all spends more than the whole margin.
 * Dark+ would survive the tint on its raised Ground, at 4.67:1, but a line marked by a
 * tint in one mode and by something else in the other is two markings, not one.
 *
 * The line is marked by form instead — a rule down its left edge, taken out of the
 * line's own padding so no character moves — and the Ground is left exactly as it was.
 * That last part is what matters most here: because the marked line and an ordinary one
 * stand on the same Ground, the measurements below already cover both, and a highlighted
 * line needs no separate promise about its tokens.
 */
describe('The line a block marks as highlighted', () => {
  it('stands on the code Ground, which is what leaves it nothing extra to measure', () => {
    expect(tokenBehind(marking.get('background-color'))).toBe('bg-code')
  })

  it('is marked by a rule the build compiled, and not merely by a class naming one', () => {
    expect(marking.get('border-left-width')).toBe('2px')
    expect(tokenBehind(marking.get('border-color'))).toBe('border-inverted')
  })

  it('shifts no character, by taking the rule out of the padding the line already had', () => {
    // The line's text starts at the negative margin plus the rule plus the padding, so
    // the padding has to give up exactly the rule's width and no other amount. Anything
    // else and every marked line steps sideways from the ones around it — which is a
    // worse way to mark a line than not marking it.
    //
    // Both halves are read back from the build rather than restated here, because the
    // width is written twice in `app.config.ts` — once as the rule, once inside the
    // padding — and two literals that must agree are exactly what this should catch.
    // The minifier may write the subtraction as adding the negated rule, leading with
    // the constant, so either spelling of the same length is accepted and no other.
    const rule = marking.get('border-left-width')
    expect([`calc(${blockPadding} - ${rule})`, `calc(-${rule} + ${blockPadding})`])
      .toContain(marking.get('padding-inline'))
    // And the line reaches out by exactly the padding it then gives back. The minifier
    // may drop the spaces around the product, so they are not part of the comparison.
    expect(marking.get('margin-inline')?.replaceAll(' ', '')).toBe(`calc(${blockPadding}*-1)`.replaceAll(' ', ''))
  })

  it('moves nothing else about the line', () => {
    // Stated as the whole set rather than as the absence of any one property. Every
    // other Pairing is untouched because nothing in this marking names one — the
    // ordinary line, inline code and the quiet panels are reached by no selector here —
    // and the way that would quietly stop being true is a seventh declaration arriving
    // on this line, which is the one thing an absence check would not notice.
    expect([...marking.keys()].toSorted()).toEqual([
      'background-color',
      'border-color',
      'border-left-style',
      'border-left-width',
      'margin-inline',
      'padding-inline'
    ])
  })
})

describe.each(paintedModes)('the rule marking a highlighted line in %s mode', (mode) => {
  it('stands off the code Ground by distance rather than by hue', () => {
    // Drawn in the strongest Ink of each mode, which is a colour the palette already
    // uses for text rather than a hue. What makes it visible is how far it is
    // from the Ground, not what colour it is — so it reads the same to a visitor who
    // cannot separate the two hues, and it survives an Inversion by being restated from
    // the opposite end rather than by being kept.
    const ground = palette.framework[mode]['bg-code']
    const rule = palette.framework[mode][tokenBehind(marking.get('border-color'))]

    expect(contrastRatio(rule, ground)).toBeGreaterThanOrEqual(nonTextFloor)
  })
})

describe.each(paintedModes)('every token the corpus paints in %s mode', (mode) => {
  const ground = palette.framework[mode]['bg-code']

  it('clears the body-text floor on that Ground, in every generated document', () => {
    const failing = highlighted.flatMap(document => document.painted[mode]
      .filter(color => contrastRatio(color, ground) < bodyTextFloor)
      .map(color => `${document.path}: ${color} on ${ground} is ${contrastRatio(color, ground).toFixed(2)}:1`))

    expect([...new Set(failing)].toSorted()).toEqual([])
  })
})
