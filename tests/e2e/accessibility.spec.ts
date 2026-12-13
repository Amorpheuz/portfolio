import { writeFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { evidenceName, fileEvidence } from '../support/evidence'
import { openFnLayer } from '../support/keyboard-layers'
import { openContentsRail } from '../support/published-contents'
import { openShellMenu } from '../support/shell-menu'
import {
  contentsRailSurface,
  keyboardSurface,
  narrowestViewport,
  proseLinkSurface,
  renderedSurfaces,
  widestViewport
} from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'
import type { EvidenceViewport } from '../support/page-architectures'
import type { Page, TestInfo } from '@playwright/test'

/**
 * Automated accessibility checks for every distinct page architecture, in both colour
 * modes.
 *
 * The checker runs inside the page Playwright already drives, against the served
 * preview, so every assertion here is about rendered output. Nothing reaches into a
 * component, and no rule the checker already runs is restated as a hand-written
 * expectation that would drift from the standard it claims to enforce.
 *
 * The file ends with one check the checker cannot make: the underline that carries
 * Emphasis in prose. It is here rather than elsewhere because it is the same question
 * about the same surface — whether a reader can tell a link from the sentence around
 * it — asked where the checker's answer is not sufficient. Its own comment says why.
 *
 * Both colour modes are checked because the palette is the half of the theme a mode
 * changes: a contrast result measured in one mode says nothing about the other, and
 * the acceptance floor applies to whichever mode a visitor arrives in.
 */

/**
 * WCAG 2.1 at level AA, which is the baseline the acceptance contract's
 * "serious accessibility failures" clause is written against. Best-practice rules
 * axe ships beyond the standard are deliberately excluded: the specification puts a
 * full accessibility audit outside the foundation gate, so the gate enforces the
 * agreed standard rather than an opinion on top of it.
 */
const wcagAaTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

/**
 * The impacts an Acceptance exception may not waive. Moderate and minor findings are
 * still captured in the attached report, because the ticket that clears these needs
 * the whole picture — but only these two can fail a build, so the gate never quietly
 * grows into the audit that was scoped out.
 */
const blockingImpacts = ['serious', 'critical']

/**
 * Two widths, not three, and deliberately so.
 *
 * Of the rules the agreed tag set enables, the ones whose result can change with width
 * are those that depend on what the shell has folded away — so what matters is not
 * three widths but both *states*: the expanded shell at the widest agreed width, and
 * the collapsed shell at the narrowest. 768px keeps its navigation inline exactly as
 * 1440px does, and running the whole rule set there again would lengthen the slowest
 * part of the run to re-ask a question already answered. Genuinely layout-dependent criteria — overflow,
 * media fitting, reading order, the landmarks — are asserted precisely, at all three
 * widths, by the responsive and structure gates.
 */
const auditedShellStates: readonly EvidenceViewport[] = [widestViewport, narrowestViewport]

/**
 * Both colour modes, in the order a reader expects rather than the order a set iterates.
 * Every check below runs against both, because the palette is the half of the theme a
 * mode changes.
 */
const colorSchemes = ['light', 'dark'] as const
type ColorScheme = typeof colorSchemes[number]

/**
 * The checker's own result shape, read off the pinned builder rather than imported
 * from `axe-core` directly. The engine is a transitive dependency of the checker, so
 * naming it here would add a second pin that could disagree with the one in use.
 */
type AccessibilityResults = Awaited<ReturnType<InstanceType<typeof AxeBuilder>['analyze']>>
type AccessibilityViolation = AccessibilityResults['violations'][number]

interface ViolationSummary {
  id: string
  impact: string
  nodes: string[]
}

function summarize(violations: readonly AccessibilityViolation[]): ViolationSummary[] {
  return violations.map(violation => ({
    id: violation.id,
    impact: violation.impact ?? 'unknown',
    nodes: violation.nodes.map(node => `${node.target.join(' ')} — ${node.failureSummary ?? ''}`.trim())
  }))
}

function blockingViolations(results: AccessibilityResults): ViolationSummary[] {
  return summarize(results.violations.filter(violation => blockingImpacts.includes(violation.impact ?? '')))
}

/**
 * The complete result travels with the run whether or not it failed, so the remedy is
 * written from evidence rather than from a truncated assertion message, and a passing
 * build still records what it saw.
 */
async function attachReport(testInfo: TestInfo, name: string, results: AccessibilityResults): Promise<void> {
  await fileEvidence(testInfo, 'accessibility', `${name}.json`, 'application/json', async path =>
    await writeFile(path, JSON.stringify({ url: results.url, violations: summarize(results.violations) }, null, 2)))
}

async function auditPage(page: Page): Promise<AccessibilityResults> {
  return await new AxeBuilder({ page }).withTags(wcagAaTags).analyze()
}

/**
 * Opens a route at one width in one colour mode, and does not return until the mode it
 * asked for is the mode on the page.
 *
 * The framework resolves the mode class on the client, so a measurement taken straight
 * after `goto` samples whatever painted first rather than the palette under test. That
 * wait is the reason this is a helper: every check below depends on it, and one that
 * forgot it would pass for the wrong reason.
 */
async function open(page: Page, route: string, colorScheme: ColorScheme, viewport: EvidenceViewport): Promise<void> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  await page.emulateMedia({ colorScheme })
  await page.goto(route)
  await expect(page.locator('html')).toHaveClass(colorScheme === 'dark' ? /\bdark\b/ : /\blight\b/)
}

