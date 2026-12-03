import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'

/**
 * The generated-output digest an Acceptance report records for its Cutover candidate.
 *
 * A candidate is one immutable generated version, and a preview URL alone does not say
 * which bytes were behind it: the same URL serves whatever was uploaded to it, and a
 * commit says what was built rather than what came out. So the report pins a digest of
 * the artifact itself, and this is the one way to compute it — two people describing the
 * same candidate have to produce the same string, which they will not do by inventing a
 * hashing scheme each.
 *
 * The digest covers every file under the generated public directory, keyed by its path,
 * so a moved file changes it as surely as an edited one. Directory read order does not,
 * because the manifest is sorted before it is hashed, and neither does the platform's
 * path separator.
 *
 * Nor do the stamps Nuxt writes into every build, which would otherwise give each build of
 * one commit its own digest: a random build ID and its timestamp in `_nuxt/builds/`
 * (inside `latest.json`, and both inside and naming the file under `meta/`), and the
 * `prerenderedAt` time each `_payload.json` records. Those values are read as a fixed
 * placeholder before hashing; every other byte, theirs included, still counts. The build
 * is left as Nuxt makes it: this is a sanity check for the Acceptance report, not a
 * constraint on shipping.
 *
 *   PORTFOLIO_DISCOVERY=production pnpm run generate
 *   node scripts/generated-output-digest.ts [.output/public]
 */

const generatedDirectory = '.output/public'

export interface GeneratedOutputDigest {
  /** The digest to record, `sha256:` prefixed so the algorithm travels with it. */
  digest: string
  /** How many files it covers, which catches an empty or partial artifact at a glance. */
  files: number
}

/** Every file under a directory, as repository-style relative paths. */
async function generatedFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true })

  return entries
    .filter(entry => entry.isFile())
    .map(entry => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
}

function sha256(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex')
}

/** What a build stamp reads as, so two builds of the same source hash alike. */
const buildStamp = 'build-stamp'

const buildManifest = '_nuxt/builds/latest.json'
const buildMeta = /^_nuxt\/builds\/meta\/[^/]+\.json$/
const payload = /(^|\/)_payload\.json$/

/** The build ID Nuxt drew for this build, which also names the file under `meta/`. */
async function buildIdOf(directory: string, files: string[]): Promise<string | undefined> {
  if (!files.includes(buildManifest)) {
    return undefined
  }

  const { id } = JSON.parse(await readFile(join(directory, buildManifest), 'utf8')) as { id?: unknown }

  return typeof id === 'string' ? id : undefined
}

/** A file's path with the build ID read as the stamp, so `meta/<id>.json` keeps one name. */
function stablePath(file: string, buildId: string | undefined): string {
  return buildId ? file.replaceAll(buildId, buildStamp) : file
}

/**
 * A file's bytes with its build stamps read as the placeholder. Only the stamps change:
 * the build manifests' `id` and `timestamp`, and the value a payload's `prerenderedAt`
 * points to. A payload is Nuxt's devalue array, whose first entry maps each key to the
 * index holding its value. A file that does not parse as the shape expected is hashed as
 * it is, so the digest can only ever become stricter than intended, never blind.
 */
function stableContent(file: string, bytes: Buffer): Buffer | string {
  try {
    if (file === buildManifest || buildMeta.test(file)) {
      const manifest = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>

      return JSON.stringify({ ...manifest, id: buildStamp, timestamp: buildStamp })
    }

    if (payload.test(file)) {
      const values = JSON.parse(bytes.toString('utf8')) as unknown[]
      const keys = values[0] as Record<string, unknown> | undefined
      const at = keys?.prerenderedAt

      if (Array.isArray(values) && typeof at === 'number' && Number.isInteger(at) && at > 0 && at < values.length) {
        return JSON.stringify(values.with(at, buildStamp))
      }
    }
  } catch {
    // Not the JSON this expects: hash the bytes as they are.
  }

  return bytes
}

/**
 * Hashes each file, then hashes the sorted `<hash> <path>` manifest of all of them. The
 * intermediate manifest is what makes the result independent of the order the filesystem
 * happened to hand the files over in.
 */
export async function digestGeneratedOutput(directory: string = generatedDirectory): Promise<GeneratedOutputDigest> {
  const files = await generatedFiles(directory)
  const buildId = await buildIdOf(directory, files)

  const entries = await Promise.all(files.map(async file => ({
    path: stablePath(file, buildId),
    hash: sha256(stableContent(file, await readFile(join(directory, file))))
  })))
  const manifest = entries
    .toSorted((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))
    .map(({ hash, path }) => `${hash}  ${path}`)

  return { digest: `sha256:${sha256(manifest.join('\n'))}`, files: manifest.length }
}

if (import.meta.main) {
  const [directory = generatedDirectory] = process.argv.slice(2)

  try {
    const { digest, files } = await digestGeneratedOutput(resolve(directory))

    console.log(digest)
    console.error(`${files} files under ${directory}`)
  } catch (failure) {
    if ((failure as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw failure
    }

    console.error(`There is no ${directory} to digest. Generate the candidate first:\n\n    PORTFOLIO_DISCOVERY=production pnpm run generate`)
    process.exitCode = 1
  }
}
