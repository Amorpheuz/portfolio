import { existsSync } from 'node:fs'
import { readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'
import { socialCardDirectory, socialCardFaces, socialCardPathOf } from '../contracts/social-card.contract.ts'

/**
 * The two things this deployment has to do to the Social card renderer for the cards to
 * be the site's own: give it the site's face, and publish what it draws where a crawler
 * can fetch it in one hop. Both are adaptations of the renderer to this repository
 * rather than decisions about the card, which `social-card.contract.ts` owns.
 */

/** Where the renderer publishes the fallback faces this build never draws. */
const fallbackFontBaseUrl = '/_og-static-fonts'

/** Where the renderer writes the cards before they are published under their own names. */
const renderedCardDirectory = `${socialCardDirectory}/s`

/** The two head values that carry a card's URL into a crawler's hands. */
const cardUrlPattern = /<meta (?:property="og:image"|name="twitter:image") content="([^"]+)"/

/**
 * The faces the card is set in, as files on disk.
 *
 * The card is set in Noto Serif because the site is, and the face is vendored through
 * Fontsource rather than fetched from a font service. That is the whole difficulty: the
 * renderer resolves faces by reading the `@font-face` rules in the stylesheets the app
 * ships, and this site's rules address their files by package specifier —
 * `@fontsource/noto-serif/files/…` — which only the bundler can resolve. The renderer
 * runs outside the bundler, tries to fetch the specifier as a URL, fails, and falls back
 * to a sans it ships with. The card then contradicts the site it stands for, and nothing
 * fails: it just quietly renders in the wrong typeface.
 *
 * `absolutePath` is the field the renderer reads before it tries to fetch anything,
 * which makes this the one seam where a vendored face can be handed over whole.
 * `typefaces.css` still owns what the *site* loads, unchanged and still bundled into
 * Fingerprinted assets; this owns only what the *card* is drawn with.
 */
function resolveFaces() {
  const require = createRequire(import.meta.url)

  return socialCardFaces.map((face) => {
    const absolutePath = require.resolve(face.file)

    // A missing file fails the build here rather than at render time, because a card
    // drawn in the fallback face is the failure this exists to prevent, and it does not
    // look like one.
    if (!existsSync(absolutePath)) {
      throw new Error(`The Social card's ${face.family} ${face.weight} is missing at ${absolutePath}`)
    }

    return { ...face, src: absolutePath, localPath: absolutePath, absolutePath, style: 'normal' as const }
  })
}

/** Every generated document, which is where a card's URL is written. */
async function generatedDocuments(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true })

  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .map(entry => join(entry.parentPath, entry.name))
}

/**
 * The Canonical URL a generated document was written for. A document is written either
 * as `<route>.html` or as `<route>/index.html`, depending on how the build subfolders
 * its output, and both spell the same route.
 */
function routeOf(publicDirectory: string, document: string): string {
  const path = document
    .slice(publicDirectory.length + 1)
    .replaceAll('\\', '/')
    .replace(/\.html$/, '')
    .replace(/(^|\/)index$/, '')

  return path === '' ? '/' : `/${path}`
}

/**
 * Republishes every drawn card under the name of the page it belongs to, and rewrites
 * the documents that point at it.
 *
 * The renderer spells the facts it drew from into each filename, which puts a comma in
 * the path, which Cloudflare answers with a 307 to the percent-encoded form. Crawlers
 * are the only readers a card has, so it is published where nothing has to be
 * normalised to reach it. `socialCardPathOf` says the rest of why.
 *
 * The mapping is taken from the documents rather than decoded back out of the
 * filenames: the document is what actually points at the card, so a card nothing points
 * at is left where it is and fails the delivery contract's own completeness check
 * rather than being quietly renamed to a page it was never drawn for.
 */
async function publishCardsUnderTheirRouteNames(publicDirectory: string): Promise<void> {
  const documents = await generatedDocuments(publicDirectory)
  const published = new Map<string, string>()

  for (const document of documents) {
    const html = await readFile(document, 'utf8')
    const drawnUrl = cardUrlPattern.exec(html)?.[1]

    if (!drawnUrl?.includes(`/${renderedCardDirectory}/`)) {
      continue
    }

    const drawnPath = new URL(drawnUrl).pathname
    const publishedPath = socialCardPathOf(routeOf(publicDirectory, document))

    /*
     * Two routes whose cards were drawn from the same facts share one drawn file,
     * because the renderer names a card after what it drew. Moving it twice would fail
     * here with nothing but an ENOENT to go on, so the collision is named instead: it
     * means two pages carry the same title, and what they need is different titles.
     */
    if (published.has(drawnUrl)) {
      throw new Error(
        `Two routes share one Social card (${drawnPath}): ${published.get(drawnUrl)} and ${publishedPath}. `
        + 'A card is drawn from the page\'s title, so two pages titled the same cannot be told apart.'
      )
    }

    await rename(join(publicDirectory, drawnPath), join(publicDirectory, publishedPath))
    published.set(drawnUrl, drawnUrl.replace(drawnPath, publishedPath))
  }

  for (const document of documents) {
    const html = await readFile(document, 'utf8')
    const republished = [...published].reduce(
      (text, [drawnUrl, publishedUrl]) => text.replaceAll(drawnUrl, publishedUrl),
      html
    )

    if (republished !== html) {
      await writeFile(document, republished, 'utf8')
    }
  }

  await rm(join(publicDirectory, renderedCardDirectory), { recursive: true, force: true })
}

export default defineNuxtModule({
  meta: {
    name: 'social-cards',
    configKey: 'socialCards'
  },
  setup(_options, nuxt) {
    const fonts = resolveFaces()
    // The renderer imports the list both as the default export and through `getFonts()`.
    const fontsModule = () => `const fonts = ${JSON.stringify(fonts)}\nexport default fonts\nexport function getFonts() { return fonts }`

    // Both changes wait for every other module to finish, so this is the last word on
    // either whatever order the modules happen to load in.
    nuxt.hook('modules:done', () => {
      // The renderer reads its faces from this virtual module. Replacing it rather than
      // adding to it is deliberate: a card is set in one family, so the whole answer is
      // stated here and no face the site never chose can reach one.
      nuxt.options.nitro.virtual = nuxt.options.nitro.virtual || {}
      nuxt.options.nitro.virtual['#og-image/fonts'] = fontsModule

      /*
       * The renderer also publishes the two Inter files it falls back to when a build
       * resolves no face of its own. This one resolves the site's, above, so nothing
       * would ever draw them — and a deployment that publishes 140KB of a typeface the
       * site does not use is publishing a Generated path family nobody decided on.
       */
      nuxt.options.nitro.publicAssets = (nuxt.options.nitro.publicAssets ?? [])
        .filter(asset => asset?.baseURL !== fallbackFontBaseUrl)
    })

    // Every card is drawn by the time prerendering is done, and nothing reads them
    // again afterwards, so this is the one moment they can be republished.
    nuxt.hook('nitro:init', (nitro) => {
      // The renderer also swaps in its own font module for the prerender build, which
      // is where every card is drawn, so the same answer has to be given there too.
      nitro.hooks.hook('prerender:config', (prerenderConfig) => {
        prerenderConfig.virtual = { ...prerenderConfig.virtual, '#og-image/fonts': fontsModule }
      })
      nitro.hooks.hook('prerender:done', async () => {
        await publishCardsUnderTheirRouteNames(nitro.options.output.publicDir)
      })
    })
  }
})
