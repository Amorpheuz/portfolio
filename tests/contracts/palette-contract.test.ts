import { describe, expect, it } from 'vitest'
import {
  accentTokens,
  colorModes,
  colorTokens,
  contrastRatio,
  hueOf,
  inks,
  isWarm,
  rampSteps,
  readPalette,
  neutralTokens,
  readSiteDeclarations,
  siteGrounds,
  siteTokens,
  textLadder
} from '../support/palette'
import type { ColorMode, GroundToken, SiteToken, ThemeToken } from '../support/palette'

/**
 * The palette's contrast floors, measured on the authored stylesheet.
 *
 * The browser gate in `tests/e2e/accessibility.spec.ts` measures what a page actually
 * renders, which is the answer that counts — but it can only report the pairings the
 * corpus happens to put on screen today, and it takes a build and a browser to ask.
 * This asks the palette itself, so every pairing the theme *can* produce is measured
 * whether or not a page uses it, and a token moved by mistake fails in seconds.
 *
 * Nothing here restates the palette's values. Restating them would assert only that the
 * file has not changed; what these ask is that whatever it says still clears the floor,
 * keeps its tiers apart, and spends its one hue where the design says it may.
 */

const palette = await readPalette()

/** WCAG 2.1 AA for body text, the level the acceptance contract is written against. */
const bodyTextFloor = 4.5

/**
 * WCAG 2.1 AA for a non-text mark a reader relies on, which is what the link underline
 * and the focus ring are. The Body-text floor is a text criterion and does not reach
 * either, so holding them to it would invent a requirement; holding them to nothing
 * would leave "visible" a claim rather than a measurement.
 */
const nonTextFloor = 3

/**
 * How far apart two hues may sit and still be one hue. The design system derives the
 * Accent's companions and its dark shade from its hue by lightness alone, so they land
 * within a degree of it; two degrees allows eight-bit rounding and nothing more.
 */
const sameHue = 2

/**
 * How close the one pinned gap must stay to the Body-text floor: a rounding away, so it
 * reads as a known shortfall rather than a pairing the palette gave up on.
 */
const roundingAway = 4.4

/**
 * The Grounds each text token's usage note in the design system names, which is the
 * set it is promised legible on and therefore the set it is measured against.
 *
 * Stated here rather than derived, because a usage note is a decision and not a
 * property of the colours: `ink-subtle` is kept off `surface-code-inline` on purpose,
 * and the Accent is promised legible on the page because that is the only place a link
 * is set. `selection` is a ground as well, but only `ink` is ever drawn on it — it is the
 * colour the selected text keeps.
 */
const namedGrounds: Record<typeof inks[number] | 'accent', readonly SiteToken[]> = {
  'ink': ['surface', 'surface-raised', 'surface-code-inline', 'selection'],
  'ink-secondary': siteGrounds,
  'ink-muted': siteGrounds,
  'ink-subtle': ['surface', 'surface-raised', 'surface-code'],
  'accent': ['surface', 'surface-raised']
}

function siteColor(mode: ColorMode, token: SiteToken): string {
  return palette.site[mode][token]
}

function colorOf(mode: ColorMode, token: ThemeToken): string {
  return palette.framework[mode][token]
}

/** One tier read against one ground, which is the only shape these measurements take. */
function ratioOn(mode: ColorMode, tier: ThemeToken, ground: GroundToken): number {
  return contrastRatio(colorOf(mode, tier), colorOf(mode, ground))
}

function ladderOn(mode: ColorMode, ground: GroundToken, tiers: readonly ThemeToken[] = textLadder): number[] {
  return tiers.map(tier => ratioOn(mode, tier, ground))
}

/** Lightness as a ramp orders it: distance from black, so higher is lighter. */
function lightnessOf(color: string): number {
  return contrastRatio(color, '#000000')
}

