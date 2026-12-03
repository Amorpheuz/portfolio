import { readFile, readdir } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import {
  globalRobotsDirective,
  missingRouteRobotsTag,
  renderRobotsFile,
  renderSitemapFile,
  resolveDiscoveryMode
} from '../../contracts/discovery.contract'
import {
  canonicalOrigin,
  canonicalRoutes,
  declaredMissingRoutes,
  deploymentPointerPath,
  generatedPathFamilies,
  immutableAssetCacheControl,
  isRevalidating,
  legacyAliasStatus,
  legacyAliases,
  deindexedArtifacts,
  publishedResumeDocuments,
  servedUrlOf
} from '../../contracts/routes.contract'
import { generatedFiles, spreadAcross } from '../support/generated-tree'
import {
  canonicalLinks,
  creatorHandle,
  documentTitle,
  expectedSchemaTypeOf,
  expectedTitleOf,
  globalFallbackDescription,
  isArticleRoute,
  metaContent,
  siteName,
  stablePersonIdentity,
  structuredDataGraph
} from '../support/page-metadata'

const repositoryRoot = new URL('../../', import.meta.url)

// Served artifacts belong to whichever build produced them, so mode-dependent
// expectations come from the same resolver the build used, and a check that holds in
// only one Discovery mode names that mode and skips in the other.
const discoveryMode = resolveDiscoveryMode(process.env)

for (const document of publishedResumeDocuments) {
  test(`Published resume ${document.publicPath} serves the owner source with its public contract`, async ({ request }) => {
    const response = await request.get(document.publicPath)
    const headers = response.headers()
    const source = await readFile(new URL(document.source, repositoryRoot))

    expect(response.status()).toBe(200)
    expect(headers['content-type']).toContain(document.mediaType)
    expect(headers.link).toBe(`<${canonicalOrigin}${document.publicPath}>; rel="canonical"`)
    expect(Buffer.from(await response.body()).equals(source)).toBe(true)

    // Normal revalidation rather than an immutable document nobody can refresh.
    expect(headers.etag).toBeTruthy()
    expect(isRevalidating(headers['cache-control'])).toBe(true)
  })
}

test('only the raw Markdown resume is held out of the index', async ({ request }) => {
  const pdf = await request.get('/resume.pdf')
  const markdown = await request.get('/resume.md')

  expect(pdf.headers()['x-robots-tag']).toBeUndefined()
  expect(markdown.headers()['x-robots-tag']).toBe('noindex')
})

// Whether the owner's two sources are independently authored is a provenance question
// this seam cannot answer; all it can prove is that publication converts neither one.
test('each document reaches its public identity in its own authored format', async ({ request }) => {
  const pdf = Buffer.from(await (await request.get('/resume.pdf')).body())
  const markdown = Buffer.from(await (await request.get('/resume.md')).body())

  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-')
  expect(markdown.toString('utf8')).toContain('# Yash Parthiv Dave')
  expect(markdown.subarray(0, 5).toString('ascii')).not.toBe('%PDF-')
})

for (const alias of legacyAliases) {
  test(`Legacy alias ${alias.from} reaches ${alias.to} in one permanent hop`, async ({ request }) => {
    const response = await request.get(alias.from, { maxRedirects: 0 })

    expect(response.status()).toBe(alias.status)
    expect(response.headers().location).toBe(alias.to)

    const destination = await request.get(alias.to, { maxRedirects: 0 })
    expect(destination.status(), alias.to).toBe(200)
  })
}

test('Legacy aliases preserve the query string', async ({ request }) => {
  const probes = [
    ['/documents/YashDave.pdf?utm_source=cv&page=2', '/resume.pdf?utm_source=cv&page=2'],
    ['/documents/YashDave.txt?ref=email', '/resume.md?ref=email'],
    ['/about/?utm_source=newsletter', '/about?utm_source=newsletter'],
    ['/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions/?ref=dev', '/posts/commiticons-identify-commits-with-avatars-via-actions?ref=dev']
  ] as const

  for (const [from, to] of probes) {
    const response = await request.get(from, { maxRedirects: 0 })
    expect(response.status(), from).toBe(308)
    expect(response.headers().location, from).toBe(to)
  }
})

