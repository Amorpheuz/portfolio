import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * What a build actually wrote, read from the tree rather than from memory.
 *
 * Every seam that asks the artifact a question about more than one file walks it the
 * same way — the completeness check that every emitted family is one the contract
 * named, the served matrix proving each family's policy, the draft search, the document
 * language check, the highlighted-token measurement — so the walk, the directory, and
 * the path form live here once. Paths come back relative to the root of the generated
 * tree, sorted, and with forward slashes, which is the form `routes.contract.ts` states
 * its families in and the form a caller can hand straight back to `new URL`.
 */

export const generatedDirectory = new URL('../../.output/public/', import.meta.url)

export async function generatedFiles(): Promise<string[]> {
  const entries = await readdir(generatedDirectory, { recursive: true, withFileTypes: true })
  const root = fileURLToPath(generatedDirectory)

  return entries
    .filter(entry => entry.isFile())
    .map(entry => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .toSorted()
}

/**
 * Every generated HTML document. Both Deindexed artifacts are documents like any other
 * here, which is what lets a caller name them rather than count them.
 */
export async function generatedDocuments(): Promise<string[]> {
  return (await generatedFiles()).filter(path => path.endsWith('.html'))
}

/**
 * The contents of every stylesheet a build wrote.
 *
 * Read by walking the tree rather than by name, because the build hashes each filename
 * on every content change — and returned whole, because the two seams that ask about
 * bundled CSS ask different questions of it: which single sheet declares the theme, and
 * what every sheet together says about one selector.
 */
export async function generatedStylesheets(): Promise<string[]> {
  return Promise.all((await generatedFiles())
    .filter(path => path.endsWith('.css'))
    .map(async path => readFile(new URL(path, generatedDirectory), 'utf8')))
}

/** Every entry at the top of the generated tree, files and directories alike. */
export async function generatedTopLevel(): Promise<string[]> {
  return (await readdir(generatedDirectory)).toSorted()
}

/** How many members of one family the served matrix probes. */
const probesPerFamily = 6

/**
 * A bounded, deterministic spread across one family's paths, or all of them where a
 * family is small enough. Probing every emitted file would spend hundreds of requests
 * re-proving one rule; probing only the first would let a family whose members differ —
 * an image variant's width, an asset extension — be represented by whichever one sorts
 * earliest.
 */
export function spreadAcross(paths: readonly string[]): string[] {
  const sorted = paths.toSorted()

  if (sorted.length <= probesPerFamily) {
    return sorted
  }

  const step = (sorted.length - 1) / (probesPerFamily - 1)

  return [...new Set(Array.from(
    { length: probesPerFamily },
    (_, index) => sorted[Math.round(index * step)]!
  ))]
}