describe('The palette the design system names', () => {
  it.each(colorModes)('keeps every neutral Warm in %s mode, so the Accent is the only hue', (mode) => {
    expect(neutralTokens.filter(token => !isWarm(siteColor(mode, token)))).toEqual([])
  })

  it.each(colorModes)('grounds the page in %s mode on a Warm Ground rather than a pure white', (mode) => {
    expect(siteColor(mode, 'surface')).not.toBe('#ffffff')
    expect(isWarm(siteColor(mode, 'surface'))).toBe(true)
  })

  /*
   * The exception the palette names, read from the site's own colours rather than from
   * the framework's: a pure white belongs to the code Ground in light and to nothing
   * else, in either mode. The theme it carries is what licenses it, so a white arriving
   * anywhere the site does choose its colours is a failure this states out loud.
   */
  it.each(colorModes)('keeps the pure white to the code Ground in %s mode', (mode) => {
    expect(siteTokens.filter(token => siteColor(mode, token) === '#ffffff'))
      .toEqual(mode === 'light' ? ['surface-code'] : [])
  })

  describe.each(colorModes)('in %s mode', (mode) => {
    it.each(Object.entries(namedGrounds))('sets %s legibly on every ground its usage note names', (ink, grounds) => {
      const under = grounds.filter(ground =>
        contrastRatio(siteColor(mode, ink as SiteToken), siteColor(mode, ground)) < bodyTextFloor)

      expect(under).toEqual([])
    })

    it('keeps the four Inks distinct and ordered away from the page', () => {
      const ratios = inks.map(ink => contrastRatio(siteColor(mode, ink), siteColor(mode, 'surface')))

      expect(new Set(ratios).size).toBe(inks.length)
      expect(ratios).toEqual([...ratios].sort((a, b) => b - a))
    })
  })

  /**
   * The Accent is one hue, and the underline and the selection fill are that hue made
   * quieter. The design system's open item is that the Accent may be re-chosen, and the
   * way it says to do that is to re-derive the two companions from the new hue — so what
   * is pinned is that they still share it, not what it is.
   */
  it.each(colorModes)('derives the underline and the selection fill from the Accent\'s own hue in %s mode', (mode) => {
    const accentHue = hueOf(siteColor(mode, 'accent'))
    const drift = accentTokens.map(token => Math.abs(hueOf(siteColor(mode, token)) - accentHue))

    expect(Math.max(...drift)).toBeLessThan(sameHue)
  })

  it('shades the Accent the same way in both modes rather than choosing a second hue for dark', () => {
    const [light, dark] = colorModes.map(mode => hueOf(siteColor(mode, 'accent')))

    expect(Math.abs(light - dark)).toBeLessThan(sameHue)
  })
})

/**
 * The one pairing the palette's own notes rule out, pinned rather than designed around.
 *
 * `ink-subtle` on `surface-code-inline` sits under the floor in light mode, and the
 * design system says so in both tokens' notes: metadata is never set on inline code.
 * Pinning it here means a later change that widens the gap, or spreads it to a second
 * pairing, fails instead of passing quietly.
 */
describe('The gap the palette does not close', () => {
  const under = colorModes.flatMap(mode =>
    inks.flatMap(ink => siteGrounds
      .filter(ground => contrastRatio(siteColor(mode, ink), siteColor(mode, ground)) < bodyTextFloor)
      .map(ground => `${mode} ${ink} on ${ground}`)))

  it('leaves subtle ink on inline code in light as the only pairing under the floor', () => {
    expect(under).toEqual(['light ink-subtle on surface-code-inline'])
  })

  it('holds that gap close enough to the floor that it stays a rounding away', () => {
    expect(contrastRatio(siteColor('light', 'ink-subtle'), siteColor('light', 'surface-code-inline'))).toBeGreaterThan(roundingAway)
  })
})

/**
 * The neutral ramp the framework's numbered scales resolve through.
 *
 * Every framework token is stated from the palette directly, so this ramp paints nothing
 * a visitor sees today. It is what answers a component that asks for a numbered step
 * rather than a role — and left undeclared, the framework's `var()` fallback would answer
 * with a ramp nobody chose. So it is held to the palette too: every rung is a neutral
 * the design system already states, in one mode or the other.
 */