test('every Legacy alias stays crawlable', async ({ request }) => {
  for (const alias of legacyAliases) {
    const response = await request.get(alias.from, { maxRedirects: 0 })
    expect(response.headers()['x-robots-tag'], alias.from).toBeUndefined()
  }
})

for (const route of declaredMissingRoutes) {
  test(`declared-missing route ${route} is a genuine 404`, async ({ request }) => {
    const response = await request.get(route, { maxRedirects: 0 })

    expect(response.status()).toBe(404)

    // Not an unintended asset and not a successful SPA fallback, but the Missing
    // route document itself, carrying the protection only it needs.
    expect(response.headers()['content-type']).toContain('text/html')
    expect(await response.text()).toContain(missingRouteRobotsTag)
  })
}

test('the Missing route response is a real 404 carrying the fixed hydrated experience', async ({ page, request }) => {
  const response = await request.get('/no-such-resource')
  expect(response.status()).toBe(404)
  expect(response.headers()['content-type']).toContain('text/html')

  const navigation = await page.goto('/no-such-resource')
  expect(navigation?.status()).toBe(404)

  await expect(page).toHaveTitle('Page not found - Yash Dave')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page.locator('meta[property^="og:"]')).toHaveCount(0)
  await expect(page.locator('meta[name^="twitter:"]')).toHaveCount(0)

  await page.getByRole('link', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Yash Dave' })).toBeVisible()
})

// Cloudflare must serve the generated 404 document for misses, which also leaves the
// generated shells addressable. Their status cannot be corrected without a Worker.
test('generated shell artifacts cannot be indexed', async ({ request }) => {
  for (const artifact of deindexedArtifacts) {
    const response = await request.get(artifact, { maxRedirects: 0 })

    // Whichever artifact a crawler reaches first, following it must still end on a
    // deindexed document rather than an indexable one.
    if (response.status() === 200) {
      expect(response.headers()['x-robots-tag'], artifact).toBe('noindex, follow')
      continue
    }

    expect([307, 308], artifact).toContain(response.status())
    const destination = response.headers().location!
    expect(deindexedArtifacts, artifact).toContain(destination)

    const followed = await request.get(destination, { maxRedirects: 0 })
    expect(followed.status(), destination).toBe(200)
    expect(followed.headers()['x-robots-tag'], destination).toBe('noindex, follow')
  }
})

test('canonical HTML routes keep their slashless identity and no delivery headers', async ({ request }) => {
  for (const route of canonicalRoutes) {
    const response = await request.get(route, { maxRedirects: 0 })
    const headers = response.headers()

    expect(response.status(), route).toBe(200)
    expect(headers['content-type'], route).toContain('text/html')
    expect(headers['x-robots-tag'], route).toBeUndefined()
    expect(headers.link, route).toBeUndefined()

    // A document is republished by the next build, so it revalidates rather than
    // being cached as immutable behind its own URL.
    expect(headers.etag, route).toBeTruthy()
    expect(isRevalidating(headers['cache-control']), route).toBe(true)
  }
})

/**
 * The caching half of the served matrix. Every other cache assertion here proves the
 * revalidating side — HTML documents and both stable resume paths — so this is where
 * the immutable side is proved. It has to be proved on the response: the rules are
 * placeholder patterns whose reach cannot be read off the file, so only what Cloudflare
 * served says which paths they actually claimed.
 */
test('every fingerprinted asset is served immutably', async ({ request }) => {
  const buildAssets = new URL('.output/public/_nuxt/', repositoryRoot)
  const emitted = await readdir(buildAssets, { withFileTypes: true })
  const fingerprinted = emitted.filter(entry => entry.isFile()).map(entry => entry.name)
  const [buildManifest] = await readdir(new URL('builds/meta/', buildAssets))

  // `/_nuxt/:file` matches one label, so a payload the build starts emitting into a
  // new subdirectory would silently fall outside every rule while still being loaded
  // by a document. `builds/` is the one nesting the contract accounts for.
  const directories = emitted.filter(entry => entry.isDirectory()).map(entry => entry.name)
  expect(directories).toEqual(['builds'])

  // One asset of each kind the build emits, rather than one JavaScript chunk standing
  // in for all of them.
  const byExtension = new Map(fingerprinted.map(name => [name.split('.').at(-1)!, name]))
  const probes = [
    ...[...byExtension.values()].map(name => `/_nuxt/${name}`),
    `/_nuxt/builds/meta/${buildManifest!}`
  ]

  expect(byExtension.size).toBeGreaterThan(1)

  for (const path of probes) {
    const response = await request.get(path)

    expect(response.status(), path).toBe(200)
    expect(response.headers()['cache-control'], path).toBe(immutableAssetCacheControl)
  }
})