for (const surface of renderedSurfaces) {
  test.describe(surface.name, () => {
    test.use({ pageArchitecture: surface.architecture })

    for (const viewport of auditedShellStates) {
      for (const colorScheme of colorSchemes) {
        test(`carries no non-waivable accessibility violation in ${colorScheme} mode at ${viewport.name}`, async ({ page }, testInfo) => {
          await open(page, surface.route, colorScheme, viewport)

          const results = await auditPage(page)
          await attachReport(testInfo, evidenceName(surface.architecture.id, surface.name, colorScheme, viewport.name), results)

          expect(blockingViolations(results)).toEqual([])
        })
      }
    }
  })
}

/**
 * The two display preferences that hand the palette to the reader rather than the
 * site: Windows High Contrast (forced colours) and a request for more contrast. Each is
 * a separate audience the colour modes above never reach, so each surface is audited
 * under both. One width is enough: what these modes change is colour, not layout.
 */
const displayPreferences = [
  { name: 'forced colours', options: { forcedColors: 'active' }, query: '(forced-colors: active)' },
  { name: 'more contrast', options: { contrast: 'more' }, query: '(prefers-contrast: more)' }
] as const

for (const preference of displayPreferences) {
  test.describe(`under ${preference.name}`, () => {
    test.use(preference.options)

    for (const surface of renderedSurfaces) {
      test.describe(surface.name, () => {
        test.use({ pageArchitecture: surface.architecture })

        test('carries no non-waivable accessibility violation', async ({ page }, testInfo) => {
          await page.setViewportSize({ width: widestViewport.width, height: widestViewport.height })
          await page.goto(surface.route)
          // An audit of a page the preference never reached would pass for the wrong reason.
          expect(await page.evaluate(query => matchMedia(query).matches, preference.query)).toBe(true)

          const results = await auditPage(page)
          await attachReport(testInfo, evidenceName(surface.architecture.id, surface.name, preference.name, widestViewport.name), results)

          expect(blockingViolations(results)).toEqual([])
        })
      })
    }
  })
}

/**
 * The collapsed navigation menu is the first of three rendered surfaces the route list
 * cannot reach: it exists only once the shell has collapsed and the visitor has opened it.
 * A result measured on the expanded header says nothing about it.
 */
for (const colorScheme of colorSchemes) {
  test(`the collapsed navigation menu carries no non-waivable accessibility violation in ${colorScheme} mode`, async ({ page }, testInfo) => {
    await open(page, '/', colorScheme, narrowestViewport)

    await openShellMenu(page)

    const results = await auditPage(page)
    await attachReport(testInfo, evidenceName('collapsed-navigation-menu', colorScheme), results)

    expect(blockingViolations(results)).toEqual([])
  })
}

/**
 * The opened Contents rail, which is the reading frame's equivalent of the open Menu.
 *
 * Where the margin has folded, the rail is a disclosure: its entries are rendered but
 * hidden, so the checker walks past them exactly as a reader does. The folded rail
 * closed is measured already — it is what the Published detail surfaces above present
 * at the narrowest width — so what is left unmeasured is the rail a reader opened, and
 * no URL reaches it.
 */
test.describe('the opened Contents rail', () => {
  test.use({ pageArchitecture: contentsRailSurface.architecture })

  for (const colorScheme of colorSchemes) {
    test(`carries no non-waivable accessibility violation in ${colorScheme} mode`, async ({ page }, testInfo) => {
      await open(page, contentsRailSurface.route, colorScheme, narrowestViewport)
      await openContentsRail(page)

      const results = await auditPage(page)
      await attachReport(testInfo, evidenceName('opened-contents-rail', colorScheme), results)

      expect(blockingViolations(results)).toEqual([])
    })
  }
})

