import { execFile } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { renderRobotsFile, resolveDiscoveryMode } from '../../contracts/discovery.contract'

const repositoryRoot = new URL('../../', import.meta.url)
const mode = resolveDiscoveryMode(process.env)

const run = promisify(execFile)

/**
 * Runs the guard exactly as `pnpm deploy` runs it, and reports what the shell sees:
 * a non-zero status is what keeps `wrangler deploy` from running at all. With no
 * argument it checks the artifact this build produced.
 */
async function guard(artifactPolicyPath?: string): Promise<{ status: number, stderr: string }> {
  const argv = ['scripts/guard-production-deployment.ts', ...artifactPolicyPath === undefined ? [] : [artifactPolicyPath]]

  try {
    await run(process.execPath, argv, { cwd: repositoryRoot })

    return { status: 0, stderr: '' }
  } catch (failure) {
    const { code, stderr } = failure as { code?: number, stderr?: string }

    return { status: code ?? -1, stderr: stderr ?? '' }
  }
}

async function policyFile(name: string, policy?: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deployment-guard-'))
  const path = join(directory, name)

  if (policy !== undefined) {
    await writeFile(path, policy, 'utf8')
  }

  return path
}

describe('Production deployment guard entry point', () => {
  it.runIf(mode === 'production')('lets a production artifact reach the hostname', async () => {
    expect(await guard()).toEqual({ status: 0, stderr: '' })
  })

  it.runIf(mode !== 'production')('halts the deployment of the artifact this build produced', async () => {
    const { status, stderr } = await guard()

    expect(status).toBe(1)
    expect(stderr).toContain('Refusing to deploy')
  })

  // Every environment the guarantee protects — the production branch build, and CI —
  // resolves `production`, so a guard that quietly stopped refusing would pass a check
  // that only ever saw a production artifact. These two prove the refusal itself, and
  // they prove it in whichever mode the build resolved.
  it('halts the deployment of an artifact built outside production', async () => {
    const { status, stderr } = await guard(await policyFile('robots.txt', renderRobotsFile('preview')))

    expect(status).toBe(1)
    expect(stderr).toContain('is not the production crawler policy')
    expect(stderr).toContain('PORTFOLIO_DISCOVERY=production pnpm run generate')
  })

  it('halts the deployment when nothing has been generated to publish', async () => {
    const { status, stderr } = await guard(await policyFile('robots.txt'))

    expect(status).toBe(1)
    expect(stderr).toContain('nothing has been generated')
    expect(stderr).toContain('PORTFOLIO_DISCOVERY=production pnpm run ci')
  })
})
