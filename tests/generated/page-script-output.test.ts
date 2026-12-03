import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { generatedDirectory, generatedDocuments, generatedFiles } from '../support/generated-tree'

/**
 * Pages ship no framework script, and every page that renders the app carries the Page
 * script (`features.noScripts` in `nuxt.config.ts`, `app/page-script/`).
 *
 * The browser suite proves this for the pages its specs open, because its fixture fails
 * any run in which a page asks this deployment for a script. This asks every document
 * the build wrote, including the ones no spec opens.
 */

const documents = await generatedDocuments()

async function documentText(path: string): Promise<string> {
  return readFile(new URL(path, generatedDirectory), 'utf8')
}

/**
 * The SPA fallback is the framework's empty shell: it renders nothing on the server,
 * so no plugin writes into it, and with no framework script it never draws anything
 * either. It is a Deindexed artifact the host leaves addressable, not a page.
 */
const spaFallback = '200.html'

describe('Generated page scripts', () => {
  it('emits no framework script for a page to load', async () => {
    const scripts = (await generatedFiles()).filter(path => /\.m?js$/.test(path))

    expect(scripts).toEqual([])
  })

  it.each(documents)('%s loads no script and hydrates nothing', async (path) => {
    const html = await documentText(path)

    expect(html).not.toMatch(/<script[^>]*\ssrc=/)
    expect(html).not.toMatch(/<script[^>]*type="(module|importmap)"/)
    expect(html).not.toMatch(/<link[^>]*rel="modulepreload"/)
    expect(html).not.toContain('__NUXT_DATA__')
  })

  it.each(documents.filter(path => path !== spaFallback))('%s carries the Page script once, at the end of its body', async (path) => {
    const html = await documentText(path)
    const pageScripts = html.match(/<script[^>]*data-page-script[^>]*>/g) ?? []

    expect(pageScripts).toHaveLength(1)
    expect(html.indexOf('data-page-script')).toBeGreaterThan(html.lastIndexOf('</main>'))
  })
})
