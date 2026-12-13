import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  discoveryModes,
  globalRobotsDirective,
  indexableResources,
  missingRouteRobotsTag,
  renderRobotsFile,
  renderSitemapFile,
  resolveDiscoveryMode,
  sitemapUrl,
  withMissingRouteProtection
} from '../../contracts/discovery.contract'
import {
  canonicalOrigin,
  canonicalRoutes,
  declaredMissingRoutes,
  deindexedArtifacts,
  legacyAliases,
  publishedResumeDocuments
} from '../../contracts/routes.contract'

const repositoryRoot = new URL('../../', import.meta.url)

function sitemapLocations(): string[] {
  return [...renderSitemapFile().matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, location]) => location!)
}

describe('Discovery contract', () => {
  it('takes the Canonical URL inventory from the Migration manifest rather than a second list', async () => {
    const manifest = JSON.parse(await readFile(new URL('migration/manifest.json', repositoryRoot), 'utf8'))

    expect(canonicalRoutes).toEqual(manifest.canonicalRoutes)
    expect(canonicalRoutes).toHaveLength(22)
  })

  it('advertises exactly the twenty-three Indexable resources', () => {
    expect(indexableResources).toEqual([...canonicalRoutes, '/resume.pdf'])
    expect(indexableResources).toHaveLength(23)
  })

  it('renders one sitemap of twenty-three absolute apex HTTPS locations with the slashless policy', () => {
    const locations = sitemapLocations()

    expect(locations).toHaveLength(23)
    expect(new Set(locations).size).toBe(23)
    expect(locations[0]).toBe('https://amorpheuz.dev/')

    for (const location of locations) {
      expect(location, location).toBe(`${canonicalOrigin}${location.slice(canonicalOrigin.length)}`)
      expect(location.startsWith('https://amorpheuz.dev/'), location).toBe(true)
      expect(location === `${canonicalOrigin}/` || !location.endsWith('/'), location).toBe(true)
    }

    expect(renderSitemapFile()).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(renderSitemapFile()).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')
  })

  // A sitemap that promotes a noncanonical resource undoes the alias and noindex work.
  it('excludes the raw Markdown resume, aliases, drafts, missing routes, and framework artifacts', () => {
    const locations = new Set(sitemapLocations())
    const excluded = [
      '/resume.md',
      ...legacyAliases.map(alias => alias.from),
      ...declaredMissingRoutes,
      ...deindexedArtifacts
    ]

    for (const path of excluded) {
      expect(locations.has(`${canonicalOrigin}${path}`), path).toBe(false)
    }

    expect(renderSitemapFile()).not.toContain('draft')
    expect(renderSitemapFile()).not.toContain('workers.dev')
    expect(renderSitemapFile()).not.toContain('lastmod')
  })

  it('permits crawling and advertises the absolute sitemap in production', () => {
    const robots = renderRobotsFile('production')

    expect(robots).toContain('User-agent: *\nAllow: /\n')
    expect(robots).toContain(`Sitemap: ${sitemapUrl}\n`)
    expect(sitemapUrl).toBe('https://amorpheuz.dev/sitemap.xml')
    expect(robots).not.toContain('Disallow')
  })

  it('blocks crawling and submits no production sitemap outside production', () => {
    const robots = renderRobotsFile('preview')

    expect(robots).toContain('User-agent: *\nDisallow: /\n')
    expect(robots).not.toContain('Allow: /')
    expect(robots).not.toContain('Sitemap:')
  })

  it('emits an indexable global directive only in production', () => {
    expect(globalRobotsDirective('production'))
      .toBe('index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1')
    expect(globalRobotsDirective('preview')).toBe('noindex, nofollow')
    expect(discoveryModes).toEqual(['production', 'preview'])
  })

  // The mode is declared, never inferred. `PORTFOLIO_DISCOVERY` is the only input, so no
  // branch name, however it is spelled, can move an artifact between the two policies;
  // an environment that declares nothing builds a preview, because an artifact that
  // invites crawling is produced only on purpose.
  it('resolves the build mode from the declaration alone', () => {
    expect(resolveDiscoveryMode({})).toBe('preview')
    expect(resolveDiscoveryMode({ PORTFOLIO_DISCOVERY: 'preview' })).toBe('preview')
    expect(resolveDiscoveryMode({ PORTFOLIO_DISCOVERY: 'production' })).toBe('production')
    expect(() => resolveDiscoveryMode({ PORTFOLIO_DISCOVERY: 'staging' })).toThrow(/staging/)
  })

  // The branch name is what this resolution used to infer intent from, and the whole
  // point of removing it is that renaming a branch can no longer change what the
  // deployment tells crawlers. Pinning that here keeps the inference from creeping back.
  it('ignores the hosted branch name entirely', () => {
    expect(resolveDiscoveryMode({ WORKERS_CI_BRANCH: 'main' })).toBe('preview')
    expect(resolveDiscoveryMode({ WORKERS_CI_BRANCH: 'topic' })).toBe('preview')
    expect(resolveDiscoveryMode({ PORTFOLIO_DISCOVERY: 'production', WORKERS_CI_BRANCH: 'topic' })).toBe('production')
    expect(resolveDiscoveryMode({ PORTFOLIO_DISCOVERY: 'preview', WORKERS_CI_BRANCH: 'main' })).toBe('preview')
  })

  // The Missing route cannot read the site record at render time, so it states the site
  // name itself — once, for both the title and the header the page renders it as.
  // Deriving the expectation here is what keeps the restatement reconciled with the
  // record; it reads the source because there is nowhere else the two meet, so renaming
  // the constant is a deliberate edit here rather than a silent divergence.
  it('keeps the site identity the Missing route hardcodes reconciled with the record', async () => {
    const errorPage = await readFile(new URL('app/error.vue', repositoryRoot), 'utf8')
    const site = parse(await readFile(new URL('content/data/site.yml', repositoryRoot), 'utf8'))

    expect(errorPage).toContain(`const siteName = '${site.name}'`)
    expect(errorPage).toContain('title: `Page not found - ${siteName}`')
    expect(errorPage).not.toContain('rel: \'canonical\'')
  })

  // The page is prerendered from `error.vue`, which already states the directive, so
  // protecting it must not add a second; an empty shell still gains the one it lacks.
  it('gives the Missing route document exactly one crawler directive', () => {
    const count = (html: string) => html.split(missingRouteRobotsTag).length - 1
    const rendered = `<html><head><title>Page not found</title>${missingRouteRobotsTag}</head></html>`
    const shell = '<html><head><title></title></head></html>'

    expect(withMissingRouteProtection(rendered)).toBe(rendered)
    expect(count(withMissingRouteProtection(shell))).toBe(1)
  })

  it('publishes both resume documents but advertises only the indexable one', () => {
    const locations = new Set(sitemapLocations())

    for (const document of publishedResumeDocuments) {
      expect(locations.has(`${canonicalOrigin}${document.publicPath}`), document.publicPath)
        .toBe(document.indexable)
    }
  })
})
