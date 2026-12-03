import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parse } from 'yaml'
import { imageVariantDirectory } from './image-delivery.contract.ts'
import { resumeSheet, resumeSource } from './resume.contract.ts'
import { socialCardDirectory } from './social-card.contract.ts'

/**
 * The complete public delivery contract: every bounded Legacy alias, the two
 * Published resume documents, the response headers Cloudflare Workers Static Assets
 * must emit, the cache policy every family of generated paths carries and why, and the
 * site-record facts a generated document states about the site itself. It is the single
 * source of truth for the generated `_redirects` and `_headers` files and for the
 * Migration manifest inventory.
 *
 * Some of what it states is a *served* fact rather than a written one — which URL a
 * generated file is reachable at, what a revalidating response looks like. Those live
 * here beside the policies they describe rather than in the seams that assert them, so
 * that two seams asking the same question cannot answer it differently.
 */

/**
 * The site record is the one authority for the facts a generated document states about
 * the site itself, so the delivery contract reads it rather than restating the host
 * that `usePageSeo` already trusts or the language `app.vue` already renders.
 */
const siteRecord = parse(readFileSync(new URL('../content/data/site.yml', import.meta.url), 'utf8'))

export const canonicalOrigin: string = siteRecord.url

/**
 * The document language every generated document must declare. `app.vue` sets it from
 * the same record on a route it renders, but neither Deindexed artifact runs it:
 * `404.html` renders `error.vue` instead, and `200.html` carries no application head at
 * all. Configuring it from here reaches every generated document without a second
 * spelling of a value `content.schema.ts` validates as authored data.
 */
export const siteLanguage: string = siteRecord.language

/**
 * The Migration manifest is the completeness boundary for the corpus, so the delivery
 * contract reads the Canonical URLs from it rather than keeping a parallel list that
 * could fall behind the content it describes.
 */
export const canonicalRoutes: readonly string[] = JSON.parse(
  readFileSync(new URL('../migration/manifest.json', import.meta.url), 'utf8')
).canonicalRoutes

/** Every Legacy alias is permanent, preserves the query string, and lands in one hop. */
export const legacyAliasStatus = 308 as const

export interface LegacyAlias {
  from: string
  to: string
  status: typeof legacyAliasStatus
}

export interface PublishedResumeDocument {
  /** Repository-relative source: the owner's Markdown, or the Resume sheet drawn from it. Its filename is never published. */
  source: string
  publicPath: string
  mediaType: string
  indexable: boolean
}

const generalPagePaths = ['/about', '/uses', '/projects', '/posts']

const projectDetailPaths = [
  '/projects/admission-system',
  '/projects/commiticons',
  '/projects/furmiliar',
  '/projects/gadget-cms',
  '/projects/intelligent-donor',
  '/projects/onion-rooting'
]

/**
 * The seven published Gatsby post paths, spelled exactly as they were generated from
 * the source filenames. `DEV` and `Identify` were URL-significant uppercase segments.
 */
const datedPostPaths = [
  '/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest',
  '/posts/2019/10/adding-dev-badge-to-github-starter',
  '/posts/2019/10/dev-notes-hacktoberfest-week-1',
  '/posts/2019/10/dev-notes-hacktoberfest-week-2-3',
  '/posts/2020/05/i-have-a-portfolio-now',
  '/posts/2020/06/wsl2-setup-dev-to-with-linux-but-on-windows',
  '/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions'
]

export const publishedResumeDocuments: readonly PublishedResumeDocument[] = [
  {
    source: resumeSheet,
    publicPath: '/resume.pdf',
    mediaType: 'application/pdf',
    indexable: true
  },
  {
    source: resumeSource,
    publicPath: '/resume.md',
    mediaType: 'text/markdown',
    indexable: false
  }
]

/**
 * Nuxt prerenders `404.html` from `error.vue`, and Nitro emits `200.html` as the SPA
 * fallback shell. Cloudflare serves the former for real misses, which also leaves both
 * addressable with a `200` status.
 * That status cannot be corrected without runtime Worker logic, so the artifacts are
 * held out of the index instead of being recreated as content routes.
 */
export const deindexedArtifacts = ['/404', '/404.html', '/200', '/200.html']