describe('The neutral ramp', () => {
  it('declares all eleven rungs of the ramp the app config names', () => {
    // Reading the ramp at all proves the agreement: the stylesheet is searched for the
    // very name `app.config.ts` imports, so a mismatch throws before any assertion.
    const declared = Object.keys(palette.ramp).map(Number).sort((a, b) => a - b)

    expect(declared).toEqual([...rampSteps])
    expect(Object.values(palette.ramp).every(rung => /^#[0-9a-f]{6}$/.test(rung))).toBe(true)
  })

  it('darkens monotonically from step 50 to step 950', () => {
    const byStep = rampSteps.map(step => palette.ramp[step])
    const descending = [...byStep].sort((a, b) => lightnessOf(b) - lightnessOf(a))

    expect(byStep).toEqual(descending)
  })

  it('keeps every step Warm, so no rung is a grey or a cool grey', () => {
    expect(rampSteps.filter(step => !isWarm(palette.ramp[step]))).toEqual([])
  })

  it('carries visible warmth at the light end rather than a single bit of it', () => {
    // `stone-50` is `#f5f5f4` — one step of red over blue, which no screen shows. The
    // lightest rung has to separate from a pure white by more than rounding noise.
    const [red, , blue] = [1, 3, 5].map(offset => Number.parseInt(palette.ramp[50].slice(offset, offset + 2), 16))

    expect(red - blue).toBeGreaterThanOrEqual(5)
  })

  it('takes every rung from a neutral the palette already states', () => {
    const neutrals = new Set(colorModes.flatMap(mode => neutralTokens.map(token => siteColor(mode, token))))

    expect(rampSteps.filter(step => !neutrals.has(palette.ramp[step]))).toEqual([])
  })
})

/**
 * The Grounds text is actually set on. `bg-accented` is excluded deliberately and
 * asserted separately below: it carries inline code's surface, which is the one ground
 * the palette's notes keep the subtlest ink off.
 */
const readingGrounds: readonly GroundToken[] = ['bg', 'bg-muted', 'bg-elevated']

/**
 * Every framework token whose colour the site chooses, which is every token but one.
 *
 * The code Ground is the exception, because the Inks over it are not the site's: it is
 * chosen to be a Ground two published themes clear on, and in light mode that is
 * Light+'s own pure white. The assertions below are about the palette the site
 * designed, so they ask about the tokens it designed. What confines the exception to
 * this one token is asserted separately, with the rest of the code Ground.
 */
const siteChosenTokens = colorTokens.filter(token => token !== 'bg-code')

describe.each(colorModes)('the framework tokens in %s mode', (mode) => {
  it('chooses its page ground rather than inheriting a pure white or the framework slate', () => {
    const page = colorOf(mode, 'bg')

    expect(page).not.toBe('#ffffff')
    expect(isWarm(page)).toBe(true)
  })

  it('paints every colour it chooses rather than reintroducing a pure white', () => {
    expect(siteChosenTokens.filter(token => colorOf(mode, token) === '#ffffff')).toEqual([])
  })

  it('spends a hue on the primary token alone, and only the Accent\'s', () => {
    // Every other token is a Warm neutral. The primary token is where the framework
    // paints a prose link and a focus ring, which is exactly where the design spends
    // the Accent — so the one token with a hue is the one that should have it.
    expect(siteChosenTokens.filter(token => !isWarm(colorOf(mode, token)))).toEqual(['primary'])
  })

  it.each(readingGrounds)('clears the body-text floor for every tier on %s', (ground) => {
    expect(textLadder.filter(tier => ratioOn(mode, tier, ground) < bodyTextFloor)).toEqual([])
  })

  it('orders the five text tiers away from the page over the four Inks the palette has', () => {
    // The framework asks for five tiers and the design system has four Inks, strongest
    // first. Default and highlighted text are both `ink` — the design sets body and
    // headings in the same ink and separates them by size and weight — so the ladder
    // is ordered but not strictly, and it spans exactly the four Inks.
    const ladder = ladderOn(mode, 'bg')

    expect(ladder).toEqual([...ladder].sort((a, b) => a - b))
    expect(colorOf(mode, 'text')).toBe(siteColor(mode, 'ink'))
    expect(colorOf(mode, 'text-highlighted')).toBe(siteColor(mode, 'ink'))
    expect(new Set(textLadder.map(tier => colorOf(mode, tier)))).toEqual(new Set(inks.map(ink => siteColor(mode, ink))))
  })

  it('inverts onto the far end of the same palette', () => {
    expect(ratioOn(mode, 'text-inverted', 'bg-inverted')).toBeGreaterThanOrEqual(bodyTextFloor)
  })
})

/**
 * The framework's view of the same gap: `bg-accented` carries inline code's surface, so
 * dimmed text on it is subtle ink on inline code, under the floor in light and nowhere
 * else. Nothing in the corpus renders it.
 */
describe('The gap the framework tokens inherit', () => {
  it('leaves dimmed on accented in light as the only pairing under the floor', () => {
    const under = colorModes.flatMap(mode =>
      readingGrounds.concat('bg-accented').flatMap(ground => textLadder
        .filter(tier => ratioOn(mode, tier, ground) < bodyTextFloor)
        .map(tier => `${mode} ${tier} on ${ground}`)))

    expect(under).toEqual(['light text-dimmed on bg-accented'])
  })
})

/**
 * The Ground under the highlighted code.
 *
 * The design system puts fenced code on `surface-raised`, the one lifted surface, and
 * tells a build to tune that Ground rather than the theme when a stock token misses the
 * floor. In dark, Dark+ clears on the raised surface and the block stays there. In
 * light, Light+'s darkest Ink in the corpus is a green that misses on the raised
 * parchment, so the block moves the only way that helps — lighter, to Light+'s own
 * editor white.
 *
 * Either way the block is marked off by its fill rising above the page, which is the
 * mechanism the design system chose: the block carries no border, so the fill is the
 * whole boundary. The generated highlighting test measures the published themes' Inks
 * on this Ground; what is asserted here is where the Ground may sit.
 */
describe.each(colorModes)('the code Ground in %s mode', (mode) => {
  it('rises off the page Ground, which is what marks the block', () => {
    expect(lightnessOf(colorOf(mode, 'bg-code'))).toBeGreaterThan(lightnessOf(colorOf(mode, 'bg')))
  })

  it('sits on the raised surface or moves above it, never below', () => {
    expect(lightnessOf(colorOf(mode, 'bg-code'))).toBeGreaterThanOrEqual(lightnessOf(siteColor(mode, 'surface-raised')))
  })

  it('confines the palette\'s exception to the code Ground alone', () => {
    // The code Ground may be a pure white and may be a colour that is not Warm, because
    // it is a published theme's and not the site's. Nothing else may be, bar the Accent
    // the primary token carries, which is what keeps the assertions above meaningful
    // after this one licensed them.
    const outside = colorTokens.filter(token =>
      colorOf(mode, token) === '#ffffff' || !isWarm(colorOf(mode, token)))

    expect(outside.filter(token => token !== 'bg-code' && token !== 'primary')).toEqual([])
  })
})

/**
 * The About page sets a title, a description, and a date line as three tiers of one
 * ladder, and reads correctly only while all three are legible *and* separable. The
 * ticket's claim that the page needs no edit is exactly this, so it is asserted here
 * rather than left to a reader to infer from the palette.
 */
describe.each(colorModes)('the About card ladder in %s mode', (mode) => {
  // Title, description, and date line, in the order the card stacks them.
  const cardTiers: readonly ThemeToken[] = ['text-highlighted', 'text-muted', 'text-dimmed']

  it('sets all three tiers legibly on the elevated card ground', () => {
    expect(ladderOn(mode, 'bg-elevated', cardTiers).filter(ratio => ratio < bodyTextFloor)).toEqual([])
  })

  it('keeps the three tiers visually apart rather than collapsing two of them', () => {
    const ratios = ladderOn(mode, 'bg-elevated', cardTiers)
    const gaps = ratios.slice(1).map((ratio, index) => ratios[index] / ratio)

    expect(gaps.every(gap => gap >= 1.2)).toBe(true)
  })
})

/**
 * Emphasis, now that it has an Accent to be made of.
 *
 * `--ui-primary` is the one token the framework does not resolve through its neutral
 * ramp, and every framework mark of Emphasis — a prose link, a focus ring — paints in
 * it. It now answers with the Accent, ink blue, which the design spends on exactly
 * those marks. A solid action and a status still read by Inversion and by an accented
 * Ground, because the Accent is never set on text that is not a link.
 */
describe.each(colorModes)('the Accent in %s mode', (mode) => {
  it('resolves the primary token to the Accent rather than to a framework hue', () => {
    expect(colorOf(mode, 'primary')).toBe(siteColor(mode, 'accent'))
  })

  it('marks an inline link legibly on the page ground', () => {
    expect(ratioOn(mode, 'primary', 'bg')).toBeGreaterThanOrEqual(bodyTextFloor)
  })

  /**
   * The claim the underline exists for. `axe-core` runs `link-in-text-block` at
   * `wcag2a`, which the gate's tag set includes, and it passes when a link differs
   * from its paragraph by 3:1 in colour *or* by a distinct style. Ink blue sits about
   * 1.5:1 from the body ink, so the colour route stays shut even with an Accent
   * — this pins that, so a later reader cannot mistake the underline for decoration and
   * drop it.
   */
  it('keeps the Accent too close to body ink to mark a link by colour alone', () => {
    expect(contrastRatio(colorOf(mode, 'primary'), colorOf(mode, 'text'))).toBeLessThan(3)
  })

  it('draws the resting link underline visibly against the page', () => {
    expect(contrastRatio(siteColor(mode, 'accent-underline'), colorOf(mode, 'bg'))).toBeGreaterThanOrEqual(nonTextFloor)
  })

  it('draws the focus ring visibly against the page', () => {
    expect(ratioOn(mode, 'primary', 'bg')).toBeGreaterThanOrEqual(nonTextFloor)
  })

  it('weights a solid button by inverting the surface it sits on', () => {
    expect(ratioOn(mode, 'text-inverted', 'bg-inverted')).toBeGreaterThanOrEqual(bodyTextFloor)
  })

  it('flags a status by accenting the surface it sits on', () => {
    expect(ratioOn(mode, 'text', 'bg-accented')).toBeGreaterThanOrEqual(bodyTextFloor)
  })
})

describe('Palette wiring', () => {
  it('reads the same effective token set in both modes', () => {
    const [light, dark] = colorModes.map(mode => Object.keys(palette.framework[mode]).sort())

    expect(light).toEqual(dark)
  })

  /**
   * The failure this exists for shipped once. A dark document matches `:root` as well
   * as `.dark`, at the same specificity, so a value stated only for light mode after
   * the framework's dark block becomes the dark value too — and the whole site rendered
   * dark text on the light ground. Nothing was invalid; the light block simply meant
   * more than it said.
   *
   * Contrast assertions catch that only when the leaked value happens to fail a floor.
   * The structural rule is what actually holds: every colour token either mode states
   * must be stated for both, so neither mode can inherit the other's.
   */
  it('states every colour token for both modes, so neither can inherit the other', async () => {
    const declared = await readSiteDeclarations()

    expect([...declared.light.keys()].toSorted()).toEqual([...declared.dark.keys()].toSorted())
  })

  /**
   * That the framework's tokens are the palette under other names rather than a second
   * palette that happens to agree with it. Checked on the declarations rather than the
   * colours, because two tokens can land on one hex by coincidence and a framework token
   * stated as a literal would then pass a colour comparison while drifting the day the
   * palette changes.
   *
   * There is no literal left among them. The code Ground was the exception while the
   * light block's white was spelled in the mapping; naming that white `surface-code`
   * moved it into the palette, where the code Ground's own assertions measure it, and
   * left every framework token pointing at a colour the palette states.
   */
  it('resolves every framework colour through a token the palette names', async () => {
    const declared = await readSiteDeclarations()
    const literal = colorModes.flatMap(mode => colorTokens
      .filter(token => !siteTokens.some(site => declared[mode].get(`--ui-${token}`) === `var(--${site})`))
      .map(token => `${mode} ${token}`))

    expect(literal).toEqual([])
  })
})
