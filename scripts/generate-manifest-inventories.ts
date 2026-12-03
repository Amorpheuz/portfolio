import { readFile, writeFile } from 'node:fs/promises'
// Node resolves no extensions, so the runnable script spells this import in full.
import { deriveManifestInventories, type ManifestInventories } from '../contracts/routes.contract.ts'
import { deriveExternalDestinations, type ExternalDestination } from '../lib/content.corpus.ts'

/**
 * Regenerates the parts of the Migration manifest that mirror `routes.contract.ts` —
 * the Legacy alias inventory, the Published resume records and their source
 * checksums, the Declared-missing routes, and the Deindexed artifacts — and the
 * External destination inventory that mirrors the authored corpus. Everything else in
 * the manifest is hand-authored provenance and is carried through untouched.
 *
 * It is a deliberate maintenance step rather than part of any verification command;
 * `docs/architecture.md` documents when to run it.
 *
 *   node scripts/generate-manifest-inventories.ts
 */

const manifestPath = new URL('../migration/manifest.json', import.meta.url)

export interface ManifestSections extends ManifestInventories {
  externalDestinations: readonly ExternalDestination[]
}

/** Every manifest section the repository derives rather than transcribes. */
export async function deriveManifestSections(): Promise<ManifestSections> {
  return {
    ...await deriveManifestInventories(),
    externalDestinations: await deriveExternalDestinations()
  }
}

/**
 * Takes the committed manifest text and returns the regenerated text. Reading the
 * current manifest first is what keeps the hand-authored sections and the key order
 * intact; only the derived inventories are replaced.
 */
export async function renderMigrationManifest(committedManifest: string): Promise<string> {
  const manifest = JSON.parse(committedManifest)

  return `${JSON.stringify({ ...manifest, ...await deriveManifestSections() }, null, 2)}\n`
}

if (import.meta.main) {
  await writeFile(manifestPath, await renderMigrationManifest(await readFile(manifestPath, 'utf8')), 'utf8')
}
