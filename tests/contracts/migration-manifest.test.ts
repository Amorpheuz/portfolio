import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { markdownMediaDestinations, repositoryFiles } from '../../lib/content.corpus'
import { faviconIcoPath, faviconPngPath, faviconPngSizes } from '../../contracts/site-mark.contract'
import {
  declaredMissingRoutes,
  legacyAliases,
  deindexedArtifacts,
  publishedResumeDocuments
} from '../../contracts/routes.contract'

const repositoryRoot = new URL('../../', import.meta.url)
const manifestPath = new URL('migration/manifest.json', repositoryRoot)

/**
 * A document authored in this repository after the pinned source revision has no
 * `source`: nothing was migrated, so there is no provenance to record, but it is still
 * inside the completeness boundary like every other document.
 */
interface ManifestDocument {
  source?: string
  target: string
  canonicalRoute: string
}

function manifestDocuments(manifest: { documents: Record<string, ManifestDocument[]> }): ManifestDocument[] {
  return Object.values(manifest.documents).flat()
}

describe('Migration manifest', () => {
  it('records the general, project, and post routes with their pinned source documents, if any', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    expect(manifest.sourceRevision).toBe('3d5c1731ece1a382cffd2051eec800462f6c31c6')
    expect(manifest.documents.pages).toEqual([
      { source: 'src/pages/index.mdx', target: 'content/pages/index.md', canonicalRoute: '/' },
      { source: 'src/pages/about.mdx', target: 'content/pages/about.md', canonicalRoute: '/about' },
      { source: 'src/pages/uses.mdx', target: 'content/pages/uses.md', canonicalRoute: '/uses' },
      { source: 'src/pages/projects.mdx', target: 'app/pages/projects/index.vue', canonicalRoute: '/projects' },
      { source: 'src/pages/posts.mdx', target: 'app/pages/posts/index.vue', canonicalRoute: '/posts' }
    ])
    expect(manifest.documents.keyboards).toEqual([
      { target: 'content/keyboards/eave65.md', canonicalRoute: '/uses/eave65' }
    ])
    expect(manifest.documents.projects).toEqual([
      { source: 'src/projects/admission-system.mdx', target: 'content/projects/admission-system.md', canonicalRoute: '/projects/admission-system' },
      { target: 'content/projects/chavi-viz.md', canonicalRoute: '/projects/chavi-viz' },
      { source: 'src/projects/commiticons.mdx', target: 'content/projects/commiticons.md', canonicalRoute: '/projects/commiticons' },
      { target: 'content/projects/cot.md', canonicalRoute: '/projects/cot' },
      { source: 'src/projects/furmiliar.mdx', target: 'content/projects/furmiliar.md', canonicalRoute: '/projects/furmiliar' },
      { source: 'src/projects/gadget-cms.mdx', target: 'content/projects/gadget-cms.md', canonicalRoute: '/projects/gadget-cms' },
      { source: 'src/projects/intelligent-donor.mdx', target: 'content/projects/intelligent-donor.md', canonicalRoute: '/projects/intelligent-donor' },
      { source: 'src/projects/onion-rooting.mdx', target: 'content/projects/onion-rooting.md', canonicalRoute: '/projects/onion-rooting' },
      { target: 'content/projects/pin.md', canonicalRoute: '/projects/pin' }
    ])
    expect(manifest.canonicalRoutes).toEqual([
      '/',
      '/about',
      '/uses',
      '/uses/eave65',
      '/projects',
      '/posts',
      '/projects/admission-system',
      '/projects/chavi-viz',
      '/projects/commiticons',
      '/projects/cot',
      '/projects/furmiliar',
      '/projects/gadget-cms',
      '/projects/intelligent-donor',
      '/projects/onion-rooting',
      '/projects/pin',
      '/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest',
      '/posts/adding-dev-badge-to-github-starter',
      '/posts/dev-notes-hacktoberfest-week-1',
      '/posts/dev-notes-hacktoberfest-week-2-3',
      '/posts/i-have-a-portfolio-now',
      '/posts/wsl2-setup-dev-to-with-linux-but-on-windows',
      '/posts/commiticons-identify-commits-with-avatars-via-actions'
    ])
  })

  // The manifest is the completeness boundary for delivery too, so it must reproduce
  // the contract that actually generates `_redirects`, `_headers`, and the documents.
  it('inventories every declared alias, resume source, and declared-missing probe', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    expect(manifest.legacyAliases).toEqual(legacyAliases.map(({ from, to, status }) => ({ from, to, status })))
    expect(manifest.declaredMissingRoutes).toEqual(declaredMissingRoutes)
    expect(manifest.deindexedArtifacts).toEqual(deindexedArtifacts)

    expect(manifest.publishedResumes).toHaveLength(2)
    for (const [index, resume] of manifest.publishedResumes.entries()) {
      const document = publishedResumeDocuments[index]!
      expect(resume).toMatchObject({
        source: document.source,
        publicPath: document.publicPath,
        mediaType: document.mediaType,
        indexable: document.indexable
      })

      const bytes = await readFile(new URL(resume.source, repositoryRoot))
      expect(createHash('sha256').update(bytes).digest('hex'), resume.source).toBe(resume.sha256)
    }
  })

  // The Commiticons article is the only source filename whose case cannot be reused
  // publicly, so provenance keeps the authored casing while the route stays lowercase.
  it('records all seven posts, preserving source filename casing as provenance', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    expect(manifest.documents.posts).toEqual([
      { source: 'src/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.mdx', target: 'content/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest.md', canonicalRoute: '/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest' },
      { source: 'src/posts/2019/10/adding-dev-badge-to-github-starter.mdx', target: 'content/posts/adding-dev-badge-to-github-starter.md', canonicalRoute: '/posts/adding-dev-badge-to-github-starter' },
      { source: 'src/posts/2019/10/dev-notes-hacktoberfest-week-1.mdx', target: 'content/posts/dev-notes-hacktoberfest-week-1.md', canonicalRoute: '/posts/dev-notes-hacktoberfest-week-1' },
      { source: 'src/posts/2019/10/dev-notes-hacktoberfest-week-2-3.mdx', target: 'content/posts/dev-notes-hacktoberfest-week-2-3.md', canonicalRoute: '/posts/dev-notes-hacktoberfest-week-2-3' },
      { source: 'src/posts/2020/05/i-have-a-portfolio-now.mdx', target: 'content/posts/i-have-a-portfolio-now.md', canonicalRoute: '/posts/i-have-a-portfolio-now' },
      { source: 'src/posts/2020/06/wsl2-setup-dev-to-with-linux-but-on-windows.mdx', target: 'content/posts/wsl2-setup-dev-to-with-linux-but-on-windows.md', canonicalRoute: '/posts/wsl2-setup-dev-to-with-linux-but-on-windows' },
      { source: 'src/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions.mdx', target: 'content/posts/commiticons-identify-commits-with-avatars-via-actions.md', canonicalRoute: '/posts/commiticons-identify-commits-with-avatars-via-actions' }
    ])
  })

  it('represents all twenty-two authored documents', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const documents = manifestDocuments(manifest)

    expect(documents).toHaveLength(22)
    expect(documents.map(document => document.canonicalRoute).toSorted())
      .toEqual([...manifest.canonicalRoutes].toSorted())
  })

  it('is the completeness boundary for every declared target and the authored content tree', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const documentTargets = manifestDocuments(manifest).map(document => document.target)
    const fixtureTargets: string[] = manifest.testFixtures.map((fixture: { target: string }) => fixture.target)
    const assetTargets: string[] = [...manifest.localAssets, ...manifest.remoteMedia, ...manifest.repositoryAssets]
      .map((asset: { target: string }) => asset.target)

    for (const target of [...documentTargets, ...fixtureTargets, ...assetTargets]) {
      const targetStats = await stat(new URL(target, repositoryRoot))
      expect(targetStats.isFile(), target).toBe(true)
    }

    const authoredDocuments = (await repositoryFiles('content/')).filter(entry => entry.endsWith('.md'))

    expect(authoredDocuments.toSorted()).toEqual(
      [...documentTargets, ...fixtureTargets].filter(target => target.startsWith('content/')).toSorted()
    )
  })

  // An asset added with a document written here has no legacy `source`, so it says in
  // `origin` where its bytes came from instead.
  it('records byte-identical local portrait, general, and project assets', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    expect(manifest.localAssets).toHaveLength(15)

    for (const asset of manifest.localAssets) {
      const bytes = await readFile(new URL(asset.target, repositoryRoot))
      const checksum = createHash('sha256').update(bytes).digest('hex')
      expect(checksum, asset.target).toBe(asset.sha256)
      expect(asset.source ?? asset.origin, asset.target).toBeTruthy()
    }
  })

  /*
   * Two migrated images showed a personal email address, so their bytes are
   * deliberately no longer the legacy site's. Each keeps the legacy hash and says what
   * was painted over, so the inventory still answers what stood there, and no other
   * asset may drift from its legacy bytes without joining this list.
   */
  it('names every migrated asset whose bytes were redacted, and why', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const redacted = [...manifest.localAssets, ...manifest.remoteMedia]
      .filter((asset: { redaction?: string }) => asset.redaction !== undefined)

    expect(redacted.map((asset: { target: string }) => asset.target)).toEqual([
      'public/images/projects/admission-system/admission-general.jpg',
      'public/images/imported/commiticons/commiticons-demo.gif'
    ])

    for (const asset of redacted) {
      expect(asset.redaction, asset.target).toMatch(/painted over/)
      expect(asset.legacySha256, asset.target).toMatch(/^[0-9a-f]{64}$/)
      expect(asset.legacySha256, asset.target).not.toBe(asset.sha256)
    }
  })

  /*
   * The five images this repository draws for itself. They were migrated assets like
   * any other until ticket 13's sweep found the mark still drawn in the pre-redesign
   * navy and pink; redrawing them made their bytes deliberately unequal to the legacy
   * site's, which is precisely what the assertion above forbids.
   *
   * So they are recorded as what they became rather than left to weaken that rule, and
   * each one still names the legacy file it replaced — a migration inventory that
   * forgets what stood where cannot answer the question it exists for.
   */
  it('records the repository-drawn marks with the migrated files they replaced', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const drawn = manifest.repositoryAssets

    expect(drawn).toHaveLength(5)
    expect(drawn.map((asset: { target: string }) => asset.target)).toEqual([
      faviconIcoPath,
      ...faviconPngSizes.map(edge => faviconPngPath(edge))
    ])

    for (const asset of drawn) {
      const bytes = await readFile(new URL(asset.target, repositoryRoot))

      expect(createHash('sha256').update(bytes).digest('hex'), asset.target).toBe(asset.sha256)
      expect(asset.drawnBy, asset.target).toBe('scripts/render-site-mark.ts')
      expect(asset.replaces, asset.target).toMatch(/^static\/images\/favicon/)
    }
  })

  it('records the localized Commiticons demo with provenance and matching bytes', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    const media = manifest.remoteMedia.find((item: { sourceDocument: string }) => item.sourceDocument === 'src/projects/commiticons.mdx')

    expect(media).toEqual({
      sourceUrl: 'https://i.imgur.com/eXBR3hs.gif',
      target: 'public/images/imported/commiticons/commiticons-demo.gif',
      publicUrl: '/images/imported/commiticons/commiticons-demo.gif',
      sourceDocument: 'src/projects/commiticons.mdx',
      retrievedAt: '2026-08-18',
      legacySha256: '46eb92a22ca2984f2d794cc91e6a0973ae4c6c55d5c05abbd4124a707aac045a',
      redaction: 'The commit-email dropdown in the first 52 frames is painted over, hiding a personal address the site does not publish.',
      sha256: 'd3afe9d2e41985c84ada4beb46af50e69b769cd8e858c87175ae69e6afa78fe9'
    })

    const bytes = await readFile(new URL(media.target, repositoryRoot))
    const checksum = createHash('sha256').update(bytes).digest('hex')
    expect(checksum).toBe(media.sha256)
  })

  it('records all localized 2019 post media with provenance and matching bytes', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const postMedia = manifest.remoteMedia.filter((media: { sourceDocument: string }) => media.sourceDocument.startsWith('src/posts/2019/'))

    expect(postMedia).toMatchObject([
      {
        sourceUrl: 'https://media.giphy.com/media/l0He4nkyI5cMhXzvW/giphy.gif',
        publicUrl: '/images/imported/posts/manjaro/personal-requirements.gif',
        sourceDocument: 'src/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.mdx',
        retrievedAt: '2026-08-18'
      },
      {
        sourceUrl: 'https://media.giphy.com/media/7JTpNYu7oYGX98KJkL/giphy.gif',
        publicUrl: '/images/imported/posts/manjaro/almost-done.gif',
        sourceDocument: 'src/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.mdx',
        retrievedAt: '2026-08-18'
      },
      {
        sourceUrl: 'https://media.giphy.com/media/5p2wQFyu8GsFO/giphy.gif',
        publicUrl: '/images/imported/posts/manjaro/amazing.gif',
        sourceDocument: 'src/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.mdx',
        retrievedAt: '2026-08-18'
      },
      {
        sourceUrl: 'https://thepracticaldev.s3.amazonaws.com/i/kbcx46vvdllb4bx62qki.png',
        publicUrl: '/images/imported/posts/adding-dev-badge/dev-badge.png',
        sourceDocument: 'src/posts/2019/10/adding-dev-badge-to-github-starter.mdx',
        retrievedAt: '2026-08-18'
      }
    ])

    for (const media of postMedia) {
      const bytes = await readFile(new URL(media.target, repositoryRoot))
      const checksum = createHash('sha256').update(bytes).digest('hex')
      expect(checksum, media.target).toBe(media.sha256)
    }
  })

  it('records all localized 2020 post media with provenance and matching bytes', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const postMedia = manifest.remoteMedia.filter((media: { sourceDocument: string }) => media.sourceDocument.startsWith('src/posts/2020/'))

    expect(postMedia).toMatchObject([
      {
        sourceUrl: 'https://media.giphy.com/media/MWYbIyPpTXYVa/giphy.gif',
        publicUrl: '/images/imported/posts/portfolio-announcement/excited.gif',
        sourceDocument: 'src/posts/2020/05/i-have-a-portfolio-now.mdx',
        retrievedAt: '2026-08-18'
      },
      {
        sourceUrl: 'https://media.giphy.com/media/YLHwkqayc1j7a/giphy.gif',
        publicUrl: '/images/imported/posts/portfolio-announcement/long-list.gif',
        sourceDocument: 'src/posts/2020/05/i-have-a-portfolio-now.mdx',
        retrievedAt: '2026-08-18'
      }
    ])

    for (const media of postMedia) {
      const bytes = await readFile(new URL(media.target, repositoryRoot))
      const checksum = createHash('sha256').update(bytes).digest('hex')
      expect(checksum, media.target).toBe(media.sha256)
    }
  })

  // Remote media is the part of the corpus that can rot, so the manifest has to be the
  // boundary for it too: every authored document reference must resolve to a local file.
  // Code is authored technical content rather than media, so `content.corpus.ts` — the
  // one reader of authored links — leaves it literal.
  it('bounds every content-owned media reference known at the pinned revision', async () => {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))

    expect(manifest.remoteMedia).toHaveLength(7)

    const documentTargets = manifestDocuments(manifest)
      .map(document => document.target)
      .filter(target => target.startsWith('content/'))
    const publicUrls = new Set<string>(manifest.remoteMedia.map((media: { publicUrl: string }) => media.publicUrl))
    const localAssetUrls = new Set<string>(manifest.localAssets
      .map((asset: { target: string }) => asset.target.replace(/^public/, '')))
    const references: string[] = []

    for (const target of documentTargets) {
      for (const source of markdownMediaDestinations(await readFile(new URL(target, repositoryRoot), 'utf8'))) {
        expect(publicUrls.has(source) || localAssetUrls.has(source), `${target} references ${source}`).toBe(true)
        references.push(source)
      }
    }

    // Every localized item stays reachable from the corpus. This also stops the scan
    // above from passing vacuously if reference matching ever stops finding anything.
    expect([...new Set(references)].filter(source => publicUrls.has(source)).toSorted())
      .toEqual([...publicUrls].toSorted())
  })
})