/**
 * Every response served under a `workers.dev` hostname is a preview of the portfolio
 * rather than the portfolio, so it is withheld from the index at the host level. This
 * covers versions built with the production configuration too, which is the only
 * protection that does not depend on the build knowing which branch produced it.
 * A placeholder matches exactly one label, so the two-label form covers both the base
 * route (`<worker>.<account>.workers.dev`) and an immutable version preview
 * (`<version>-<worker>.<account>.workers.dev`), and the one-label form covers the bare
 * account subdomain. Unlike a path rule, a host rule also reaches a genuine miss.
 */
export const previewHostPatterns: readonly string[] = [
  'https://:worker.:account.workers.dev/*',
  'https://:account.workers.dev/*'
]

/**
 * Headers every response carries, on the live host and on every preview. The site has no
 * logins, forms or embeds, so these only close what a browser would otherwise allow by
 * default: guessing a response's type, being framed by another site, sending the full URL
 * to other sites, and asking for the camera, microphone or location.
 *
 * They are keyed by host because only a host rule reaches a genuine miss. A rule that repeats
 * another's pattern replaces it rather than merging, so `renderHeadersFile` writes one rule
 * per host, with a preview host's `X-Robots-Tag` in the same rule.
 */
export const securityHeaders: readonly (readonly [name: string, value: string])[] = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()']
]

export const securityHeaderHostPatterns: readonly string[] = [
  `${canonicalOrigin}/*`,
  ...previewHostPatterns
]

/**
 * The one file a client reads to notice that a deployment happened. It is republished
 * at the same URL by every build, so it is the one asset under `/_nuxt/` that must keep
 * revalidating; a visitor holding a frozen copy stops being told a new build exists. It
 * is named here so the contract can prove that no rule reaches it.
 */
export const deploymentPointerPath = '/_nuxt/builds/latest.json'

/** A year — the longest freshness any client treats as meaningful. */
export const immutableAssetCacheControl = 'public, max-age=31536000, immutable' as const

/**
 * How one family of generated paths is cached. `unserved` is not a cache policy at all
 * but the honest third answer: Cloudflare reads the delivery configuration files to
 * build its own routing and never hands them to a client.
 */
export type CachePolicy = 'immutable' | 'revalidate' | 'unserved'

export interface GeneratedPathFamily {
  /** What the family is called in this repository's language. */
  name: string
  /**
   * Whether a change to the bytes changes the URL. This one fact decides the policy: an
   * unhashed URL cannot be cached immutably at any duration without stranding a visitor
   * on a copy that will never be replaced. It is recorded separately from `policy`
   * rather than inferred from it precisely so the two can be checked against each other
   * — a family whose policy stops following from its addressing is the failure this
   * whole inventory exists to catch.
   */
  contentAddressed: boolean
  policy: CachePolicy
  /** Why this family carries that policy, stated beside the rule that imposes it. */
  reason: string
  /**
   * The `_headers` patterns that impose the policy, and empty wherever the deliberate
   * answer is revalidation. The host already defaults every unmatched asset to
   * `public, max-age=0, must-revalidate`, so restating that as a rule would buy nothing
   * and leave a directive to maintain in step with Cloudflare's.
   */
  rulePatterns: readonly string[]
  /** Whether this family owns one path, relative to the root of the generated tree. */
  owns: (generatedPath: string) => boolean
}

/**
 * `_headers` pattern semantics as measured in `wrangler dev` and tabulated in the
 * deployment research: a `:name` segment matches exactly one path label, exactly as a
 * host placeholder does. Modelling it here lets the contract say which paths its own
 * rules claim — but it models placeholders only, so a `*` pattern would be mismodelled
 * rather than rejected, which is why no rule here carries one and the contract tests
 * refuse one outright. The served matrix is what proves the model against Cloudflare.
 */
export function headerRuleMatches(pattern: string, path: string): boolean {
  const patternLabels = pattern.split('/')
  const pathLabels = path.split('/')

  return patternLabels.length === pathLabels.length
    && patternLabels.every((label, index) => label.startsWith(':') || label === pathLabels[index])
}

/**
 * The four shapes a family's reach takes, so each family below states which paths are
 * its own in one line and the reading stays about the policy rather than the matching.
 */