/** The Layer a Keyboard page does not open with, whose faded keys no other surface shows. */
test.describe('the Fn Layer of a keyboard', () => {
  test.use({ pageArchitecture: keyboardSurface.architecture })

  for (const colorScheme of colorSchemes) {
    test(`carries no non-waivable accessibility violation in ${colorScheme} mode`, async ({ page }, testInfo) => {
      await open(page, keyboardSurface.route, colorScheme, widestViewport)
      await openFnLayer(page)

      const results = await auditPage(page)
      await attachReport(testInfo, evidenceName('keyboard-fn-layer', colorScheme), results)

      expect(blockingViolations(results)).toEqual([])
    })
  }
})

/**
 * That prose links stay underlined — the one property of this palette no rule the
 * checker runs can hold in place.
 *
 * `link-in-text-block` passes when a link differs from its paragraph by 3:1 in colour
 * *or* by a distinct style. `tests/contracts/palette-contract.test.ts` pins the first
 * route shut — ink blue sits about 1.5:1 from the body ink — so the underline is
 * the whole of the second route. A link restyled with a weight step instead would keep
 * the audit above green while leaving a reader to find links by boldness, which is what
 * makes this an assertion about a decision this site made rather than a restatement of
 * the rule.
 *
 * It is measured rather than assumed, because the framework draws a *transparent* bottom
 * border on a prose link by default: the edge existing says nothing. What is read is
 * whether anything is painted under the text, by either mechanism a browser has for
 * painting it.
 */
test.describe('Emphasis in authored prose', () => {
  test.use({ pageArchitecture: proseLinkSurface.architecture })

  for (const colorScheme of colorSchemes) {
    test(`underlines a link inside a paragraph in ${colorScheme} mode`, async ({ page }) => {
      await open(page, proseLinkSurface.route, colorScheme, widestViewport)

      const link = page.locator('main p a[href]').first()
      await expect(link).toBeVisible()

      const underline = await link.evaluate((element) => {
        const styles = getComputedStyle(element)

        // A computed colour arrives as `rgb(r, g, b)`, `rgba(r, g, b, a)`, or the space
        // separated form a newer engine may return; only the fourth component matters,
        // and its absence means opaque. Parsed here rather than shared with the palette
        // measurements because this runs inside the page, where nothing imports.
        const alphaOf = (color: string) => {
          const components = color.replace(/^rgba?\(|\)$/g, '').split(/[\s,/]+/).filter(Boolean)
          return components.length > 3 ? Number(components[3]) : 1
        }

        return {
          borderStyle: styles.borderBottomStyle,
          borderWidth: Number.parseFloat(styles.borderBottomWidth),
          borderAlpha: alphaOf(styles.borderBottomColor),
          textDecoration: styles.textDecorationLine
        }
      })

      const drawnAsBorder = underline.borderStyle !== 'none' && underline.borderWidth > 0 && underline.borderAlpha > 0
      const drawnAsDecoration = underline.textDecoration.includes('underline')

      expect(drawnAsBorder || drawnAsDecoration, `nothing is painted under the link: ${JSON.stringify(underline)}`).toBe(true)
    })

    /**
     * That the Accent is what a prose link is painted in, in the browser rather than on
     * paper. The palette contract proves the stylesheet points the framework's primary
     * token at the Accent, but the framework also declares that token in an inline head
     * style of its own, in the same cascade layer — so which one wins is decided by
     * document order, which only a rendered page has.
     *
     * Each colour is compared with a probe painted from the palette's own token, so both
     * sides arrive in the form the engine computes rather than as a hex parsed here.
     */
    test(`paints a link inside a paragraph in the Accent in ${colorScheme} mode`, async ({ page }) => {
      await open(page, proseLinkSurface.route, colorScheme, widestViewport)

      const link = page.locator('main p a[href]').first()
      await expect(link).toBeVisible()

      const painted = await link.evaluate((element) => {
        const computed = (token: string) => {
          const probe = document.createElement('span')
          probe.style.color = `var(${token})`
          document.body.append(probe)
          const color = getComputedStyle(probe).color
          probe.remove()
          return color
        }
        const styles = getComputedStyle(element)

        return {
          link: styles.color,
          accent: computed('--accent'),
          underline: styles.textDecorationColor,
          accentUnderline: computed('--accent-underline')
        }
      })

      expect(painted.link).toBe(painted.accent)
      expect(painted.underline).toBe(painted.accentUnderline)
    })
  }
})
