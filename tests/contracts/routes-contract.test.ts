import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  canonicalOrigin,
  declaredMissingRoutes,
  deploymentPointerPath,
  generatedPathFamilies,
  generatedTopLevelEntries,
  headerRuleMatches,
  immutableAssetCacheControl,
  immutableAssetPatterns,
  isRevalidating,
  legacyAliases,
  deindexedArtifacts,
  owningFamilies,
  previewHostPatterns,
  publishedResumeDocuments,
  renderHeadersFile,
  renderRedirectsFile,
  securityHeaderHostPatterns,
  securityHeaders,
  servedUrlOf
} from '../../contracts/routes.contract'

const repositoryRoot = new URL('../../', import.meta.url)

/**
 * The one `_headers` rule whose pattern is exactly `pattern`. A second rule with the same
 * pattern would replace the first when served, not add to it, so there must be only one.
 */
function ruleBlock(headers: string, pattern: string): string {
  const blocks = headers.split('\n\n').filter(block => block.split('\n')[0] === pattern)
  expect(blocks, pattern).toHaveLength(1)
  return blocks[0]!
}

const datedPostAliasSources = [
  '/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest',
  '/posts/2019/09/setting-up-dev-on-manjaro-linux-for-hacktoberfest',
  '/posts/2019/10/adding-dev-badge-to-github-starter',
  '/posts/2019/10/dev-notes-hacktoberfest-week-1',
  '/posts/2019/10/dev-notes-hacktoberfest-week-2-3',
  '/posts/2020/05/i-have-a-portfolio-now',
  '/posts/2020/06/wsl2-setup-dev-to-with-linux-but-on-windows',
  '/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions',
  '/posts/2020/08/commiticons-identify-commits-with-avatars-via-actions'
]

