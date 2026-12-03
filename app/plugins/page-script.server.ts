import pageScript from '#build/page-script.mjs'

/**
 * Writes the Page script into every page, at the end of the body, after the markup it
 * binds to. `modules/page-script.ts` says what it is built from and why it is built.
 *
 * It is written in development too, where Vue still runs for hot reloading, so the page
 * a developer presses is answered by the same script a visitor's is.
 */
export default defineNuxtPlugin(() => {
  useHead({
    script: [{ 'innerHTML': pageScript, 'tagPosition': 'bodyClose', 'data-page-script': '' }]
  })
})
