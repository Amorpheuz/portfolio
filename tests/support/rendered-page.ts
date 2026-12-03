import { test as base, expect } from '@playwright/test'
import type { PageArchitecture } from './page-architectures'
import type { Page } from '@playwright/test'

/**
 * The browser-reported failures that fail a run rather than waiting for a human to
 * notice them.
 *
 * Every check in the usability gate drives a real page, so every check is already in a
 * position to watch for these; making them a fixture rather than a preamble means a
 * surface cannot be added to the gate and quietly skip them. The page is only released
 * to the test after the listeners are attached, so nothing that happens during the
 * first navigation escapes.
 *
 * Only same-origin traffic is judged. An authored external `href` pointing at a
 * historical service is explicitly report-only under the acceptance contract, and a
 * remote host being down is not a regression in this repository — but a request this
 * deployment serves to itself failing is exactly the broken candidate the gate exists
 * to catch.
 */

export interface RenderedPageOptions {
  /**
   * The page architecture under test, which is what knows the reports this surface
   * produces by contract rather than by fault. Undeclared means no allowance at all,
   * so silence is never inherited by a surface nobody thought about.
   */
  pageArchitecture: PageArchitecture | undefined
}

export const test = base.extend<RenderedPageOptions & { page: Page }>({
  pageArchitecture: [undefined, { option: true }],

  page: async ({ page, baseURL, pageArchitecture }, use) => {
    const origin = baseURL!
    const isSameOrigin = (url: string) => url.startsWith(origin)
    const contracted = pageArchitecture?.contractedBrowserReports ?? []
    const failures: string[] = []

    const report = (message: string) => {
      if (!contracted.some(pattern => pattern.test(message))) {
        failures.push(message)
      }
    }

    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        report(`console ${message.type()}: ${message.text()}`)
      }
    })

    page.on('pageerror', (error) => {
      report(`uncaught error: ${error.message}`)
    })

    /*
     * A request the page cancels is its own decision, not a failure of what this
     * deployment serves: a page's speculation rules prefetch the pages a reader is about
     * to open, and a navigation can begin before one has finished. A missing file still
     * fails the run through its error status below, and a dropped connection through its
     * own error here.
     */
    page.on('requestfailed', (request) => {
      const errorText = request.failure()?.errorText

      if (isSameOrigin(request.url()) && errorText !== 'net::ERR_ABORTED') {
        report(`failed request for ${request.url()}: ${errorText}`)
      }
    })

    // A navigation is allowed to answer 4xx — the Missing route is a genuine 404 by
    // contract, and the specs that care assert the status themselves. A subresource is
    // not: a stylesheet, script, image, or payload the document asks for and does not
    // receive is a broken page whatever the document's own status was.
    page.on('response', (response) => {
      if (isSameOrigin(response.url()) && !response.request().isNavigationRequest() && response.status() >= 400) {
        report(`${response.status()} response for ${response.url()}`)
      }
    })

    /*
     * A page ships no script of its own to fetch: everything it does when pressed is the
     * Page script, written inline (`features.noScripts` in `nuxt.config.ts`). A script
     * this deployment serves is therefore a framework bundle that found its way back,
     * and with it the hydration a spec would have to wait out before pressing anything.
     */
    page.on('request', (request) => {
      if (isSameOrigin(request.url()) && request.resourceType() === 'script') {
        report(`script requested from ${request.url()}`)
      }
    })

    await use(page)

    expect(failures).toEqual([])
  }
})

export { expect }
