import { readFile } from 'node:fs/promises'
import { neutralPaletteName } from '../../contracts/palette.contract'

/**
 * What each colour token actually paints, in each colour mode.
 *
 * Two sets of tokens are read here, and one is resolved through the other. The site's
 * own palette is the eleven tokens the design system names — three Grounds, four Inks,
 * the rule, the Accent and its two companions — stated outright for each mode. Nuxt UI's
 * token set is what today's components paint with, and the site points every colour in
 * it at one of those eleven, so a framework component and a page built from the design
 * system answer from the same palette.
 *
 * Answering "what colour is `text-dimmed` in dark mode" therefore means composing the
 * framework's declarations with the site's and following each reference to the end,
 * which is what this module does: the palette is read as the effective result, not as
 * the diff that produced it.
 *
 * The framework stylesheet is read from the pinned dependency rather than copied here,
 * so an upgrade that reintroduces a pure white or re-points a tier is caught by the same
 * assertions rather than silently agreeing with a stale transcript.
 */

const repositoryRoot = new URL('../../', import.meta.url)
const sitePalette = new URL('app/assets/css/palette.css', repositoryRoot)
const frameworkTokens = new URL('node_modules/@nuxt/ui/dist/runtime/index.css', repositoryRoot)

/** The eleven steps every Tailwind-shaped colour ramp carries. */
export const rampSteps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/** The palette's Grounds, by role: the page, the raised fill, the code block, inline code. */
export const siteGrounds = ['surface', 'surface-raised', 'surface-code', 'surface-code-inline'] as const

/** The four Inks, strongest first — ordered as the design system orders them. */
export const inks = ['ink', 'ink-secondary', 'ink-muted', 'ink-subtle'] as const

/**
 * The Accent and the two colours derived from it: the resting underline under a prose
 * link and the text-selection fill. They are the only tokens allowed a hue, and they
 * share one, which is what lets the Accent be re-chosen by re-deriving the other two.
 */
export const accentTokens = ['accent', 'accent-underline', 'selection'] as const

/** The site's own palette, named as the design system names it and as the stylesheet states it. */
export const siteTokens = [...siteGrounds, ...inks, 'rule', ...accentTokens] as const

/**
 * Every palette token that must be Warm: all of them but the Accent and its companions,
 * which carry the one hue, and the code Ground, whose light value is a published theme's
 * own editor white rather than a colour this palette chose.
 */
const unwarmed: readonly string[] = [...accentTokens, 'surface-code']
export const neutralTokens = siteTokens.filter(token => !unwarmed.includes(token))

/**
 * The colour-carrying half of Nuxt UI's token set, named as the framework names it
 * minus the `--ui-` prefix. The remaining tokens are lengths and radii.
 */
const textTokens = ['text-dimmed', 'text-muted', 'text-toned', 'text', 'text-highlighted', 'text-inverted'] as const
/** The Grounds, named as the framework names the tokens that carry them. */
export const groundTokens = ['bg', 'bg-muted', 'bg-elevated', 'bg-accented', 'bg-inverted'] as const
const borderTokens = ['border', 'border-muted', 'border-accented', 'border-inverted'] as const

/**
 * The code block's own Ground, which is the one token in this set the site did not
 * choose freely; `surface-code` is the palette colour it resolves through.
 *
 * Code is highlighted with unmodified VS Code Light+ and Dark+, so the Inks over this
 * Ground are the published themes' and not the palette's. What is left to choose is the
 * Ground under them, and it is chosen to be one each theme clears on rather than the one
 * the design would hand it — which is why it is measured here, alongside the
 * palette, rather than treated as styling.
 */
export const codeTokens = ['bg-code'] as const

/**
 * The token every framework mark of Emphasis resolves through: a prose link, a focus
 * ring, a solid fill. It is the one colour token the framework does not resolve through
 * its neutral ramp — left alone it answers with a hue of the framework's choosing — so
 * it is measured alongside the rest, which is what makes "the Accent is the only hue
 * the theme paints" a question this file can answer rather than a claim in a comment.
 */
const emphasisTokens = ['primary'] as const

/** Every framework token that carries a colour, which is every token these measurements reach. */
export const colorTokens = [...textTokens, ...groundTokens, ...borderTokens, ...emphasisTokens, ...codeTokens] as const

/** The two colour modes, which are the two palettes a visitor can arrive in. */
export const colorModes = ['light', 'dark'] as const

/** The five tiers of the framework's text ladder, ordered from the ground outward. */
export const textLadder = ['text-dimmed', 'text-muted', 'text-toned', 'text', 'text-highlighted'] as const

export type ColorMode = typeof colorModes[number]
export type GroundToken = typeof groundTokens[number]
export type ThemeToken = typeof colorTokens[number]
export type SiteToken = typeof siteTokens[number]