describe('Public route contract', () => {
  it('redirects both historical document paths to their Published resume identities', () => {
    const documentAliases = legacyAliases.filter(alias => alias.from.startsWith('/documents/'))

    expect(documentAliases).toEqual([
      { from: '/documents/YashDave.pdf', to: '/resume.pdf', status: 308 },
      { from: '/documents/YashDave.txt', to: '/resume.md', status: 308 }
    ])
  })

  it('redirects the guessed /resume to the authoritative PDF', () => {
    expect(legacyAliases.filter(alias => alias.from === '/resume')).toEqual([
      { from: '/resume', to: '/resume.pdf', status: 308 }
    ])
  })

  it('redirects the trailing-slash form of every non-root page and project detail', () => {
    const slashAliases = legacyAliases
      .filter(alias => alias.from.endsWith('/') && !alias.from.startsWith('/posts/2'))
      .map(alias => [alias.from, alias.to])

    expect(slashAliases).toEqual([
      ['/about/', '/about'],
      ['/uses/', '/uses'],
      ['/projects/', '/projects'],
      ['/posts/', '/posts'],
      ['/projects/admission-system/', '/projects/admission-system'],
      ['/projects/commiticons/', '/projects/commiticons'],
      ['/projects/furmiliar/', '/projects/furmiliar'],
      ['/projects/gadget-cms/', '/projects/gadget-cms'],
      ['/projects/intelligent-donor/', '/projects/intelligent-donor'],
      ['/projects/onion-rooting/', '/projects/onion-rooting']
    ])
  })

  // Both dated spellings of the two mixed-case posts were publicly served, so the
  // lowercase pair is preserved alongside the case-preserved canonical spelling.
  it('redirects every dated post path in both slash forms to its undated Canonical URL', () => {
    const datedAliases = legacyAliases.filter(alias => alias.from.startsWith('/posts/2'))

    expect(datedAliases.map(alias => alias.from)).toEqual(
      datedPostAliasSources.flatMap(source => [source, `${source}/`])
    )

    for (const alias of datedAliases) {
      expect(alias.to, alias.from).toBe(`/posts/${alias.from.replace(/\/$/, '').split('/').at(-1)!.toLowerCase()}`)
    }
  })

  it('declares thirty-one one-hop permanent aliases with unique, slashless canonical destinations', async () => {
    const manifest = JSON.parse(await readFile(new URL('migration/manifest.json', repositoryRoot), 'utf8'))
    const canonicalRoutes = new Set<string>(manifest.canonicalRoutes)

    expect(legacyAliases).toHaveLength(31)
    expect(new Set(legacyAliases.map(alias => alias.from)).size).toBe(31)

    for (const alias of legacyAliases) {
      expect(alias.status, alias.from).toBe(308)
      expect(alias.from, alias.from).not.toBe(alias.to)
      expect(alias.to.endsWith('/'), alias.from).toBe(false)

      const reachesFinalDestination = canonicalRoutes.has(alias.to)
        || publishedResumeDocuments.some(document => document.publicPath === alias.to)
      expect(reachesFinalDestination, alias.from).toBe(true)
      expect(legacyAliases.some(other => other.from === alias.to), alias.from).toBe(false)
    }
  })

  it('publishes the resume Markdown and its Resume sheet under their stable public identities', () => {
    expect(publishedResumeDocuments).toEqual([
      {
        source: 'resume/website-1page-2026.pdf',
        publicPath: '/resume.pdf',
        mediaType: 'application/pdf',
        indexable: true
      },
      {
        source: 'resume/website-1page-2026.md',
        publicPath: '/resume.md',
        mediaType: 'text/markdown',
        indexable: false
      }
    ])
  })

  // The shell links visitors to the resume, so its configured identities and the
  // delivery contract must never drift apart.
  it('agrees with the Published resume record the Portfolio shell consumes', async () => {
    const record = parse(await readFile(new URL('content/data/published-resume.yml', repositoryRoot), 'utf8'))

    expect(record.published).toBe(true)
    expect(record.pdfUrl).toBe(publishedResumeDocuments[0]!.publicPath)
    expect(record.markdownUrl).toBe(publishedResumeDocuments[1]!.publicPath)
  })

  it('takes the Canonical URL origin from the site record rather than restating it', async () => {
    const site = parse(await readFile(new URL('content/data/site.yml', repositoryRoot), 'utf8'))

    expect(canonicalOrigin).toBe(site.url)
  })

  it('renders every alias as an ordered static 308 rule', () => {
    const lines = renderRedirectsFile().trimEnd().split('\n').filter(line => !line.startsWith('#'))

    expect(lines).toEqual(legacyAliases.map(alias => `${alias.from} ${alias.to} ${alias.status}`))
  })

  it('renders self-canonical Link headers and noindex only where the contract requires them', () => {
    const headers = renderHeadersFile()

    expect(headers).toContain(`/resume.pdf\n  Link: <${canonicalOrigin}/resume.pdf>; rel="canonical"\n`)
    expect(headers).toContain(`/resume.md\n  Link: <${canonicalOrigin}/resume.md>; rel="canonical"\n  X-Robots-Tag: noindex\n`)
    expect(headers).not.toContain('/resume.pdf\n  Link: <https://amorpheuz.dev/resume.pdf>; rel="canonical"\n  X-Robots-Tag')

    for (const artifact of deindexedArtifacts) {
      expect(headers).toContain(`${artifact}\n  X-Robots-Tag: noindex, follow\n`)
    }

    // Aliases stay crawlable, so no rule may cover them or the canonical HTML routes.
    for (const alias of legacyAliases) {
      expect(headers, alias.from).not.toContain(`\n${alias.from}\n`)
    }

    // Every wildcard is host-qualified, and the one on the apex carries security headers
    // only, so no crawler directive can ever reach the live site.
    const wildcardRules = headers.split('\n').filter(line => line.endsWith('/*'))
    expect(wildcardRules).toEqual([...securityHeaderHostPatterns])
    expect(ruleBlock(headers, `${canonicalOrigin}/*`)).not.toContain('X-Robots-Tag')
  })

  it('sends the security headers on the live host and every preview host', () => {
    const headers = renderHeadersFile()

    expect(securityHeaderHostPatterns).toEqual([`${canonicalOrigin}/*`, ...previewHostPatterns])
    expect(Object.fromEntries(securityHeaders)).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
    })

    // A repeated pattern would silently replace the earlier rule when served.
    const patterns = headers.split('\n\n').map(block => block.split('\n').find(line => line && !line.startsWith('#')))
    expect(new Set(patterns).size).toBe(patterns.length)

    for (const pattern of securityHeaderHostPatterns) {
      const block = ruleBlock(headers, pattern)
      for (const [name, value] of securityHeaders) {
        expect(block, `${pattern} ${name}`).toContain(`\n  ${name}: ${value}`)
      }
    }
  })

  // A preview hostname is the one place a build cannot be trusted to know it is not
  // production, so the protection is applied by host rather than by build mode.
  it('withholds every workers.dev response from the index at the host level', () => {
    const headers = renderHeadersFile()

    expect(previewHostPatterns).toEqual([
      'https://:worker.:account.workers.dev/*',
      'https://:account.workers.dev/*'
    ])

    for (const pattern of previewHostPatterns) {
      expect(headers, pattern).toContain(`${pattern}\n  X-Robots-Tag: noindex, nofollow\n`)
    }
    expect(headers).not.toContain('http://')
  })

  it('caches every fingerprinted asset immutably for a year', () => {
    const headers = renderHeadersFile()

    expect(immutableAssetCacheControl).toBe('public, max-age=31536000, immutable')

    for (const pattern of immutableAssetPatterns) {
      expect(headers, pattern).toContain(`${pattern}\n  Cache-Control: ${immutableAssetCacheControl}\n`)
    }

    // Both fingerprinted kinds are claimed: the top-level assets a document loads, and
    // the per-build manifest the client fetches by build id and never re-fetches for
    // that id, which is the same content-addressed safety a hashed filename has.
    expect(immutableAssetPatterns.some(pattern => headerRuleMatches(pattern, '/_nuxt/BSlYxGma.js'))).toBe(true)
    expect(immutableAssetPatterns.some(pattern => headerRuleMatches(pattern, '/_nuxt/entry.CmPt2Wq3.css'))).toBe(true)
    expect(immutableAssetPatterns.some(pattern => headerRuleMatches(
      pattern,
      '/_nuxt/builds/meta/c5d65e06-25ad-42e6-8d30-e12c8a8312b4.json'
    ))).toBe(true)
  })

  /**
   * Overlapping rules merge rather than the specific one overriding, so the pointer can
   * only be excluded by patterns that cannot reach it — never corrected after the fact.
   * A wildcard anywhere under `/_nuxt/` would make the exclusion inexpressible, which is
   * why one is refused here as well as absent. The deployment research carries the
   * measurements; this pins the consequence for the contract.
   */
  it('leaves the deployment pointer on revalidation because no rule can reach it', () => {
    const headers = renderHeadersFile()

    expect(deploymentPointerPath).toBe('/_nuxt/builds/latest.json')

    for (const pattern of immutableAssetPatterns) {
      expect(headerRuleMatches(pattern, deploymentPointerPath), pattern).toBe(false)
      expect(pattern.endsWith('*'), pattern).toBe(false)
    }

    // Not merely unmatched but unmentioned: the file carries no rule of its own, so it
    // keeps the host's default revalidation rather than a directive we would have to
    // maintain in step with Cloudflare's.
    expect(headers).not.toContain(deploymentPointerPath)
  })

  it('keeps speculative resume, document, casing, and artifact probes off the alias inventory', () => {
    const aliasSources = new Set(legacyAliases.map(alias => alias.from))

    expect(declaredMissingRoutes).toContain('/resume.txt')
    expect(declaredMissingRoutes).toContain('/documents/yashdave.pdf')
    expect(declaredMissingRoutes).toContain('/documents/YashDave.pdf/')
    expect(declaredMissingRoutes).toContain('/posts/setting-up-DEV-on-manjaro-linux-for-hacktoberfest')
    expect(declaredMissingRoutes).toContain('/dummy-page/')

    for (const route of declaredMissingRoutes) {
      expect(aliasSources.has(route), route).toBe(false)
      expect(publishedResumeDocuments.some(document => document.publicPath === route), route).toBe(false)
    }
  })

  it('excludes amorpheuz.github.io from the route and redirect contract', async () => {
    const contract = await readFile(new URL('contracts/routes.contract.ts', repositoryRoot), 'utf8')
    const declaredPaths = [
      ...legacyAliases.flatMap(alias => [alias.from, alias.to]),
      ...publishedResumeDocuments.map(document => document.publicPath),
      ...declaredMissingRoutes
    ]

    expect(canonicalOrigin).toBe('https://amorpheuz.dev')
    for (const path of declaredPaths) {
      expect(path, path).not.toContain('github.io')
    }
    // The retired host must not reappear as a rule of any kind.
    expect(contract).not.toContain('amorpheuz.github.io')
  })
})

