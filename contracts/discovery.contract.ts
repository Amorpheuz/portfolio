import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
// Node resolves no extensions, and a runnable script imports this contract in turn.
import { canonicalOrigin, canonicalRoutes, publishedResumeDocuments } from './routes.contract.ts'

/**
 * The discovery contract: which resources the production deployment advertises to
 * crawlers, and how a build that is not production withholds itself from the index.
 * It builds on the public delivery contract rather than restating any inventory, and
 * like that contract it is rendered into generated output instead of runtime code.
 */

export const discoveryModes = ['production', 'preview'] as const

export type DiscoveryMode = typeof discoveryModes[number]

/** Only Canonical URLs and the indexable Published resume are advertised. */
export const indexableResources: readonly string[] = [
  ...canonicalRoutes,
  ...publishedResumeDocuments.filter(document => document.indexable).map(document => document.publicPath)
]

export const sitemapUrl = `${canonicalOrigin}/sitemap.xml`

/**
 * The mode is declared, never inferred. `PORTFOLIO_DISCOVERY` is the single input, and
 * every environment that means production says so: the production Workers Builds trigger,
 * the pre-merge gate in `.github/workflows/ci.yml`, and the local invocation the
 * deployment runbook records. An environment that declares nothing builds a preview, so
 * an artifact that invites crawling is only ever produced on purpose.
 *
 * This supersedes reading `WORKERS_CI_BRANCH`, which resolved `production` for the branch
 * named `main` and `preview` for every other. That inference read intent out of a name
 * nothing tied to this contract: renaming the production branch, or Cloudflare renaming
 * the variable, silently changed what the deployment told crawlers. Workers Builds scopes
 * build variables to a trigger and the production trigger runs on the production branch
 * alone, so the platform can state the mode outright and the guess is not worth keeping.
 * The deployment runbook records that finding and the settings that follow from it.
 *
 * Both ways of getting the declaration wrong now fail visibly rather than quietly. A
 * production build that declares nothing generates a preview artifact, and
 * `scripts/guard-production-deployment.ts` refuses to publish it — the release halts with
 * the live site untouched. A preview build that declares `production` is withheld from the
 * index anyway, because `previewHostPatterns` withholds every `workers.dev` response by
 * host whatever mode its build resolved.
 */
export function resolveDiscoveryMode(processEnvironment: Record<string, string | undefined>): DiscoveryMode {
  const declaration = processEnvironment.PORTFOLIO_DISCOVERY

  if (declaration === undefined) {
    return 'preview'
  }

  if (!discoveryModes.includes(declaration as DiscoveryMode)) {
    throw new Error(`Unknown PORTFOLIO_DISCOVERY value: ${declaration}`)
  }

  return declaration as DiscoveryMode
}

/**
 * The document-level directive every generated HTML route carries. Both values are the
 * documented Nuxt Robots defaults recorded in
 * `docs/research/nuxt-seo-foundation.md`, kept rather than reinvented so that adopting
 * the module later is a substitution instead of a policy change. Production states its
 * policy positively so the generated production artifact proves the wiring end to end.
 */
export function globalRobotsDirective(mode: DiscoveryMode): string {
  return mode === 'production'
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'noindex, nofollow'
}

/**
 * One sitemap of absolute apex locations. `lastmod`, `changefreq`, and `priority` are
 * deliberately absent: a build timestamp is not a content change, and the remaining
 * hints are ignored for a corpus this size.
 */
export function renderSitemapFile(): string {
  const entries = indexableResources
    .map(resource => `  <url>\n    <loc>${canonicalOrigin}${resource}</loc>\n  </url>`)
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    ''
  ].join('\n')
}

/**
 * Production permits crawling and advertises the sitemap; Legacy aliases stay
 * crawlable so that search engines can observe their permanent redirects. A preview
 * build blocks every crawler and advertises nothing.
 */
export function renderRobotsFile(mode: DiscoveryMode): string {
  const policy = mode === 'production'
    ? `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`
    : 'User-agent: *\nDisallow: /\n'

  return `# Generated from discovery.contract.ts for the ${mode} build.\n${policy}`
}

/**
 * Cloudflare serves the generated not-found shell for a genuine miss, but a `_headers`
 * rule matches the *request* path, and a miss matches no path. The shell therefore
 * carries its own crawler directive in the initial HTML, which is the only protection
 * that reaches a URL matching nothing. It is deliberately the single metadata element
 * the error shell gains: no canonical or social metadata may compete with a real
 * resource. The production response header remains a hosted rule, recorded in the
 * deployment runbook.
 *
 * The page is prerendered from `error.vue`, which states the same directive itself, so
 * a document that already carries it is left as it is rather than given a second one.
 * The tag is still added to one that lacks it, should the page ever be an empty shell
 * again.
 */
export const missingRouteRobotsTag = '<meta name="robots" content="noindex, follow">'

export function withMissingRouteProtection(shell: string): string {
  if (!shell.includes('</head>')) {
    throw new Error('The generated not-found shell has no head to protect')
  }

  if (shell.includes(missingRouteRobotsTag)) {
    return shell
  }

  return shell.replace('</head>', `${missingRouteRobotsTag}</head>`)
}

/**
 * A preview advertises nothing at all: it neither links the sitemap from its robots
 * policy nor carries the file, so there is no artifact on a preview host that promotes
 * the apex origin's Indexable resources. The preview branch removes rather than skips,
 * so rebuilding a working tree in the other mode cannot leave the previous build's
 * sitemap behind.
 */
export async function writeDiscoveryContract(publicDirectory: string, mode: DiscoveryMode): Promise<void> {
  const notFoundShell = join(publicDirectory, '404.html')
  const sitemap = join(publicDirectory, 'sitemap.xml')

  await (mode === 'production'
    ? writeFile(sitemap, renderSitemapFile(), 'utf8')
    : rm(sitemap, { force: true }))

  await writeFile(join(publicDirectory, 'robots.txt'), renderRobotsFile(mode), 'utf8')
  await writeFile(notFoundShell, withMissingRouteProtection(await readFile(notFoundShell, 'utf8')), 'utf8')
}