/**
 * The other half, and the one that matters more: freezing this file stops telling a
 * returning visitor that a deployment happened.
 *
 * Absence of `immutable` is not enough to assert. Stripping `Cache-Control` entirely is
 * a reachable way to get this wrong — it is what `! Cache-Control` would do — and it
 * hands the file to heuristic freshness, which is worse than the directive it replaced.
 * So the response must carry a directive that actively forces revalidation, not merely
 * lack the one that forbids it.
 */
test(`the deployment pointer ${deploymentPointerPath} keeps revalidating`, async ({ request }) => {
  const response = await request.get(deploymentPointerPath)
  const headers = response.headers()
  const cacheControl = headers['cache-control']

  expect(response.status()).toBe(200)
  expect(isRevalidating(cacheControl), 'no directive at all would leave this to heuristic freshness').toBe(true)
  expect(headers.etag).toBeTruthy()

  // Nuxt reads this as JSON to compare build ids, so an HTML shell served here would
  // break the outdated-build check as surely as a frozen copy would.
  expect(headers['content-type']).toContain('json')
})

/**
 * The complete cache matrix: every family of files a build writes, proved on the
 * response rather than read off `_headers`. A family's policy is only real once
 * Cloudflare has applied it, and the two ways it can quietly stop being real — a
 * platform default moving, a framework version emitting a family into a path no rule
 * reaches — are both invisible to anything that reads the contract back to itself.
 *
 * The families whose answer is revalidation are asserted exactly as firmly as the two
 * that are frozen. That is the point of having audited them: an absence that was
 * decided has to fail when it changes, or it is indistinguishable from one nobody
 * looked at.
 *
 * It generalizes rather than replaces the cases above it. The resume documents, the
 * canonical HTML routes, the fingerprinted assets by extension, and the deployment
 * pointer each keep their own test, because each also proves something no cache policy
 * covers — a media type, a `Link` header, the `/_nuxt/` directory shape, the pointer's
 * JSON body — and each reads as one resource's complete public contract.
 *
 * `spreadAcross` probes a deterministic spread of each family rather than all of it,
 * which is enough because a policy is applied by pattern: what varies between two
 * members of one family is content, not matching. Whether every emitted file belongs to
 * the family claimed here is settled against the artifact instead, where it costs no
 * requests at all.
 */
for (const family of generatedPathFamilies) {
  test(`${family.name} is served on the ${family.policy} policy it was given`, async ({ request }) => {
    const emitted = await generatedFiles()
    const owned = emitted.filter(path => family.owns(path))

    expect(owned.length, family.name).toBeGreaterThan(0)

    for (const path of spreadAcross(owned)) {
      const url = servedUrlOf(path)
      const response = await request.get(url, { maxRedirects: 0 })
      const headers = response.headers()

      // Cloudflare reads the delivery configuration to build its own routing and never
      // hands it to a client, so the only assertion it can carry is that absence.
      if (family.policy === 'unserved') {
        expect(response.status(), url).toBe(404)
        continue
      }

      expect(response.status(), url).toBe(200)

      if (family.policy === 'immutable') {
        expect(headers['cache-control'], url).toBe(immutableAssetCacheControl)
        continue
      }

      expect(isRevalidating(headers['cache-control']), `${url} carries ${headers['cache-control']}`).toBe(true)
      expect(headers.etag, url).toBeTruthy()
    }
  })
}

/**
 * `drop-trailing-slash` normalizes the slashed and `.html` spellings of an HTML route
 * on its own, with a temporary `307` rather than the permanent `308` a declared Legacy
 * alias carries. Both statuses reach the same Canonical URL, so the matrix states which
 * spellings are contracted promises and which are incidental technical normalization
 * that no rule of ours produces.
 */