const claimedBy = (...patterns: string[]) => (generatedPath: string) =>
  patterns.some(pattern => headerRuleMatches(pattern, `/${generatedPath}`))

const exactly = (...paths: string[]) => (generatedPath: string) => paths.includes(generatedPath)

const under = (...directories: string[]) => (generatedPath: string) =>
  directories.some(directory => generatedPath.startsWith(`${directory}/`))

const named = (fileName: string) => (generatedPath: string) =>
  generatedPath === fileName || generatedPath.endsWith(`/${fileName}`)

const either = (...reaches: ((generatedPath: string) => boolean)[]) => (generatedPath: string) =>
  reaches.some(reach => reach(generatedPath))

/** The three immutable rules, named once so a family's reach and its rule cannot drift. */
const fingerprintedAssetPattern = '/_nuxt/:file'
const buildRecordPattern = '/_nuxt/builds/meta/:file'
const imageVariantPattern = `/${imageVariantDirectory}/:file`

/**
 * Every family of files a build writes, each with the policy someone chose and the
 * reason it was chosen. The deciding question is asked once per family and answered in
 * `contentAddressed`: does this family's URL change when its bytes change? Only where
 * the answer is yes can a response be frozen, because only then does a rebuilt file
 * arrive somewhere a visitor is not already holding.
 *
 * Asking it honestly makes the result lopsided, and the lopsidedness is the finding.
 * Three families are content-addressed — the Fingerprinted assets, the per-build record
 * addressed by the build id that asks for it, and the Responsive image variants, whose
 * names carry a digest of their own encoded bytes. Everything else a build emits
 * carries a URL that survives a change to its bytes, so every other family is recorded
 * here as revalidating and produces no rule at all. Recording those is the point: an
 * absence that was decided reads differently from an absence nobody looked at, and only
 * the first one fails visibly when a platform default or a framework version moves.
 *
 * The image variants are worth reading beside the family they replaced, because the two
 * are the same pictures delivered by URLs that answer this question oppositely.
 *
 * `@nuxt/image` addressed a derivative by the transform — `s_1024x1024`, `w_2`, and the
 * bare `_` for none — applied over the *original* path. The transform is deterministic,
 * so identical bytes in really do give identical bytes out, which is what made `/_ipx/`
 * look safe to freeze. But the bytes in are exactly what a replaced source image
 * changes, and nothing in the URL recorded which bytes they were: the new photograph
 * reused every derivative URL the old one had. Freezing those would have shown the
 * previous picture at every width the page requested, for as long as the directive
 * lasted, with no address left to publish the replacement at — and a bounded lifetime
 * only shortens that window rather than closing it.
 *
 * `/_img/` names a variant by a digest of the variant itself, so the question the whole
 * inventory turns on is answered the other way: a replaced photograph encodes to
 * different bytes, which is a different name, which is a URL no visitor is holding. So
 * these are frozen, and the ones already fetched stay correct for whoever still has the
 * page that names them. `image-delivery.contract.ts` owns the naming that earns it.
 */
