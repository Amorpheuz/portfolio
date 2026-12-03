import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { generatedDirectory, generatedDocuments, generatedStylesheets } from '../support/generated-tree'
import { rampSteps, readPalette, resolveTokens } from '../support/palette'
import { neutralPaletteName } from '../../contracts/palette.contract'

/**
 * That the palette the repository authors is the palette the build ships.
 *
 * The contract test measures the stylesheet's own claims; this asks whether they
 * survived the build. Two failures it exists for, both silent:
 *
 * Nuxt UI resolves its numbered steps through `var(--color-<name>-<step>, <fallback>)`,
 * and the fallback is a real ramp of its own. Drop the authored `@theme` block — by
 * renaming it, by losing the import, by a build that decides the variables are unused —
 * and nothing errors. Any component asking for a numbered step renders in colours nobody chose.
 *
 * And the site's token overrides win on source order alone, since they carry the same
 * specificity as the framework declarations they replace. Move the import above
 * `@nuxt/ui`, or split it into a stylesheet that bundles earlier, and the overrides
 * are still present, still valid, and no longer in effect.
 *
 * Neither shows up as a broken build, so both are asked of the built bundle directly.
 */

const palette = await readPalette()

/**
 * The bundled stylesheet carrying the theme. It is found by what it declares rather
 * than by name, because the build hashes the filename on every content change.
 */
async function readThemeStylesheet(): Promise<string> {
  const carryingTheme = (await generatedStylesheets()).filter(css => css.includes('--ui-text-dimmed'))

  expect(carryingTheme, 'the theme tokens must be declared in exactly one bundled stylesheet').toHaveLength(1)
  return carryingTheme[0]
}

describe('Generated palette', () => {
  it('ships every rung of the authored ramp rather than leaving the framework fallback to answer', async () => {
    const css = await readThemeStylesheet()
    const missing = rampSteps.filter(step => !css.includes(`--color-${neutralPaletteName}-${step}:${palette.ramp[step]}`))

    expect(missing).toEqual([])
  })

  it('wires the framework neutral to that ramp by name in the prerendered document', async () => {
    const html = await readFile(new URL('index.html', generatedDirectory), 'utf8')

    expect(html).toContain(`--ui-color-neutral-50: var(--color-${neutralPaletteName}-50`)
  })

  it('ships the palette the design system names at the values the palette contract measured', async () => {
    const shipped = resolveTokens(await readThemeStylesheet(), palette.ramp)

    expect(shipped.site).toEqual(palette.site)
  })

  it('resolves every framework colour token to the value the palette contract measured', async () => {
    const shipped = resolveTokens(await readThemeStylesheet(), palette.ramp)

    expect(shipped.framework).toEqual(palette.framework)
  })
})

/**
 * The Accent is spent on links, and never on text that is not one.
 *
 * Every framework recipe that paints in the primary token now paints in ink blue, and
 * several do so on text that is not a link — an eyebrow above a page title, a section
 * headline — which the design rules out. The palette contract cannot see which elements
 * a recipe reaches, so the rendered markup is asked instead: any element that carries
 * the primary token as its text colour at rest must be a link. A variant such as
 * `group-hover:text-primary` is left alone, because it only ever answers a pointer over
 * a link.
 */
describe('The Accent in generated documents', () => {
  const restingPrimary = /<([a-z0-9]+)\b[^>]*\bclass="(?:[^"]*\s)?text-primary(?:\s[^"]*)?"/g

  it('paints only links in it', async () => {
    const offending: string[] = []
    for (const path of await generatedDocuments()) {
      const html = await readFile(new URL(path, generatedDirectory), 'utf8')
      for (const [, element] of html.matchAll(restingPrimary)) {
        if (element !== 'a') {
          offending.push(`${path}: <${element}>`)
        }
      }
    }

    expect([...new Set(offending)]).toEqual([])
  })
})