/**
 * The cache half of the delivery contract. Every family a build writes has a policy
 * someone chose, and the choice follows from one fact — whether the URL moves when the
 * bytes do — so that is what these assert, rather than transcribing the headers back.
 */
describe('Generated path families', () => {
  const served = generatedPathFamilies.filter(family => family.policy !== 'unserved')

  it('caches a family immutably exactly when its URL changes with its bytes', () => {
    expect(served.length).toBeGreaterThan(1)

    for (const family of served) {
      expect(family.policy === 'immutable', family.name).toBe(family.contentAddressed)
    }

    // The honest result of the audit: three families are addressed by their bytes and
    // the rest are not. Every one of the three earns it the same way — a name nothing
    // else could produce — which is what the reasons beside them have to say.
    expect(served.filter(family => family.contentAddressed).map(family => family.name))
      .toEqual(['Fingerprinted asset', 'Build record', 'Responsive image variant'])
  })

  it('attributes each shape a build writes to exactly one named family', () => {
    const shapes = [
      ['_nuxt/BSlYxGma.js', 'Fingerprinted asset'],
      ['_nuxt/entry.CmPt2Wq3.css', 'Fingerprinted asset'],
      ['_nuxt/builds/meta/c5d65e06-25ad-42e6-8d30-e12c8a8312b4.json', 'Build record'],
      ['_nuxt/builds/latest.json', 'Deployment pointer'],
      // The two widths one picture is offered at, and the committed file behind them.
      // The variants are a different family from their own source precisely because
      // their names carry their bytes and its name does not.
      ['_img/furmiliar-general-624.9c1801fa.webp', 'Responsive image variant'],
      ['_img/furmiliar-general-1248.43743d5d.webp', 'Responsive image variant'],
      ['images/projects/furmiliar/furmiliar-general.png', 'Committed public resource'],
      ['images/yash_512.jpg', 'Committed public resource'],
      ['favicon.ico', 'Committed public resource'],
      ['resume.pdf', 'Published resume'],
      ['resume.md', 'Published resume'],
      ['index.html', 'Generated document'],
      ['404.html', 'Generated document'],
      ['posts/i-have-a-portfolio-now.html', 'Generated document'],
      ['_payload.json', 'Route payload'],
      ['projects/furmiliar/_payload.json', 'Route payload'],
      ['__nuxt_content/posts/sql_dump.txt', 'Content database payload'],
      ['robots.txt', 'Discovery contract file'],
      ['sitemap.xml', 'Discovery contract file'],
      ['_headers', 'Delivery configuration'],
      ['_redirects', 'Delivery configuration']
    ] as const

    for (const [path, name] of shapes) {
      expect(owningFamilies(path).map(family => family.name), path).toEqual([name])
    }
  })

  // A rule is only worth carrying where the policy departs from the host's default, so
  // every revalidating family is proved to produce none rather than restating one we
  // would then have to maintain in step with Cloudflare's.
  it('emits a header rule only for the families that depart from the host default', () => {
    for (const family of generatedPathFamilies) {
      expect(family.rulePatterns.length > 0, family.name).toBe(family.policy === 'immutable')
    }

    expect(immutableAssetPatterns).toEqual(['/_nuxt/:file', '/_nuxt/builds/meta/:file', '/_img/:file'])

    const cacheRules = renderHeadersFile().split('\n').filter(line => line.includes('Cache-Control'))
    expect(cacheRules).toHaveLength(immutableAssetPatterns.length)
  })

  /**
   * The generalization of the deployment pointer's exclusion. Overlapping rules merge
   * rather than the specific one winning, so no immutable pattern may reach a path
   * whose policy is revalidation — not by exception afterwards, but by never matching.
   */
  it('keeps every immutable rule out of reach of every revalidating family', () => {
    const revalidating = [
      '_nuxt/builds/latest.json',
      'images/projects/furmiliar/furmiliar-general.png',
      'images/yash_512.jpg',
      'favicon.ico',
      'resume.pdf',
      'index.html',
      'about/_payload.json',
      '__nuxt_content/pages/sql_dump.txt',
      'robots.txt'
    ]

    for (const path of revalidating) {
      expect(owningFamilies(path)[0]!.policy, path).toBe('revalidate')

      for (const pattern of immutableAssetPatterns) {
        expect(headerRuleMatches(pattern, `/${path}`), `${pattern} reaches /${path}`).toBe(false)
      }
    }
  })

  /**
   * The case that proves the rule, and the one a later reader is most likely to get
   * wrong in either direction. The site delivered images both ways: `/_ipx/` addressed
   * a derivative by a transform over the original path, which looks deterministic and
   * cannot be frozen, and `/_img/` addresses one by a digest of the result, which can.
   * The difference is the whole inventory's deciding question, so the reasoning has to
   * stay legible in the contract itself rather than only in a test.
   */
  it('writes down why one image derivative can be frozen and the other could not', async () => {
    const contract = await readFile(new URL('contracts/routes.contract.ts', repositoryRoot), 'utf8')
    const variants = generatedPathFamilies.find(family => family.name === 'Responsive image variant')!

    expect(variants.contentAddressed).toBe(true)
    expect(variants.policy).toBe('immutable')

    // The retired addressing is still described, because a reader reaching for an image
    // pipeline again needs the measurement that decided against this one.
    expect(contract).toContain('s_1024x1024')
    expect(contract).toContain('w_2')
    expect(contract).toContain('@nuxt/image')

    for (const family of generatedPathFamilies) {
      expect(family.reason.length, family.name).toBeGreaterThan(0)
    }
  })

  // A document is republished at its Canonical URL and reached only there, because
  // `drop-trailing-slash` normalizes the `.html` spelling with a redirect.
  it('addresses a generated document by its Canonical URL and everything else by its path', () => {
    expect(servedUrlOf('index.html')).toBe('/')
    expect(servedUrlOf('about.html')).toBe('/about')
    expect(servedUrlOf('posts/i-have-a-portfolio-now.html')).toBe('/posts/i-have-a-portfolio-now')
    expect(servedUrlOf('404.html')).toBe('/404')
    expect(servedUrlOf('_nuxt/builds/latest.json')).toBe('/_nuxt/builds/latest.json')
    expect(servedUrlOf('images/yash_512.jpg')).toBe('/images/yash_512.jpg')
    expect(servedUrlOf('_img/furmiliar-general-624.9c1801fa.webp')).toBe('/_img/furmiliar-general-624.9c1801fa.webp')
  })

  /**
   * Absence of `immutable` is not the question. Stripping `Cache-Control` entirely is a
   * reachable way to get this wrong, and it hands the file to heuristic freshness — so
   * a revalidating response has to carry a directive that actively forces the check.
   */
  it('reads a response as revalidating only when a directive forces the check', () => {
    expect(isRevalidating('public, max-age=0, must-revalidate')).toBe(true)
    expect(isRevalidating('no-cache')).toBe(true)
    expect(isRevalidating('no-store')).toBe(true)

    expect(isRevalidating(undefined)).toBe(false)
    expect(isRevalidating('')).toBe(false)
    expect(isRevalidating(immutableAssetCacheControl)).toBe(false)
    expect(isRevalidating('public, max-age=0, immutable')).toBe(false)
    expect(isRevalidating('public, max-age=600')).toBe(false)

    // `max-age=0` is the directive, not a prefix of a longer lifetime.
    expect(isRevalidating('public, max-age=604800')).toBe(false)
  })

  // Naming is the point: a build that starts writing a new family has to be met by a
  // decision recorded here rather than by whatever the platform would have defaulted to.
  it('names every top-level entry a build writes, and the one a preview omits', () => {
    const production = generatedTopLevelEntries(true)
    const preview = generatedTopLevelEntries(false)

    expect(production).toEqual(production.toSorted())
    expect(production.filter(entry => !preview.includes(entry))).toEqual(['sitemap.xml'])
    expect(new Set(production).size).toBe(production.length)

    for (const entry of ['_nuxt', '__nuxt_content', '_payload.json', '_headers', '_redirects']) {
      expect(production, entry).toContain(entry)
    }

    // `_img` is where the pictures a page downloads live, and `_ipx` is gone with the
    // image pipeline that addressed them by their transforms.
    expect(production).toContain('_img')
    expect(production).not.toContain('_ipx')
    expect(generatedPathFamilies.map(family => family.name)).not.toContain('Optimized image derivative')
  })
})