export interface Palette {
  /** The ramp `neutralPaletteName` selects, step to `#rrggbb`. */
  ramp: Record<number, string>
  /** The site's own tokens, per mode, as `#rrggbb`. */
  site: Record<ColorMode, Record<SiteToken, string>>
  /** Every framework colour token's resolved `#rrggbb`, per mode. */
  framework: Record<ColorMode, Record<ThemeToken, string>>
}

interface Block {
  selectors: string[]
  declarations: Map<string, string>
}

/**
 * The declarations one block body states, later winning over earlier within it. Exported
 * because a caller reading a single compiled rule needs exactly this and nothing around
 * it — a rule's body is the same shape wherever it is found.
 */
export function declarationsIn(body: string): Map<string, string> {
  const declarations = new Map<string, string>()

  for (const declaration of body.split(';')) {
    const separator = declaration.indexOf(':')
    if (separator === -1) {
      continue
    }
    declarations.set(declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim())
  }

  return declarations
}

/**
 * Declaration blocks, innermost only. The pattern cannot match a block containing a
 * nested one, so at-rule wrappers such as `@layer theme { … }` are stepped over and
 * their contents matched instead — while `@theme static { … }`, which nests nothing,
 * is returned under its own name.
 */
function readBlocks(css: string): Block[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const blocks: Block[] = []

  for (const [, selector, body] of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    blocks.push({
      selectors: selector.split(',').map(one => one.trim()),
      declarations: declarationsIn(body)
    })
  }

  return blocks
}

/**
 * Every declaration a mode's selectors carry, in source order, so a later block
 * overriding an earlier one resolves the way the cascade will.
 *
 * A dark document matches `:root` as well as `.dark`, and the two carry identical
 * specificity — so a `:root` block placed after a `.dark` block wins in dark mode,
 * however plainly it reads as a light-mode declaration. Modelling dark as `.dark`
 * alone hides exactly that, which is the mistake this once made: a light ground
 * stated on `:root` silently became the dark ground too.
 */
function declarationsFor(blocks: readonly Block[], mode: ColorMode): Map<string, string> {
  const applicable = mode === 'dark' ? [':root', '.dark'] : [':root', ':host', '.light']
  const resolved = new Map<string, string>()

  for (const block of blocks) {
    if (!block.selectors.some(selector => applicable.includes(selector))) {
      continue
    }
    for (const [property, value] of block.declarations) {
      resolved.set(property, value)
    }
  }

  return resolved
}

