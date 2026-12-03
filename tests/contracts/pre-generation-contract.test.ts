import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  collectComponentReferences,
  collectCorpusReferences,
  deriveExternalDestinations,
  isInternalDestination,
  repositoryFiles,
  unreadableLinkForms
} from '../../lib/content.corpus'
import { portfolioDataSchema } from '../../lib/content.schema'
import { imageVariantDirectory } from '../../contracts/image-delivery.contract'
import { legacyAliases, publishedResumeDocuments } from '../../contracts/routes.contract'
import { socialCardDirectory } from '../../contracts/social-card.contract'

/**
 * The Migration manifest is the completeness boundary for the corpus, so these checks
 * run before anything is generated: a document, public resource, internal link, or
 * off-site destination that is missing, unexpected, or rewritten fails here rather
 * than surviving into generated output.
 */

const repositoryRoot = new URL('../../', import.meta.url)

const manifest = JSON.parse(await readFile(new URL('migration/manifest.json', repositoryRoot), 'utf8'))

/**
 * Every committed file under `public/`. The generated inventory is filtered by that
 * prefix because it answers a wider question than this one: it records what a build
 * produces rather than what a source supplies, and a Social card is produced straight
 * into the generated tree without ever being committed.
 *
 * The repository's own marks are committed like a migrated asset and published like
 * one; what separates them is only where their bytes came from, which is the migration
 * manifest's business rather than this inventory's.
 */
const declaredPublicTargets: string[] = [
  ...manifest.localAssets,
  ...manifest.remoteMedia,
  ...manifest.repositoryAssets,
  ...manifest.generatedAssets
].map((resource: { target: string }) => resource.target)
  .filter((target: string) => target.startsWith('public/'))

/** Every internal link the repository publishes, authored or hardcoded in a route. */
async function internalReferences() {
  return [...await collectCorpusReferences(), ...await collectComponentReferences()]
    .filter(reference => isInternalDestination(reference.destination))
}

describe('Public resource inventory', () => {
  // A stray asset is as much a migration defect as a missing one: it is either
  // unaccounted-for provenance or a leftover the deployment would publish.
  it('declares every committed public resource exactly once and nothing more', async () => {
    expect((await repositoryFiles('public/')).toSorted()).toEqual(declaredPublicTargets.toSorted())
    expect(new Set(declaredPublicTargets).size).toBe(declaredPublicTargets.length)
  })

  /*
   * What a build writes rather than what a source supplies, and where each of them comes
   * from. The Social cards are drawn from nothing but a page's own title; the image
   * variants are re-encodings of the committed files two entries above, which is why
   * both are named here and neither is committed.
   *
   * `public/` holds none of it. The repository-owned Social preview fallback was the
   * last such file, and every canonical route now carries a card of its own, so it was
   * retired rather than redrawn.
   */
  it('attributes every generated resource to what draws it', () => {
    expect(manifest.generatedAssets).toEqual([
      expect.objectContaining({
        target: `${socialCardDirectory}/`,
        generator: expect.stringContaining('SocialCard')
      }),
      expect.objectContaining({
        target: `${imageVariantDirectory}/`,
        generator: expect.stringContaining('modules/image-delivery.ts')
      })
    ])

    for (const { target } of manifest.generatedAssets) {
      expect(target.startsWith('public/'), `${target} is committed`).toBe(false)
    }
  })
})

describe('Internal destinations', () => {
  it('address a Canonical URL, a Published resume, or a committed public resource', async () => {
    const resolvable = new Set([
      ...manifest.canonicalRoutes,
      ...publishedResumeDocuments.map(document => document.publicPath),
      ...declaredPublicTargets.map(target => target.replace(/^public/, ''))
    ])

    const internal = await internalReferences()

    expect(internal.length).toBeGreaterThan(0)
    for (const { destination, source } of internal) {
      expect(resolvable.has(destination), `${source} addresses ${destination}`).toBe(true)
    }
  })

  // A link that lands on a Legacy alias costs the visitor a redirect the migration
  // exists to avoid, so no link the repository publishes may take one.
  it('never take a Legacy alias or an added trailing slash', async () => {
    const aliasPaths = new Set(legacyAliases.map(({ from }) => from))

    for (const { destination, source } of await internalReferences()) {
      expect(aliasPaths.has(destination), `${source} addresses the Legacy alias ${destination}`).toBe(false)
      expect(destination === '/' || !destination.endsWith('/'), `${source} addresses ${destination}`).toBe(true)
    }
  })
})

