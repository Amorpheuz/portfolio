/**
 * The environment variable that carries the preview server's origin from global setup
 * to the tests. The harness chooses its own port, so the origin is only known once it
 * is listening; Playwright starts its workers after global setup and they inherit the
 * environment, which is how `baseURL` in `playwright.config.ts` reaches them.
 */
export const previewServerUrlVariable = 'PORTFOLIO_PREVIEW_URL'

/**
 * Serves the generated site the way Cloudflare will, for the length of one run.
 *
 * Wrangler's test harness loads `wrangler.jsonc` exactly as `wrangler dev` does, so the
 * browser checks still meet the production asset rules — `html_handling`, the 404 page,
 * `_headers` and `_redirects` — in the real Workers runtime. What it leaves out is the
 * `wrangler dev` command around that runtime: it runs inside Playwright's own process
 * instead of as a CLI whose output Playwright reads through a pipe, which is where the
 * last crash most likely happened, and it starts no inspector. It picks a free port, so
 * a server left over from an earlier run cannot hold the suite's port.
 *
 * Returned as a function, the teardown runs after the last test, whether the run
 * passed or not. Wrangler is imported here rather than at the top so that the config,
 * which every worker loads for the variable's name, does not load Wrangler with it.
 */
export default async function startPreviewServer(): Promise<() => Promise<void>> {
  const { createTestHarness } = await import('wrangler')
  const server = createTestHarness({
    workers: [{ configPath: new URL('../../wrangler.jsonc', import.meta.url) }]
  })
  const { url } = await server.listen()
  process.env[previewServerUrlVariable] = url.origin

  return () => server.close()
}