export const generatedPathFamilies: readonly GeneratedPathFamily[] = [
  {
    name: 'Fingerprinted asset',
    contentAddressed: true,
    policy: 'immutable',
    reason: 'The filename carries a hash of its own bytes, so a rebuilt payload arrives '
      + 'at a new URL and nothing a visitor already holds ever needs to expire.',
    rulePatterns: [fingerprintedAssetPattern],
    owns: claimedBy(fingerprintedAssetPattern)
  },
  {
    name: 'Build record',
    contentAddressed: true,
    policy: 'immutable',
    reason: 'The client fetches it by the build id it is already running and never '
      + 're-fetches it for that id, so it is content-addressed exactly as a hashed name is.',
    rulePatterns: [buildRecordPattern],
    owns: claimedBy(buildRecordPattern)
  },
  {
    name: 'Deployment pointer',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'Every build republishes it at the same URL so that its contents rather than '
      + 'its address carry the news, and a visitor holding a frozen copy is never told a '
      + 'newer build exists.',
    rulePatterns: [],
    owns: exactly(deploymentPointerPath.slice(1))
  },
  {
    name: 'Responsive image variant',
    contentAddressed: true,
    policy: 'immutable',
    reason: 'The filename carries a digest of the encoded bytes, so a replaced photograph '
      + 'is published at a URL nobody is holding and every variant of the old one is left '
      + 'addressable for whoever still has the page that names it.',
    rulePatterns: [imageVariantPattern],
    owns: claimedBy(imageVariantPattern)
  },
  {
    name: 'Social card',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'The card is named after the page it belongs to rather than after the drawing, '
      + 'so a card redrawn from an edited title, a changed template or a new face arrives '
      + 'at the URL the old one already had.',
    rulePatterns: [],
    owns: under(socialCardDirectory)
  },
  {
    name: 'Committed public resource',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'Copied out of `public/` to the path it was authored at, so its URL is a name '
      + 'the owner chose and keeps across a replacement.',
    rulePatterns: [],
    owns: either(under('images'), exactly('favicon.ico'))
  },
  {
    name: 'Published resume',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'The owner replaces the source document without changing its public identity, '
      + 'which is the whole point of publishing it at a stable path.',
    rulePatterns: [],
    owns: exactly(...publishedResumeDocuments.map(document => document.publicPath.slice(1)))
  },
  {
    name: 'Generated document',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'Republished at its Canonical URL by every build, and it is the file that '
      + 'tells a client which Fingerprinted assets to load, so it must never go stale.',
    rulePatterns: [],
    owns: generatedPath => generatedPath.endsWith('.html')
  },
  {
    name: 'Route payload',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'One per prerendered route, carrying that route\'s content at a stable path, '
      + 'so a content edit changes it without moving it.',
    rulePatterns: [],
    owns: named('_payload.json')
  },
  {
    name: 'Content database payload',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'The content database the client queries, rewritten at a stable path on every '
      + 'content edit.',
    rulePatterns: [],
    owns: under('__nuxt_content')
  },
  {
    name: 'Discovery contract file',
    contentAddressed: false,
    policy: 'revalidate',
    reason: 'The rendered Discovery contract, at the two fixed paths a crawler knows to ask '
      + 'for. Both change with the corpus and neither may move.',
    rulePatterns: [],
    owns: exactly('robots.txt', 'sitemap.xml')
  },
  {
    name: 'Delivery configuration',
    contentAddressed: false,
    policy: 'unserved',
    reason: 'Cloudflare reads these to build its redirect and header routing and never '
      + 'serves them, so they carry no cache policy: the request is a Missing route.',
    rulePatterns: [],
    owns: exactly('_headers', '_redirects')
  }
]

/**
 * The families claiming one generated path. Exactly one should, so a caller reads the
 * single element — and an empty or contested answer is a real finding rather than
 * something to fall back from, which is why this reports it instead of resolving it.
 */
export function owningFamilies(generatedPath: string): readonly GeneratedPathFamily[] {
  return generatedPathFamilies.filter(family => family.owns(generatedPath))
}

/**
 * The URL a generated file is served at. Every family is addressed by its own path but
 * the generated documents: `drop-trailing-slash` normalizes the `.html` spelling with a
 * redirect, so a document is only ever read at its Canonical URL.
 */
export function servedUrlOf(generatedPath: string): string {
  if (!generatedPath.endsWith('.html')) {
    return `/${generatedPath}`
  }

  const withoutExtension = generatedPath.slice(0, -'.html'.length)

  return withoutExtension === 'index' ? '/' : `/${withoutExtension}`
}

/**
 * Whether a response actually forces a client to revalidate. Absence of `immutable` is
 * not the question: stripping `Cache-Control` entirely is a reachable way to get this
 * wrong — it is what `! Cache-Control` would do — and it hands the file to heuristic
 * freshness, which is worse than the directive it replaced. So a revalidating response
 * has to carry a directive that forces the check rather than merely lack the one that
 * forbids it.
 */
export function isRevalidating(cacheControl: string | undefined): boolean {
  return cacheControl !== undefined
    && !cacheControl.includes('immutable')
    && /(^|[\s,])(max-age=0|no-cache|no-store)([\s,]|$)/.test(cacheControl)
}