describe('External destinations', () => {
  it('are inventoried in the manifest exactly as the corpus addresses them', async () => {
    expect(manifest.externalDestinations).toEqual(await deriveExternalDestinations())
  })

  it('name the authored files that carry them', async () => {
    for (const { href, sources } of manifest.externalDestinations) {
      for (const source of sources) {
        expect(await readFile(new URL(source, repositoryRoot), 'utf8'), `${source} carries ${href}`).toContain(href)
      }
    }
  })

  // Faithful import means the authored `href` reached the migrated document unchanged.
  // These are the destinations a well-meaning normalization pass would rewrite first.
  it('preserve the scheme, casing, and slash the author published', () => {
    const inventory: string[] = manifest.externalDestinations.map(({ href }: { href: string }) => href)

    expect(inventory).toContain('http://docs.dev.to/')
    expect(inventory).toContain('https://twitter.com/Amorpheuz')
    expect(inventory).toContain('https://twitter.com/amorpheuz')
    expect(inventory).toContain('https://github.com/Amorpheuz/')
    expect(inventory).toContain('https://en.wikipedia.org/wiki/Tr_(Unix)')
  })

  // The inventory can only bound what the reader understands, so a link written in a
  // form it would skip has to fail here rather than quietly leave the boundary.
  it('are never authored in a form the corpus reader would skip', async () => {
    for (const source of (await repositoryFiles('content/')).filter(entry => entry.endsWith('.md'))) {
      const forms = unreadableLinkForms(await readFile(new URL(source, repositoryRoot), 'utf8'))

      expect(forms, `${source} uses a link form the corpus reader does not read`).toEqual([])
    }
  })
})

describe('Authored data documents', () => {
  it('keep every curated list in the order the owner authored it', async () => {
    const files = await repositoryFiles('content/data/')

    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const authored = parse(await readFile(new URL(file, repositoryRoot), 'utf8'))

      expect(portfolioDataSchema.parse(authored), file).toEqual(authored)
    }
  })

  // Curated order is authoritative rather than incidental, so a list that happens to
  // read alphabetically must not be taken as licence to sort the rest.
  it('present curated technologies as ranked rather than sorted', async () => {
    const profile = parse(await readFile(new URL('content/data/profile.yml', repositoryRoot), 'utf8'))

    expect(profile.technologies).not.toEqual(profile.technologies.toSorted())
  })
})

describe('Published resume inputs', () => {
  it('supply the authored Markdown and the Resume sheet drawn from it in their published form', async () => {
    const [pdf, markdown] = publishedResumeDocuments

    const pdfBytes = await readFile(new URL(pdf!.source, repositoryRoot))
    expect(pdfBytes.subarray(0, 5).toString('latin1'), pdf!.source).toBe('%PDF-')
    expect(pdfBytes.byteLength).toBeGreaterThan(0)

    const markdownText = await readFile(new URL(markdown!.source, repositoryRoot), 'utf8')
    expect(markdownText.startsWith('# '), markdown!.source).toBe(true)
    expect(markdownText.trim().length).toBeGreaterThan(0)
  })

  // The source filenames carry a version the public identities deliberately do not.
  it('publish stable identities that reveal neither the filename nor a route', () => {
    for (const { source, publicPath } of publishedResumeDocuments) {
      expect(publicPath).not.toContain(source.replace('resume/', ''))
      expect(manifest.canonicalRoutes).not.toContain(publicPath)
    }
  })
})
