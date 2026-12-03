import { defineConfig } from '@playwright/test'
import { previewServerUrlVariable } from './tests/support/preview-server'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  /**
   * The whole suite talks to one preview server, and that server is the fragile part:
   * under the default worker count `wrangler dev` was observed to die mid-run inside its
   * own proxy controller, taking every remaining test with it and reporting dozens of
   * connection refusals that say nothing about the candidate. So the gate holds its
   * request rate down, which is the same intent `fullyParallel: false` already
   * expressed, now that the usability gate has doubled the number of spec files running
   * side by side. The server is now Wrangler's test harness rather than `wrangler dev`;
   * this can be revisited once the harness has a clean record of its own.
   */
  workers: 2,
  /**
   * The usability gate produces evidence a human reads — a screenshot of every page
   * architecture at every agreed width, and the complete accessibility result behind
   * each verdict. The list reporter narrates the run; the HTML report is what carries
   * those attachments somewhere they can be looked at. Both output directories are
   * untracked, so the evidence stays a build artifact rather than committed output.
   */
  reporter: [['list'], ['html', { open: 'never' }]],
  /**
   * Global setup starts the preview server and publishes its origin in the
   * environment. Playwright loads this config again in every worker, after global setup
   * has run, so this reads the origin there; in the runner process, where it is still
   * unset, nothing needs it.
   */
  globalSetup: './tests/support/preview-server.ts',
  use: {
    baseURL: process.env[previewServerUrlVariable]
  }
})