/**
 * Every entry a build writes at the top of the generated tree.
 *
 * The families are transcribed, because naming them is the point: a build that starts
 * emitting a new one has to be met by a decision recorded above rather than by whatever
 * the platform would have defaulted to. Everything that follows from an inventory the
 * repository already keeps is derived instead, so adding a route or a Published resume
 * moves this list on its own and only a genuinely new family moves it by hand.
 *
 * `sitemap.xml` is the one conditional entry — a preview advertises nothing — so the
 * caller states which kind of build it is holding rather than this restating the
 * Discovery mode, which is `discovery.contract.ts`'s to resolve.
 *
 * `_ipx` is gone rather than absent: `@nuxt/image` was removed with the delivery this
 * repository now builds itself, and `_img` is where the pictures a page downloads live.
 */
export function generatedTopLevelEntries(writesSitemap: boolean): readonly string[] {
  const namespaceOf = (route: string) => route.slice(1).split('/')[0]!

  const routeEntries = canonicalRoutes.flatMap(route => route === '/'
    ? ['index.html', '_payload.json']
    : [namespaceOf(route), `${namespaceOf(route)}.html`])

  return [...new Set([
    '__nuxt_content',
    '_headers',
    imageVariantDirectory,
    '_nuxt',
    socialCardDirectory,
    '_redirects',
    'favicon.ico',
    'images',
    'robots.txt',
    ...writesSitemap ? ['sitemap.xml'] : [],
    ...routeEntries,
    ...deindexedArtifacts.filter(path => path.endsWith('.html')).map(path => path.slice(1)),
    ...publishedResumeDocuments.map(document => document.publicPath.slice(1))
  ])].toSorted()
}

/**
 * Every Fingerprinted asset a build emits, addressed by patterns that cannot reach the
 * Deployment pointer, and derived from the families above so the rules and the reasons
 * are one statement rather than two that could drift.
 *
 * The exclusion has to work this way round. Overlapping `_headers` rules *merge* their
 * values rather than the more specific one winning, so a `/_nuxt/*` rule could never be
 * overridden back off the pointer, and unsetting `Cache-Control` there would leave it
 * with no directive at all. A path placeholder matches exactly one label, exactly as a
 * host placeholder does, so `/_nuxt/:file` reaches the flat fingerprinted JavaScript,
 * CSS, and WebAssembly and never descends into `builds/` — which is what makes the
 * pointer excludable rather than merely regrettable. The deployment research tabulates
 * the measurements behind all of that.
 *
 * `builds/meta/<uuid>.json` is claimed deliberately rather than left out by accident:
 * the client fetches it by the build id it is already running and never re-fetches it
 * for that id, so it is content-addressed in exactly the way a hashed filename is.
 * Scoping its rule to `meta/` keeps it one directory below the pointer, so no rule can
 * confuse the two even though they share a parent.
 */
export const immutableAssetPatterns: readonly string[] = generatedPathFamilies
  .filter(family => family.policy === 'immutable')
  .flatMap(family => family.rulePatterns)

function alias(from: string, to: string): LegacyAlias {
  return { from, to, status: legacyAliasStatus }
}

/** A dated post path yields its undated Canonical URL, and both slash forms redirect. */
function datedPostAliases(datedPath: string): LegacyAlias[] {
  const canonicalPath = `/posts/${datedPath.split('/').at(-1)!.toLowerCase()}`
  const lowercasePath = datedPath.toLowerCase()
  const spellings = lowercasePath === datedPath ? [datedPath] : [datedPath, lowercasePath]

  return spellings.flatMap(spelling => [
    alias(spelling, canonicalPath),
    alias(`${spelling}/`, canonicalPath)
  ])
}

export const legacyAliases: readonly LegacyAlias[] = [
  alias('/documents/YashDave.pdf', '/resume.pdf'),
  alias('/documents/YashDave.txt', '/resume.md'),
  // Never published, but the address a visitor guesses. It names the authoritative PDF.
  alias('/resume', '/resume.pdf'),
  ...[...generalPagePaths, ...projectDetailPaths].map(path => alias(`${path}/`, path)),
  ...datedPostPaths.flatMap(datedPostAliases)
]