test('incidental technical normalization stays distinct from the declared Legacy aliases', async ({ request }) => {
  const declaredAliasPaths = legacyAliases.map(alias => alias.from)
  const incidentalSpellings = [
    ['/index.html', '/'],
    ['/about.html', '/about'],
    ['/posts.html', '/posts'],
    ['/projects/furmiliar.html', '/projects/furmiliar'],
    ['/posts/i-have-a-portfolio-now/', '/posts/i-have-a-portfolio-now'],
    ['/posts/i-have-a-portfolio-now/?utm_source=cv', '/posts/i-have-a-portfolio-now?utm_source=cv']
  ] as const

  for (const [spelling, destination] of incidentalSpellings) {
    expect(declaredAliasPaths, spelling).not.toContain(spelling)

    const response = await request.get(spelling, { maxRedirects: 0 })

    expect(response.status(), spelling).toBe(307)
    expect(response.headers().location, spelling).toBe(destination)
  }

  // The slashed form of a page or project is a declared alias instead, so the
  // permanent status a saved link deserves is never left to normalization.
  for (const path of ['/about/', '/projects/furmiliar/']) {
    expect(declaredAliasPaths, path).toContain(path)
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(legacyAliasStatus)
  }
})

/**
 * The initial HTML of every Canonical URL, read the way a crawler reads it. A document
 * is only ever reached through its URL, so what it tells a crawler is proved here
 * rather than against the generated file: serving the wrong document at a URL, or
 * altering one in delivery, is invisible to a check that opens the file directly.
 */
for (const route of canonicalRoutes) {
  test(`Canonical URL ${route} states its complete crawler contract in the served HTML`, async ({ request }) => {
    const response = await request.get(route, { maxRedirects: 0 })
    const html = await response.text()
    const canonicalUrl = `${canonicalOrigin}${route}`
    const title = expectedTitleOf(route)
    const [description] = metaContent(html, 'name', 'description')
    const socialImages = metaContent(html, 'property', 'og:image')

    expect(response.status()).toBe(200)
    expect(documentTitle(html)).toBe(title)

    // One absolute slashless identity, stated identically to both surfaces.
    expect(canonicalLinks(html)).toEqual([canonicalUrl])
    expect(metaContent(html, 'property', 'og:url')).toEqual([canonicalUrl])

    // The fallback exists so a new route cannot ship undescribed; reaching a visitor
    // is a different matter, and no canonical route may present it.
    expect(description).toBeTruthy()
    expect(description).not.toBe(globalFallbackDescription)
    expect(metaContent(html, 'property', 'og:description')).toEqual([description])
    expect(metaContent(html, 'name', 'twitter:description')).toEqual([description])

    expect(metaContent(html, 'property', 'og:title')).toEqual([title])
    expect(metaContent(html, 'name', 'twitter:title')).toEqual([title])
    expect(metaContent(html, 'property', 'og:site_name')).toEqual([siteName])
    expect(metaContent(html, 'property', 'og:type')).toEqual([isArticleRoute(route) ? 'article' : 'website'])
    expect(metaContent(html, 'name', 'twitter:card')).toEqual(['summary_large_image'])
    expect(metaContent(html, 'name', 'twitter:creator')).toEqual([creatorHandle])

    // A social platform fetches the card from its own network, so a relative image
    // would resolve against nothing, and a card with no alternative text is one no
    // screen reader can announce.
    expect(socialImages).toHaveLength(1)
    expect(socialImages[0]?.startsWith(`${canonicalOrigin}/`), socialImages[0]).toBe(true)
    expect(metaContent(html, 'property', 'og:image:alt')).toHaveLength(1)
    expect(metaContent(html, 'name', 'twitter:image')).toEqual(socialImages)
    expect(metaContent(html, 'name', 'twitter:image:alt')).toEqual(metaContent(html, 'property', 'og:image:alt'))

    // Article semantics belong to posts alone, in both the social surface and the graph.
    if (isArticleRoute(route)) {
      expect(metaContent(html, 'property', 'article:published_time')).toHaveLength(1)
      expect(metaContent(html, 'property', 'article:author')).toEqual([siteName])
    } else {
      expect(metaContent(html, 'property', 'article:published_time')).toEqual([])
    }

    expect(metaContent(html, 'name', 'robots')).toEqual([globalRobotsDirective(discoveryMode)])

    const { '@context': context, '@graph': graph } = structuredDataGraph(html)
    const [person, page] = graph

    expect(context).toBe('https://schema.org')
    expect(graph).toHaveLength(2)
    expect(person).toEqual(stablePersonIdentity)
    expect(page!['@type']).toBe(expectedSchemaTypeOf(route))
    expect(page!.url).toBe(canonicalUrl)

    // A real resource must never arrive carrying the Missing route shell's directive.
    expect(html).not.toContain(missingRouteRobotsTag)
  })
}

