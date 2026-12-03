import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
// Node resolves no extensions, so the runnable script spells this import in full.
import { renderRobotsFile } from '../contracts/discovery.contract.ts'

/**
 * The precondition on the production deployment entry point: a build that resolved the
 * wrong Discovery mode must not reach `amorpheuz.dev` quietly. The generated robots
 * policy is the one artifact that states the resolved mode outright, so publishing is
 * refused unless it is the production one.
 *
 * `package.json` runs this before `wrangler deploy`. The version-preview upload is
 * deliberately unguarded: a Cutover candidate is a production-configuration build
 * published to a noindexed preview host, and this check would reject exactly that.
 *
 * With no argument it checks the artifact `pnpm deploy` would publish. A path argument
 * checks any other generated policy, which is how the refusal itself stays provable in
 * a build whose own artifact is the production one.
 *
 *   node scripts/guard-production-deployment.ts [robots.txt]
 */

const deployedPolicyPath = '.output/public/robots.txt'

/** Sets a policy off as quoted evidence rather than as more of the message's prose. */
function indented(policy: string): string {
  return policy.trimEnd().split('\n').map(line => (line === '' ? line : `    ${line}`)).join('\n')
}

/**
 * The refusal to print when the generated artifact must not be published, and nothing
 * when it may be. An `undefined` policy means nothing has been generated at all, which
 * is a different failure with a different recovery: there is no artifact to correct.
 * Both recoveries are the ones the deployment runbook records.
 */
export function productionDeploymentRefusal(
  generatedRobotsPolicy: string | undefined,
  artifactPolicyPath: string = deployedPolicyPath
): string | undefined {
  if (generatedRobotsPolicy === renderRobotsFile('production')) {
    return undefined
  }

  if (generatedRobotsPolicy === undefined) {
    return [
      `Refusing to deploy: there is no ${artifactPolicyPath}, so nothing has been generated`,
      'to publish. Generate and verify a production artifact first:',
      '',
      '    PORTFOLIO_DISCOVERY=production pnpm run ci'
    ].join('\n')
  }

  return [
    `Refusing to deploy: ${artifactPolicyPath} is not the production crawler policy.`,
    '',
    '  found:',
    indented(generatedRobotsPolicy),
    '',
    '  expected:',
    indented(renderRobotsFile('production')),
    '',
    'Publishing this artifact would withhold the whole live site from search indexes.',
    'A build resolves its Discovery mode once, while generating, so rebuild rather than',
    `edit ${artifactPolicyPath}:`,
    '',
    '    PORTFOLIO_DISCOVERY=production pnpm run generate'
  ].join('\n')
}

/**
 * Paths resolve against the working directory, which is the package root for every
 * `pnpm` script and for a hosted build. A run from anywhere else finds no policy and is
 * refused, so the resolution fails closed.
 */
async function readGeneratedPolicy(artifactPolicyPath: string): Promise<string | undefined> {
  try {
    return await readFile(pathToFileURL(resolve(artifactPolicyPath)), 'utf8')
  } catch (failure) {
    if ((failure as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined
    }

    throw failure
  }
}

if (import.meta.main) {
  const [artifactPolicyPath = deployedPolicyPath] = process.argv.slice(2)
  const refusal = productionDeploymentRefusal(await readGeneratedPolicy(artifactPolicyPath), artifactPolicyPath)

  if (refusal !== undefined) {
    console.error(refusal)
    process.exitCode = 1
  }
}
