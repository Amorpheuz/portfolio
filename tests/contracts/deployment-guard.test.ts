import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { renderRobotsFile } from '../../contracts/discovery.contract'
import { productionDeploymentRefusal } from '../../scripts/guard-production-deployment'

const deploymentEntryPoints = JSON.parse(
  await readFile(new URL('../../package.json', import.meta.url), 'utf8')
).scripts

// The bytes a production build writes to `.output/public/robots.txt`, spelled out here
// rather than rendered, so the guard is pinned to a known-good artifact and a change to
// the production policy has to be made deliberately in both places.
const productionRobotsPolicy = [
  '# Generated from discovery.contract.ts for the production build.',
  'User-agent: *',
  'Allow: /',
  '',
  'Sitemap: https://amorpheuz.dev/sitemap.xml',
  ''
].join('\n')

describe('Production deployment guard', () => {
  it('recognizes the production policy the Discovery contract renders', () => {
    expect(productionRobotsPolicy).toBe(renderRobotsFile('production'))
  })

  it('accepts the artifact a production build produces', () => {
    expect(productionDeploymentRefusal(productionRobotsPolicy)).toBeUndefined()
  })

  // Publishing this to the apex would withhold the whole live site from the index.
  it('refuses a preview artifact and names the rebuild that recovers', () => {
    const refusal = productionDeploymentRefusal(renderRobotsFile('preview'))

    expect(refusal).toContain('robots.txt')
    expect(refusal).toContain('Disallow: /')
    expect(refusal).toContain('PORTFOLIO_DISCOVERY=production pnpm run generate')
  })

  // `wrangler deploy` would publish a stale or absent directory without complaint, and
  // an absent artifact is corrected by generating one rather than by rebuilding it.
  it('refuses when nothing has been generated to publish', () => {
    const refusal = productionDeploymentRefusal(undefined)

    expect(refusal).toContain('.output/public/robots.txt')
    expect(refusal).toContain('pnpm run ci')
    expect(refusal).not.toContain('rebuild')
  })

  // The Cutover candidate is deliberately a production-configuration build published to
  // a noindexed preview host, so only the hostname-facing entry point is guarded.
  it('guards the production deployment entry point and not the version-preview upload', () => {
    expect(deploymentEntryPoints.deploy)
      .toBe('node scripts/guard-production-deployment.ts && wrangler deploy')
    expect(deploymentEntryPoints['upload:preview']).toBe('wrangler versions upload')
  })
})
