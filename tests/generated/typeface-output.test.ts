import { access, readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { generatedDirectory, generatedDocuments, generatedFiles } from '../support/generated-tree'
import { firstScreenFaces, readFaces } from '../support/typefaces'
import { deindexedArtifacts } from '../../contracts/routes.contract'
import type { Face } from '../support/typefaces'

/**
 * That the faces the repository declares are the faces the build ships, and that every
 * rendered page warms the two its first screen is set in.
 *
 * The typeface contract reads the authored stylesheet, where every source is a package
 * path. Two things only the build decides: whether those paths became files the site
 * serves, and whether the minifier kept each rule whole — a `unicode-range` dropped or
 * merged away would leave every face claiming every character, and nothing would fail.
 * And each preload names a fingerprinted URL no source file contains, so whether it
 * points at the face it is meant to warm can only be asked of the output.
 */

/**
 * Every face the built stylesheets declare, with each source resolved to the URL it is
 * served at. The build writes sources relative to the stylesheet that names them, so a
 * source means nothing until it is read against where that stylesheet lives.
 */
const faces = (await Promise.all((await generatedFiles())
  .filter(path => path.endsWith('.css'))
  .map(async (path) => {
    const stylesheet = new URL(path, 'https://generated.invalid/')
    const declared = readFaces(await readFile(new URL(path, generatedDirectory), 'utf8'))

    return declared.map(face => ({ ...face, sources: face.sources.map(source => new URL(source, stylesheet).pathname) }))
  }))).flat()
const authored = readFaces(await readFile(new URL('../../app/assets/css/typefaces.css', import.meta.url), 'utf8'))

/** A face as a comparable record, minus its source, which the build rewrites. */
function shape({ family, weight, style, display, ranges }: Face) {
  return { family, weight, style, display, ranges }
}

/** The file the build serves at a root-relative URL. */
function servedFile(url: string): URL {
  return new URL(url.replace(/^\//, ''), generatedDirectory)
}

/**
 * The documents a visitor's first request returns with a rendered head. Both Deindexed
 * artifacts are framework shells that render nothing until the client boots, so a
 * preload there would arrive with the text it was meant to precede.
 */
const shells = new Set(deindexedArtifacts.filter(path => path.endsWith('.html')).map(path => path.slice(1)))
const renderedDocuments = (await generatedDocuments()).filter(path => !shells.has(path))

const fontPreload = /<link\b[^>]*\brel="preload"[^>]*\bas="font"[^>]*>/g

describe('Generated typefaces', () => {
  it('ships every declared face with its range and display intact', () => {
    const byFace = (a: Face, b: Face) => JSON.stringify(shape(a)).localeCompare(JSON.stringify(shape(b)))

    expect(faces.toSorted(byFace).map(shape)).toEqual(authored.toSorted(byFace).map(shape))
  })

  it('serves every face from a file the build wrote beside the page', async () => {
    const missing: string[] = []
    for (const source of faces.flatMap(face => face.sources)) {
      await access(servedFile(source)).catch(() => missing.push(source))
    }

    expect(faces.flatMap(face => face.sources)).not.toEqual([])
    expect(missing).toEqual([])
  })
})

describe('The preloaded faces in generated documents', () => {
  const firstScreen = firstScreenFaces(faces)

  it.each(renderedDocuments)('%s preloads Noto Serif at 400 and 500, Latin, and nothing else', async (path) => {
    const html = await readFile(new URL(path, generatedDirectory), 'utf8')
    const preloads = [...html.matchAll(fontPreload)].map(([link]) => link)

    expect(firstScreen, 'exactly one built face each is Noto Serif 400 and 500 for Latin text').toBeDefined()
    expect(preloads).toHaveLength(2)
    firstScreen!.forEach((face, index) => {
      expect(preloads[index]).toContain(`href="${face.sources[0]}"`)
      // A font preload without `crossorigin` is fetched twice: once by the preload, and
      // again by the face, which always requests in CORS mode.
      expect(preloads[index]).toMatch(/\bcrossorigin\b/)
    })
  })
})