/**
 * Representative probes that must stay Missing routes. Speculative resume filenames,
 * casing variants, added document slashes, undated mixed-case post spellings, and the
 * retired Gatsby dummy artifacts are deliberately absent from the alias inventory.
 */
export const declaredMissingRoutes = [
  '/resume.txt',
  '/resume.pdf/',
  '/resume.md/',
  '/Resume.pdf',
  '/documents/yashdave.pdf',
  '/documents/yashdave.txt',
  '/documents/YashDave.pdf/',
  '/documents/YashDave.txt/',
  '/Documents/YashDave.pdf',
  '/documents/resume.pdf',
  '/About',
  '/PROJECTS',
  '/projects/Intelligent-Donor',
  '/posts/setting-up-DEV-on-manjaro-linux-for-hacktoberfest',
  '/posts/commiticons-Identify-commits-with-avatars-via-actions',
  '/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.html',
  '/dev-404-page',
  '/dummy-page',
  '/dummy-page/'
]

export function renderRedirectsFile(): string {
  const rules = legacyAliases.map(({ from, to, status }) => `${from} ${to} ${status}`)

  return `# Generated from routes.contract.ts. Every rule is static and permanent.\n${rules.join('\n')}\n`
}

export function renderHeadersFile(): string {
  const resumeRules = publishedResumeDocuments.map(({ publicPath, indexable }) => [
    publicPath,
    `  Link: <${canonicalOrigin}${publicPath}>; rel="canonical"`,
    ...indexable ? [] : ['  X-Robots-Tag: noindex']
  ].join('\n'))

  const artifactRules = deindexedArtifacts.map(path => `${path}\n  X-Robots-Tag: noindex, follow`)
  const assetRules = immutableAssetPatterns.map(pattern => `${pattern}\n  Cache-Control: ${immutableAssetCacheControl}`)
  // Two rules with the same pattern do not merge: the later one replaces the earlier. So
  // each host gets one rule, and a preview host's carries its crawler directive too.
  const securityRules = securityHeaderHostPatterns.map(pattern => [
    pattern,
    ...previewHostPatterns.includes(pattern) ? ['  X-Robots-Tag: noindex, nofollow'] : [],
    ...securityHeaders.map(([name, value]) => `  ${name}: ${value}`)
  ].join('\n'))

  return `# Generated from routes.contract.ts.\n${[...resumeRules, ...artifactRules, ...assetRules, ...securityRules].join('\n\n')}\n`
}

/**
 * Writes the delivery contract into generated output. The resume sources are copied
 * rather than derived, so each document reaches its public identity byte for byte.
 */
export async function writePublicDeliveryContract(publicDirectory: string, rootDirectory: string): Promise<void> {
  await writeFile(join(publicDirectory, '_redirects'), renderRedirectsFile(), 'utf8')
  await writeFile(join(publicDirectory, '_headers'), renderHeadersFile(), 'utf8')

  await Promise.all(publishedResumeDocuments.map(document => copyFile(
    join(rootDirectory, document.source),
    join(publicDirectory, document.publicPath.slice(1))
  )))
}

export interface PublishedResumeRecord extends PublishedResumeDocument {
  /** Checksum of the owner-supplied source, so a replaced document is visible. */
  sha256: string
}

export interface ManifestInventories {
  legacyAliases: readonly LegacyAlias[]
  publishedResumes: readonly PublishedResumeRecord[]
  declaredMissingRoutes: readonly string[]
  deindexedArtifacts: readonly string[]
}

/**
 * The parts of the Migration manifest that mirror this contract. Stating them here
 * keeps the manifest derived rather than transcribed: the manifest generator writes
 * exactly this, and the manifest drift test independently asserts the same values.
 */
export async function deriveManifestInventories(): Promise<ManifestInventories> {
  const publishedResumes = await Promise.all(publishedResumeDocuments.map(async document => ({
    ...document,
    sha256: createHash('sha256')
      .update(await readFile(new URL(document.source, new URL('../', import.meta.url))))
      .digest('hex')
  })))

  return {
    legacyAliases: legacyAliases.map(({ from, to, status }) => ({ from, to, status })),
    publishedResumes,
    declaredMissingRoutes,
    deindexedArtifacts
  }
}
