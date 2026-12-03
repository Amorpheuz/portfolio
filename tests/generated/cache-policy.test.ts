import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { resolveDiscoveryMode } from '../../contracts/discovery.contract'
import {
  deliveryFormat,
  imageVariantDirectory,
  variantDigestLength
} from '../../contracts/image-delivery.contract'
import {
  canonicalRoutes,
  deindexedArtifacts,
  generatedPathFamilies,
  generatedTopLevelEntries,
  headerRuleMatches,
  immutableAssetPatterns,
  owningFamilies,
  publishedResumeDocuments
} from '../../contracts/routes.contract'
import { generatedDirectory, generatedFiles, generatedTopLevel } from '../support/generated-tree'

/**
 * The completeness half of the cache contract, asked of the tree a build actually
 * wrote. Whether each policy is the one Cloudflare applies is a question only a
 * response can answer, so the served matrix answers it; what only the artifact can
 * answer is whether a build emitted something nobody decided about.
 */

// The generated tree belongs to whichever build produced it, and a preview writes no
// sitemap, so the expectation comes from the same resolver the build used.
const mode = resolveDiscoveryMode(process.env)

const emitted = await generatedFiles()

const manifest = JSON.parse(await readFile(new URL('../../migration/manifest.json', import.meta.url), 'utf8'))

function countIn(familyName: string): number {
  const family = generatedPathFamilies.find(candidate => candidate.name === familyName)!

  return emitted.filter(path => family.owns(path)).length
}

describe('Generated cache policy', () => {
  // The discipline the pre-generation contract applies to `public/`, applied to the
  // other end: a family that arrives with a future framework version fails here rather
  // than being served on whatever the platform would have defaulted to.
  it('names every top-level path a build writes and writes every one it names', async () => {
    expect(await generatedTopLevel()).toEqual(generatedTopLevelEntries(mode === 'production').toSorted())
  })

  it('attributes every generated file to exactly one family', () => {
    // An empty or half-written tree would pass the loop below by asking it nothing. The
    // floor sits well under the roughly 150 files a build writes now that pages ship no
    // framework scripts, so it fails on a missing artifact rather than a smaller one.
    expect(emitted.length).toBeGreaterThan(100)

    for (const path of emitted) {
      const owners = owningFamilies(path).map(family => family.name)

      expect(owners, `${path} is owned by ${owners.length} families`).toHaveLength(1)
    }
  })

  /**
   * How many files each family holds, wherever the repository already keeps the
   * inventory that decides it. A family collapsing to a single member would satisfy
   * every check above while quietly meaning a build stopped emitting most of it, and
   * these are the counts that can be stated without transcribing a number that moves
   * whenever content or code does. `/_nuxt/` is deliberately absent: it is a function of
   * how the bundler splits, so a pinned count there would fail on changes that are not
   * regressions, and it is bounded by its own structural checks instead. `/_img/` is
   * absent for a nearer version of the same reason: how many variants a picture earns
   * depends on its own width and on whether each encoding beat the committed file, so
   * `image-delivery-output.test.ts` holds it to those rules rather than to a number.
   */
  it('holds the number of files every derivable family is supposed to hold', () => {
    // The generated inventory records what a build draws rather than what a source
    // supplies, and the Social cards are drawn straight into the tree, so only its
    // committed entries are counted here. One card per canonical route is counted below.
    const declaredPublicResources = [
      ...manifest.localAssets,
      ...manifest.remoteMedia,
      ...manifest.repositoryAssets,
      ...manifest.generatedAssets
    ].filter((resource: { target: string }) => resource.target.startsWith('public/'))

    expect(countIn('Committed public resource')).toBe(declaredPublicResources.length)
    expect(countIn('Social card')).toBe(canonicalRoutes.length)
    expect(countIn('Route payload')).toBe(canonicalRoutes.length)
    expect(countIn('Published resume')).toBe(publishedResumeDocuments.length)
    expect(countIn('Generated document'))
      .toBe(canonicalRoutes.length + deindexedArtifacts.filter(path => path.endsWith('.html')).length)

    // One pointer, one record for the build that just ran, and the two files Cloudflare
    // reads as configuration. A preview writes `robots.txt` and withholds the sitemap.
    expect(countIn('Deployment pointer')).toBe(1)
    expect(countIn('Build record')).toBe(1)
    expect(countIn('Delivery configuration')).toBe(2)
    expect(countIn('Discovery contract file')).toBe(mode === 'production' ? 2 : 1)

    // One database payload per content collection, which nothing here can derive, so
    // this holds the floor rather than pretending to know the number.
    expect(countIn('Content database payload')).toBeGreaterThan(1)
  })

  /*
   * A family matching nothing is a family describing a build that no longer exists, and
   * its policy would then be a decision about nothing. Every family the contract names
   * is emitted by the build that just ran, so one that quietly empties fails here
   * rather than sitting in the inventory as a decision about no files at all.
   */
  it('emits files for every family the contract names', () => {
    for (const family of generatedPathFamilies) {
      expect(emitted.some(path => family.owns(path)), family.name).toBe(true)
    }
  })

  /**
   * The evidence behind `Responsive image variant` being recorded as content-addressed,
   * taken from the tree rather than from the claim — because that claim is the only
   * thing standing between these files and a year-long freeze on the wrong bytes.
   *
   * A variant's name has to be a function of its own contents, so the digest it carries
   * is recomputed here from the bytes the build wrote. A pipeline that started naming
   * variants after their source, their width or their order would fail here rather than
   * being published under a directive that cannot be taken back.
   */
  it('names every image variant after a digest of its own bytes', async () => {
    const variants = emitted.filter(path => path.startsWith(`${imageVariantDirectory}/`))
    const named = new RegExp(
      `^${imageVariantDirectory}/.+-\\d+\\.([0-9a-f]{${variantDigestLength}})\\.${deliveryFormat}$`
    )

    expect(variants.length).toBeGreaterThan(0)

    for (const variant of variants) {
      const stated = named.exec(variant)

      expect(stated, `${variant} is not named as a variant`).not.toBeNull()

      const bytes = await readFile(new URL(variant, generatedDirectory))

      expect(stated![1], `${variant} is not named after its own bytes`)
        .toBe(createHash('sha256').update(bytes).digest('hex').slice(0, variantDigestLength))
    }
  })

  /**
   * Overlapping `_headers` rules merge rather than the more specific one winning, so a
   * path whose policy is revalidation has to be *unreachable* by every immutable
   * pattern rather than corrected after one matched. The contract proves that against
   * representative paths; this proves it against every file the build emitted.
   */
  it('leaves every immutable rule out of reach of every revalidating path', () => {
    const revalidating = emitted.filter(path => owningFamilies(path)[0]?.policy !== 'immutable')

    expect(revalidating.length).toBeGreaterThan(0)

    for (const path of revalidating) {
      for (const pattern of immutableAssetPatterns) {
        expect(headerRuleMatches(pattern, `/${path}`), `${pattern} reaches /${path}`).toBe(false)
      }
    }
  })
})