test('serves the robots policy of the build that produced it', async ({ request }) => {
  const robots = await request.get('/robots.txt')

  expect(robots.status()).toBe(200)
  expect(robots.headers()['content-type']).toContain('text/plain')
  expect(await robots.text()).toBe(renderRobotsFile(discoveryMode))
})

test('a production build serves the sitemap it advertises', async ({ request }) => {
  test.skip(discoveryMode !== 'production', 'A preview build advertises no sitemap')

  const sitemap = await request.get('/sitemap.xml')

  expect(sitemap.status()).toBe(200)
  expect(sitemap.headers()['content-type']).toContain('xml')
  expect(await sitemap.text()).toBe(renderSitemapFile())
})

// Outside production the file itself is withheld rather than merely unlinked from the
// robots policy, so the URL a crawler would try answers with the Missing route shell.
test('a build outside production serves no sitemap at all', async ({ request }) => {
  test.skip(discoveryMode === 'production', 'A production build advertises its sitemap')

  const sitemap = await request.get('/sitemap.xml')

  expect(sitemap.status()).toBe(404)
  expect(sitemap.headers()['content-type']).toContain('text/html')
})

// Host rules are the only crawler protection that does not depend on the build knowing
// which branch produced it, and unlike a path rule they also reach a genuine miss.
test('every workers.dev response is withheld from the index by host', async ({ request }) => {
  const previewHosts = [
    'portfolio.acme.workers.dev',
    'a1b2c3d4-portfolio.acme.workers.dev',
    'acme.workers.dev'
  ]

  for (const host of previewHosts) {
    for (const path of ['/', '/about', '/resume.pdf', '/no-such-resource']) {
      const response = await request.get(path, { headers: { Host: host }, maxRedirects: 0 })

      expect(response.headers()['x-robots-tag'], `${host}${path}`).toBe('noindex, nofollow')
    }
  }
})

// The apex carries no host-level directive whichever mode built it; a preview states
// its policy in `robots.txt` and in each document instead.
test('the apex origin adds no host-level crawler header', async ({ request }) => {
  for (const path of ['/', '/about', '/posts/i-have-a-portfolio-now']) {
    const response = await request.get(path, { headers: { Host: 'amorpheuz.dev' }, maxRedirects: 0 })

    expect(response.status(), path).toBe(200)
    expect(response.headers()['x-robots-tag'], path).toBeUndefined()
  }
})

// Host rules reach a genuine miss too, so the 404 is covered alongside the pages.
test('every response on the apex and on previews carries the security headers', async ({ request }) => {
  for (const host of ['amorpheuz.dev', 'portfolio.acme.workers.dev']) {
    for (const path of ['/', '/resume.pdf', '/no-such-resource']) {
      const response = await request.get(path, { headers: { Host: host }, maxRedirects: 0 })
      const headers = response.headers()

      expect(headers['x-content-type-options'], `${host}${path}`).toBe('nosniff')
      expect(headers['x-frame-options'], `${host}${path}`).toBe('DENY')
      expect(headers['referrer-policy'], `${host}${path}`).toBe('strict-origin-when-cross-origin')
      expect(headers['permissions-policy'], `${host}${path}`).toBe('camera=(), microphone=(), geolocation=()')
    }
  }
})

// A `_headers` rule matches the request path, and a genuine miss matches nothing, so
// the served shell carries its own directive. The production response header remains a
// hosted Cloudflare rule recorded in the deployment runbook.
test('a Missing route response carries crawler protection in its initial HTML', async ({ request }) => {
  const response = await request.get('/no-such-resource')
  const html = await response.text()

  expect(response.status()).toBe(404)
  expect(html).toContain('<meta name="robots" content="noindex, follow">')
  expect(html).not.toContain('rel="canonical"')
  expect(html).not.toContain('property="og:')
  expect(html).not.toContain('application/ld+json')
})
