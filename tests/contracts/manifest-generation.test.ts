import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { deriveManifestSections, renderMigrationManifest } from '../../scripts/generate-manifest-inventories'

const manifestPath = new URL('../../migration/manifest.json', import.meta.url)

const derivedKeys = Object.keys(await deriveManifestSections())
const handAuthoredKeys = ['sourceRevision', 'documents', 'canonicalRoutes', 'testFixtures', 'localAssets', 'remoteMedia', 'generatedAssets']

async function regenerate(manifest: object): Promise<Record<string, unknown>> {
  return JSON.parse(await renderMigrationManifest(`${JSON.stringify(manifest, null, 2)}\n`))
}

describe('Migration manifest generation', () => {
  // The manifest stays a committed artifact, so the generator has to reproduce the
  // committed bytes exactly, key order and formatting included. A difference means
  // the checked-in file is stale.
  it('reproduces the committed manifest byte for byte', async () => {
    const committed = await readFile(manifestPath, 'utf8')

    expect(await renderMigrationManifest(committed)).toBe(committed)
  })

  it('refreshes stale derived inventories from the delivery contract', async () => {
    const committed = JSON.parse(await readFile(manifestPath, 'utf8'))
    const regenerated = await regenerate({
      ...committed,
      legacyAliases: [{ from: '/gone', to: '/', status: 308 }],
      publishedResumes: committed.publishedResumes.map((resume: object) => ({ ...resume, sha256: '0'.repeat(64) })),
      declaredMissingRoutes: [],
      deindexedArtifacts: ['/404'],
      externalDestinations: [{ href: 'https://example.com/', sources: ['content/pages/index.md'] }]
    })

    for (const key of derivedKeys) {
      expect(regenerated[key], key).toEqual(committed[key])
    }
  })

  it('leaves every hand-authored section untouched', async () => {
    const committed = JSON.parse(await readFile(manifestPath, 'utf8'))
    const edited = { ...committed, sourceRevision: 'f'.repeat(40), canonicalRoutes: ['/only'] }
    const regenerated = await regenerate(edited)

    for (const key of handAuthoredKeys) {
      expect(regenerated[key], key).toEqual(edited[key])
    }
  })
})