const shorthandHex = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i
const longhandHex = /^#[0-9a-f]{6}$/i
const neutralReference = /^var\(\s*--ui-color-neutral-(\d+)\b/
const reference = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i

function normalizeHex(value: string): string {
  const shorthand = value.match(shorthandHex)
  if (shorthand) {
    return `#${shorthand[1]}${shorthand[1]}${shorthand[2]}${shorthand[2]}${shorthand[3]}${shorthand[3]}`.toLowerCase()
  }
  return value.toLowerCase()
}

/**
 * A token's literal colour, following references until one ends in a colour.
 *
 * A token states a hex, points at a rung of the neutral ramp, or points at another
 * custom property the same mode declares — which is how every framework token reaches
 * the site's palette. Anything else means the palette grew a form this contract cannot
 * measure, which is worth failing on rather than skipping past.
 */
function resolveColor(
  token: string,
  value: string,
  ramp: Record<number, string>,
  declarations: ReadonlyMap<string, string>,
  seen: readonly string[] = []
): string {
  const rung = value.match(neutralReference)
  if (rung) {
    const step = Number(rung[1])
    const color = ramp[step]
    if (!color) {
      throw new Error(`${token} points at neutral step ${step}, which the ramp does not define`)
    }
    return color
  }

  const referenced = value.match(reference)?.[1]
  if (referenced) {
    const next = declarations.get(referenced)
    if (next === undefined || seen.includes(referenced)) {
      throw new Error(`${token} points at ${referenced}, which this mode does not resolve to a colour`)
    }
    return resolveColor(token, next, ramp, declarations, [...seen, referenced])
  }

  const hex = normalizeHex(value)
  if (!longhandHex.test(hex)) {
    throw new Error(`${token} resolves to "${value}", which is neither a hex colour, a rung of the neutral ramp, nor a token`)
  }
  return hex
}

function readRamp(blocks: readonly Block[]): Record<number, string> {
  // The block that declares the ramp, not merely the first `@theme` block: the
  // stylesheet carries a second one mapping utility names onto theme tokens, and a
  // reader that took whichever came first would answer about the wrong block the day
  // the two are reordered.
  const theme = blocks.find(block =>
    block.selectors.some(selector => selector.startsWith('@theme'))
    && block.declarations.has(`--color-${neutralPaletteName}-50`))

  if (!theme) {
    throw new Error(`No @theme block declares the ${neutralPaletteName} ramp`)
  }

  return Object.fromEntries(rampSteps.map((step) => {
    const declared = theme.declarations.get(`--color-${neutralPaletteName}-${step}`)
    if (!declared) {
      throw new Error(`The ${neutralPaletteName} ramp is missing step ${step}`)
    }
    return [step, normalizeHex(declared)]
  }))
}

function resolveAll<Token extends string>(
  tokens: readonly Token[],
  property: (token: Token) => string,
  declarations: ReadonlyMap<string, string>,
  ramp: Record<number, string>,
  mode: ColorMode
): Record<Token, string> {
  return Object.fromEntries(tokens.map((token) => {
    const declared = declarations.get(property(token))
    if (!declared) {
      throw new Error(`No declaration resolves ${property(token)} in ${mode} mode`)
    }
    return [token, resolveColor(property(token), declared, ramp, declarations)]
  })) as Record<Token, string>
}

/**
 * What every colour token paints, given stylesheet text and the ramp it points into.
 *
 * Source order decides, because every declaration involved carries the same
 * specificity and sits in the same cascade layer — so an override wins by following
 * what it overrides, and a stylesheet where it no longer does resolves differently
 * here too. That is the point: this reads a cascade rather than a list of intentions,
 * so it can be pointed at authored CSS or at a built bundle and answer the same
 * question about either.
 */
export function resolveTokens(css: string, ramp: Record<number, string>): Pick<Palette, 'site' | 'framework'> {
  const blocks = readBlocks(css)
  const byMode = colorModes.map((mode) => {
    const declarations = declarationsFor(blocks, mode)

    return {
      mode,
      site: resolveAll(siteTokens, token => `--${token}`, declarations, ramp, mode),
      framework: resolveAll(colorTokens, token => `--ui-${token}`, declarations, ramp, mode)
    }
  })

  return {
    site: Object.fromEntries(byMode.map(({ mode, site }) => [mode, site])) as Palette['site'],
    framework: Object.fromEntries(byMode.map(({ mode, framework }) => [mode, framework])) as Palette['framework']
  }
}

/**
 * What the site's own stylesheet states for each mode, before anything is resolved: the
 * raw value of every site token and every framework colour token it declares.
 *
 * Two questions need the unresolved form. A token stated for one mode only leaks into
 * the other, because both modes match `:root`, and the declared names are what make
 * that checkable without waiting for the leaked value to happen to fail a contrast
 * floor. And "the framework's tokens resolve through the palette" is a claim about what
 * a declaration says, not about which colour it lands on — two tokens can share a hex
 * by coincidence.
 */
export async function readSiteDeclarations(): Promise<Record<ColorMode, Map<string, string>>> {
  const blocks = readBlocks(await readFile(sitePalette, 'utf8'))
  const colorProperties = new Set([
    ...siteTokens.map(token => `--${token}`),
    ...colorTokens.map(token => `--ui-${token}`)
  ])

  return Object.fromEntries(colorModes.map((mode) => {
    const declared = declarationsFor(blocks, mode)
    return [mode, new Map([...declared].filter(([property]) => colorProperties.has(property)))]
  })) as Record<ColorMode, Map<string, string>>
}

export async function readPalette(): Promise<Palette> {
  const [framework, site] = await Promise.all([
    readFile(frameworkTokens, 'utf8'),
    readFile(sitePalette, 'utf8')
  ])

  const ramp = readRamp(readBlocks(site))

  // The site's declarations follow the framework's, because the site imports Nuxt UI
  // before its own palette and appends to the same cascade layer.
  return { ramp, ...resolveTokens(`${framework}\n${site}`, ramp) }
}

function channels(hex: string): [number, number, number] {
  const digits = hex.slice(1)
  return [0, 2, 4].map(offset => Number.parseInt(digits.slice(offset, offset + 2), 16)) as [number, number, number]
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((channel) => {
    const proportion = channel / 255
    return proportion <= 0.03928 ? proportion / 12.92 : ((proportion + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** WCAG 2.1 contrast, the same definition the browser accessibility gate measures. */
export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Warm in the only sense a palette can be measured on: the blue channel trails both
 * others, and green never rises above red. A grey has all three equal and a cool
 * grey has them reversed, so both fail this rather than needing a separate check.
 *
 * Red may tie green. The design system's darkest neutrals, `#141413` among them, carry
 * their warmth as one step of blue withheld rather than as a red lead, which at that
 * lightness is the whole of the warmth eight-bit sRGB can express.
 */
export function isWarm(hex: string): boolean {
  const [red, green, blue] = channels(hex)
  return red >= green && green > blue
}

/**
 * The hue angle of a colour, in degrees, as HSL defines it. Only meaningful for a
 * colour that has one, which is why it is asked only of the Accent and its companions.
 */
export function hueOf(hex: string): number {
  const [red, green, blue] = channels(hex).map(channel => channel / 255) as [number, number, number]
  const max = Math.max(red, green, blue)
  const chroma = max - Math.min(red, green, blue)

  if (chroma === 0) {
    return Number.NaN
  }

  const sector = max === red
    ? ((green - blue) / chroma) % 6
    : max === green
      ? (blue - red) / chroma + 2
      : (red - green) / chroma + 4

  return (sector * 60 + 360) % 360
}
